package com.adpulse.marketplace;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.domain.AdvertiserStatus;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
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
 * A marketplace admin only ever sees its own marketplace's advertisers, acts
 * as one of them through X-Act-As-Advertiser, and never falls through to
 * platform-wide data when no advertiser is selected.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class MarketplaceAdminIntegrationTest {

    private static final String ACT_AS = "X-Act-As-Advertiser";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AdvertiserRepository advertiserRepository;

    @Autowired
    private PublisherRepository publisherRepository;

    @Autowired
    private AdSlotRepository adSlotRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private Publisher marketplace;
    private AdSlot slot;
    private Advertiser ownAdvertiser;
    private Advertiser foreignAdvertiser;
    private String adminToken;

    @BeforeEach
    void setUp() throws Exception {
        marketplace = publisherRepository.save(new Publisher("Bazaar " + System.nanoTime(), "bazaar.example"));
        Publisher otherMarketplace = publisherRepository.save(new Publisher("Other " + System.nanoTime(), "other.example"));
        slot = adSlotRepository.save(new AdSlot(marketplace.getId(), "home-hero", 300, 250));
        ownAdvertiser = joinMarketplace(advertiserRepository.save(new Advertiser("Own Brand", AdvertiserStatus.ACTIVE)), marketplace);
        foreignAdvertiser = joinMarketplace(advertiserRepository.save(new Advertiser("Foreign Brand", AdvertiserStatus.ACTIVE)), otherMarketplace);

        String email = "mp-admin-" + System.nanoTime() + "@example.com";
        userRepository.save(User.marketplaceAdmin(email, passwordEncoder.encode("a-strong-password"), marketplace.getId()));
        String loginJson = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"a-strong-password"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        adminToken = objectMapper.readTree(loginJson).get("accessToken").asText();
    }

    @Test
    void withoutActingAsAnAdvertiserNothingAdvertiserScopedIsVisible() throws Exception {
        mockMvc.perform(get("/api/v1/campaigns").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reports/overview").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/session").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MARKETPLACE_ADMIN"))
                .andExpect(jsonPath("$.marketplace.id").value(marketplace.getId()))
                .andExpect(jsonPath("$.advertiser").doesNotExist());
    }

    @Test
    void switcherListsOnlyThisMarketplacesAdvertisers() throws Exception {
        mockMvc.perform(get("/api/v1/marketplace/advertisers").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(ownAdvertiser.getId()));
    }

    @Test
    void actsAsOwnAdvertiserButNotSomeoneElses() throws Exception {
        mockMvc.perform(get("/api/v1/campaigns")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, foreignAdvertiser.getId()))
                .andExpect(status().isForbidden());

        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        String createJson = mockMvc.perform(post("/api/v1/campaigns")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, ownAdvertiser.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"On behalf","bidMicros":500000,"dailyBudgetMicros":1000000,
                                 "totalBudgetMicros":5000000,"startAt":"%s","endAt":"%s","targeting":{}}
                                """.formatted(startAt, startAt.plus(10, ChronoUnit.DAYS))))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        long campaignId = objectMapper.readTree(createJson).get("id").asLong();

        Long ownerId = jdbcTemplate.queryForObject("SELECT advertiser_id FROM campaigns WHERE id = ?", Long.class, campaignId);
        assertThat(ownerId).isEqualTo(ownAdvertiser.getId());

        mockMvc.perform(get("/api/v1/session")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, ownAdvertiser.getId()))
                .andExpect(jsonPath("$.actingAsAdvertiser").value(true))
                .andExpect(jsonPath("$.advertiser.name").value("Own Brand"));
    }

    @Test
    void installPageAndServeUseTheMarketplacesKeys() throws Exception {
        mockMvc.perform(get("/api/v1/sdk/install").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marketplace.publishableKey").value(marketplace.getPublishableKey()))
                .andExpect(jsonPath("$.slots[0].id").value(slot.getId()))
                .andExpect(jsonPath("$.advertisers[0].sdkKey").value(ownAdvertiser.getSdkKey()));

        // An advertiser key only works on its own marketplace's slots.
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(slot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", foreignAdvertiser.getSdkKey()))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(slot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", ownAdvertiser.getSdkKey()))
                .andExpect(status().isNoContent());
    }

    private Advertiser joinMarketplace(Advertiser advertiser, Publisher publisher) {
        jdbcTemplate.update("UPDATE advertisers SET marketplace_id = ? WHERE id = ?", publisher.getId(), advertiser.getId());
        return advertiserRepository.findById(advertiser.getId()).orElseThrow();
    }
}
