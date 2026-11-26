package com.adpulse.campaign;

import com.adpulse.TestcontainersConfiguration;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end check of the core CRUD vertical slice against a real Postgres
 * (via Testcontainers, see {@link TestcontainersConfiguration}) -- not H2 --
 * so Flyway migrations, JSONB mapping and optimistic locking are exercised
 * the same way they'd run in production.
 */
// LEARN [Q89, Q90, Q99]: an INTEGRATION test -- @SpringBootTest starts the whole container (all beans, real
// security chain, real Postgres), unlike a unit test that instantiates one class with mocks and no Spring.
// @AutoConfigureMockMvc gives a MockMvc that exercises controllers through the servlet/filter chain without
// opening a network port. @Autowired on a test field is fine (tests are not instantiated by the app).
// Missing in this project: Mockito unit tests (checklist T32) and @WebMvcTest slice tests (T33).
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class CampaignFlowIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void registerLoginCreateActivateCampaignAndAddCreative() throws Exception {
        String email = "advertiser-" + System.nanoTime() + "@example.com";

        String registerBody = """
                {"email":"%s","password":"a-strong-password","advertiserName":"Acme Ads"}
                """.formatted(email);

        String registerResponseJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        String accessToken = objectMapper.readTree(registerResponseJson).get("accessToken").asText();

        String campaignBody = """
                {
                  "name": "Diwali Sale",
                  "bidMicros": 500000,
                  "dailyBudgetMicros": 50000000,
                  "totalBudgetMicros": 500000000,
                  "startAt": "2026-01-01T00:00:00Z",
                  "endAt": "2026-02-01T00:00:00Z",
                  "targeting": {"cities": ["Pune"], "devices": ["mobile"]}
                }
                """;

        String createResponseJson = mockMvc.perform(post("/api/v1/campaigns")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(campaignBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn().getResponse().getContentAsString();

        JsonNode created = objectMapper.readTree(createResponseJson);
        long campaignId = created.get("id").asLong();
        assertThat(created.get("targeting").get("cities").get(0).asText()).isEqualTo("Pune");

        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/activate")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"));

        // Pausing a DRAFT-only transition (activate) a second time must now fail: it's already ACTIVE.
        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/activate")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isConflict());

        String creativeBody = """
                {"headline":"50%% off","imageUrl":"https://example.com/a.png","clickUrl":"https://example.com","width":300,"height":250}
                """;

        mockMvc.perform(post("/api/v1/campaigns/" + campaignId + "/creatives")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(creativeBody))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ACTIVE"));
    }

    @Test
    void requestsWithoutATokenAreRejected() throws Exception {
        mockMvc.perform(put("/api/v1/campaigns/1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnauthorized());
    }
}
