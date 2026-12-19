package com.adpulse.serving;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.auth.domain.Role;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Walks the full /serve -> /t/imp -> /t/click pipeline against a real
 * Postgres (Testcontainers), including the V2 partitioned tables and the
 * dedupe-gated idempotency check -- not mocked at any layer.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class ServingFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    /** The test publisher's key; /serve rejects requests without it. */
    private String publishableKey;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void servesAnEligibleCreativeAndTracksImpressionAndClick() throws Exception {
        String adminToken = createAdminAndLogin();
        long slotId = createPublisherAndSlot(adminToken);

        String advertiserEmail = "advertiser-" + System.nanoTime() + "@example.com";
        String advertiserToken = registerAdvertiser(advertiserEmail);

        long campaignId = createAndActivateCampaign(advertiserToken);
        String landingUrl = "https://example.com/landing-" + System.nanoTime();
        createCreative(advertiserToken, campaignId, landingUrl);

        // The publishable key has to match the slot's site; no key or someone else's key is refused.
        mockMvc.perform(get("/serve").param("slot", String.valueOf(slotId)).param("city", "Pune"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/serve").param("key", "pk_not_this_site").param("slot", String.valueOf(slotId)).param("city", "Pune"))
                .andExpect(status().isForbidden());

        // Targeting is {"cities": ["Pune"]} -- a non-matching city gets no fill.
        mockMvc.perform(get("/serve").param("key", publishableKey).param("slot", String.valueOf(slotId)).param("city", "Mumbai"))
                .andExpect(status().isNoContent());

        String serveResponseJson = mockMvc.perform(get("/serve").param("key", publishableKey)
                        .param("slot", String.valueOf(slotId))
                        .param("city", "Pune")
                        .param("device", "mobile"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        JsonNode serveResponse = objectMapper.readTree(serveResponseJson);
        String impressionUrl = serveResponse.get("impressionUrl").asText();
        String clickUrl = serveResponse.get("clickUrl").asText();

        // Fire the impression beacon twice -- the second must be a no-op, not a second row.
        mockMvc.perform(get(impressionUrl)).andExpect(status().isNoContent());
        mockMvc.perform(get(impressionUrl)).andExpect(status().isNoContent());

        Integer impressionCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM impressions WHERE campaign_id = ?", Integer.class, campaignId
        );
        assertThat(impressionCount).isEqualTo(1);

        mockMvc.perform(get(clickUrl))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", landingUrl));

        Integer clickCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM clicks WHERE campaign_id = ?", Integer.class, campaignId
        );
        assertThat(clickCount).isEqualTo(1);

        // Under the in-memory pacer the charge lands immediately in process but
        // only reaches campaign_spend_daily on the next scheduled flush, so this
        // has to tolerate that lag rather than read it synchronously -- true
        // under either pacing strategy (row-lock's "lag" is just zero).
        await().atMost(Duration.ofSeconds(2)).untilAsserted(() -> {
            Long spendMicros = jdbcTemplate.queryForObject(
                    "SELECT spend_micros FROM campaign_spend_daily WHERE campaign_id = ?", Long.class, campaignId
            );
            assertThat(spendMicros).isEqualTo(500_000L);
        });
    }

    private String createAdminAndLogin() throws Exception {
        String email = "admin-" + System.nanoTime() + "@example.com";
        String password = "an-admin-password";
        userRepository.save(new User(email, passwordEncoder.encode(password), Role.ADMIN, null));

        String loginBody = """
                {"email":"%s","password":"%s"}
                """.formatted(email, password);

        String responseJson = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readTree(responseJson).get("accessToken").asText();
    }

    private long createPublisherAndSlot(String adminToken) throws Exception {
        String publisherBody = """
                {"name":"Demo Daily","domain":"demo-daily.example"}
                """;
        String publisherJson = mockMvc.perform(post("/api/v1/publishers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(publisherBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long publisherId = objectMapper.readTree(publisherJson).get("id").asLong();
        publishableKey = objectMapper.readTree(publisherJson).get("publishableKey").asText();

        String slotBody = """
                {"name":"homepage-banner","width":300,"height":250}
                """;
        String slotJson = mockMvc.perform(post("/api/v1/publishers/" + publisherId + "/slots")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(slotBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        return objectMapper.readTree(slotJson).get("id").asLong();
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

    private long createAndActivateCampaign(String advertiserToken) throws Exception {
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);

        String campaignBody = """
                {
                  "name": "Diwali Sale",
                  "bidMicros": 500000,
                  "dailyBudgetMicros": 50000000,
                  "totalBudgetMicros": 500000000,
                  "startAt": "%s",
                  "endAt": "%s",
                  "targeting": {"cities": ["Pune"]}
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
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        return campaignId;
    }

    private void createCreative(String advertiserToken, long campaignId, String landingUrl) throws Exception {
        String creativeBody = """
                {"headline":"50%% off","imageUrl":"https://example.com/a.png","clickUrl":"%s","width":300,"height":250}
                """.formatted(landingUrl);

        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/creatives")
                        .header("Authorization", "Bearer " + advertiserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(creativeBody))
                .andExpect(status().isCreated());
    }
}
