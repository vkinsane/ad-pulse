package com.adpulse.pacing;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.auth.domain.Role;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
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

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * A single click whose cost exceeds the campaign's remaining budget must be
 * denied by {@code PacingService} -- not charged, and the campaign flips to
 * EXHAUSTED so the very next /serve call for the same slot stops returning
 * it. This is pacing v1 (row-lock enforcement) end to end against real
 * Postgres.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class PacingIntegrationTest {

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
    void aClickThatWouldExceedTotalBudgetIsNotChargedAndExhaustsTheCampaign() throws Exception {
        String adminToken = createAdminAndLogin();
        long slotId = createPublisherAndSlot(adminToken);

        String advertiserToken = registerAdvertiser("advertiser-" + System.nanoTime() + "@example.com");

        // totalBudgetMicros (1) is smaller than a single click's bidMicros (500000),
        // so the very first click should blow the budget.
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);
        String campaignBody = """
                {
                  "name": "Tiny Budget",
                  "bidMicros": 500000,
                  "dailyBudgetMicros": 1000000,
                  "totalBudgetMicros": 1,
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

        String landingUrl = "https://example.com/landing-" + System.nanoTime();
        String creativeBody = """
                {"headline":"Sale","imageUrl":"https://example.com/a.png","clickUrl":"%s","width":300,"height":250}
                """.formatted(landingUrl);
        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/creatives")
                        .header("Authorization", "Bearer " + advertiserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(creativeBody))
                .andExpect(status().isCreated());

        String serveJson = mockMvc.perform(get("/serve").param("key", publishableKey).param("slot", String.valueOf(slotId)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String clickUrl = objectMapper.readTree(serveJson).get("clickUrl").asText();

        mockMvc.perform(get(clickUrl)).andExpect(status().isFound());

        mockMvc.perform(get("/api/v1/campaigns/" + campaignId)
                        .header("Authorization", "Bearer " + advertiserToken))
                .andExpect(jsonPath("$.status").value("EXHAUSTED"));

        Long spendMicros = jdbcTemplate.queryForObject(
                "SELECT spend_micros FROM campaign_spend_daily WHERE campaign_id = ?", Long.class, campaignId
        );
        assertThat(spendMicros).isZero();

        Long clickCostMicros = jdbcTemplate.queryForObject(
                "SELECT cost_micros FROM clicks WHERE campaign_id = ?", Long.class, campaignId
        );
        assertThat(clickCostMicros).isZero();

        // The campaign is EXHAUSTED now, so it's no longer ACTIVE -- the serving
        // query filters on status, so this slot stops getting filled immediately.
        mockMvc.perform(get("/serve").param("key", publishableKey).param("slot", String.valueOf(slotId)))
                .andExpect(status().isNoContent());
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
}
