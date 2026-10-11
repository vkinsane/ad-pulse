package com.adpulse.reporting;

import com.adpulse.TestcontainersConfiguration;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Proves the live feed both sends an immediate snapshot on subscribe and
 * keeps pushing on the real {@code @Scheduled} interval -- not just that
 * the registry's query is correct.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {"adpulse.reporting.live-feed-interval-ms=200"})
@AutoConfigureMockMvc
class LiveMetricsStreamIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void sendsAnImmediateSnapshotThenKeepsPushingOnTheScheduledInterval() throws Exception {
        String advertiserToken = registerAdvertiser("advertiser-" + System.nanoTime() + "@example.com");
        long campaignId = createAndActivateCampaign(advertiserToken);
        LocalDate today = LocalDate.ofInstant(Instant.now(), ZoneOffset.UTC);

        jdbcTemplate.update(
                "INSERT INTO campaign_spend_daily (campaign_id, day, spend_micros, impressions, clicks) VALUES (?, ?, ?, ?, ?)",
                campaignId, today, 1_000_000L, 5L, 2L
        );

        MvcResult result = mockMvc.perform(get("/api/v1/stream/metrics")
                        .header("Authorization", "Bearer " + advertiserToken)
                        .accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(request().asyncStarted())
                .andReturn();

        // The immediate snapshot sent from inside subscribe() -- synchronous, no waiting.
        assertThat(result.getResponse().getContentAsString()).contains("\"spendMicros\":1000000");

        jdbcTemplate.update(
                "UPDATE campaign_spend_daily SET spend_micros = ?, impressions = ?, clicks = ? WHERE campaign_id = ? AND day = ?",
                2_000_000L, 10L, 4L, campaignId, today
        );

        // Proves the recurring real-@Scheduled push works too, not just the initial snapshot.
        await().atMost(Duration.ofSeconds(2)).untilAsserted(() ->
                assertThat(result.getResponse().getContentAsString()).contains("\"spendMicros\":2000000"));

        result.getRequest().getAsyncContext().complete();
    }

    private long createAndActivateCampaign(String advertiserToken) throws Exception {
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);
        String campaignBody = """
                {
                  "name": "Live Feed Campaign",
                  "bidMicros": 500000,
                  "dailyBudgetMicros": 100000000,
                  "totalBudgetMicros": 100000000,
                  "startAt": "%s",
                  "endAt": "%s",
                  "targeting": {}
                }
                """.formatted(startAt, endAt);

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
