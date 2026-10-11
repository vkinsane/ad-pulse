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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Proves {@code InMemoryBudgetPacer}'s charges -- which only touch memory
 * at charge time -- actually reach campaign_spend_daily, via
 * {@code PacingFlushScheduler}'s batched flush, within the configured
 * interval.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "adpulse.pacing.strategy=in-memory",
        "adpulse.pacing.flush-interval-ms=200"
})
@AutoConfigureMockMvc
class InMemoryBudgetPacerFlushTest {

    private static final long BID_MICROS = 500000;
    private static final int CLICKS = 3;

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private InMemoryBudgetPacer inMemoryBudgetPacer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void chargesEventuallyLandInCampaignSpendDaily() throws Exception {
        String advertiserToken = registerAdvertiser("advertiser-" + System.nanoTime() + "@example.com");
        long campaignId = createAndActivateCampaign(advertiserToken);
        LocalDate today = LocalDate.ofInstant(Instant.now(), ZoneOffset.UTC);

        for (int i = 0; i < CLICKS; i++) {
            boolean charged = inMemoryBudgetPacer.chargeIfBudgetAllows(campaignId, today, BID_MICROS);
            assertThat(charged).isTrue();
        }

        long expectedSpend = BID_MICROS * CLICKS;
        await().atMost(Duration.ofSeconds(2)).untilAsserted(() -> {
            Long spendMicros = jdbcTemplate.queryForObject(
                    "SELECT spend_micros FROM campaign_spend_daily WHERE campaign_id = ? AND day = ?",
                    Long.class, campaignId, today
            );
            assertThat(spendMicros).isEqualTo(expectedSpend);
        });

        Long clicks = jdbcTemplate.queryForObject(
                "SELECT clicks FROM campaign_spend_daily WHERE campaign_id = ? AND day = ?",
                Long.class, campaignId, today
        );
        assertThat(clicks).isEqualTo(CLICKS);
    }

    private long createAndActivateCampaign(String advertiserToken) throws Exception {
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);
        String campaignBody = """
                {
                  "name": "Flush Budget",
                  "bidMicros": %d,
                  "dailyBudgetMicros": 100000000,
                  "totalBudgetMicros": 100000000,
                  "startAt": "%s",
                  "endAt": "%s",
                  "targeting": {}
                }
                """.formatted(BID_MICROS, startAt, endAt);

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
