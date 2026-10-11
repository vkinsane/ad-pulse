package com.adpulse.pacing;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.pacing.service.InMemoryBudgetPacer;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Proves the CAS loop in {@code InMemoryBudgetPacer} is exact under
 * concurrency within one JVM: many threads hammering the same campaign's
 * tight budget must grant exactly as many charges as the budget allows --
 * no overspend, and no under-granting either.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {"adpulse.pacing.strategy=in-memory"})
@AutoConfigureMockMvc
class InMemoryBudgetPacerConcurrencyTest {

    private static final long TOTAL_BUDGET_MICROS = 100;
    private static final long BID_MICROS = 1;
    private static final int ATTEMPTS = 2000;
    private static final int THREADS = 50;

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private InMemoryBudgetPacer inMemoryBudgetPacer;

    @Test
    void grantsExactlyAsManyChargesAsTheBudgetAllowsUnderConcurrentLoad() throws Exception {
        String advertiserToken = registerAdvertiser("advertiser-" + System.nanoTime() + "@example.com");
        long campaignId = createAndActivateCampaign(advertiserToken);
        LocalDate today = LocalDate.ofInstant(Instant.now(), ZoneOffset.UTC);

        ExecutorService executor = Executors.newFixedThreadPool(THREADS);
        try {
            List<Callable<Boolean>> tasks = new ArrayList<>();
            for (int i = 0; i < ATTEMPTS; i++) {
                tasks.add(() -> inMemoryBudgetPacer.chargeIfBudgetAllows(campaignId, today, BID_MICROS));
            }

            List<Future<Boolean>> results = executor.invokeAll(tasks);
            long granted = 0;
            for (Future<Boolean> result : results) {
                if (result.get()) {
                    granted++;
                }
            }

            assertThat(granted * BID_MICROS).isEqualTo(TOTAL_BUDGET_MICROS);
        } finally {
            executor.shutdown();
        }
    }

    private long createAndActivateCampaign(String advertiserToken) throws Exception {
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);
        String campaignBody = """
                {
                  "name": "Concurrency Budget",
                  "bidMicros": %d,
                  "dailyBudgetMicros": 1000000,
                  "totalBudgetMicros": %d,
                  "startAt": "%s",
                  "endAt": "%s",
                  "targeting": {}
                }
                """.formatted(BID_MICROS, TOTAL_BUDGET_MICROS, startAt, endAt);

        String createJson = mockMvc.perform(post("/api/v1/campaigns")
                        .header("Authorization", "Bearer " + advertiserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(campaignBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long campaignId = objectMapper.readTree(createJson).get("id").asLong();

        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/activate")
                        .header("Authorization", "Bearer " + advertiserToken))
                .andExpect(status().isOk());

        return campaignId;
    }

    private String registerAdvertiser(String email) throws Exception {
        String registerBody = """
                {"email":"%s","password":"a-strong-password","advertiserName":"Acme Ads"}
                """.formatted(email);

        String responseJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readTree(responseJson).get("accessToken").asText();
    }
}
