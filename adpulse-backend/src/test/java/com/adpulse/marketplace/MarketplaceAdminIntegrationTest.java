package com.adpulse.marketplace;

import com.adpulse.TestcontainersConfiguration;
import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.domain.AdvertiserStatus;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.auth.domain.Role;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
import com.adpulse.publisher.domain.AdSlot;
import com.adpulse.publisher.domain.Publisher;
import com.adpulse.publisher.repo.AdSlotRepository;
import com.adpulse.publisher.repo.PublisherRepository;
import com.adpulse.serving.service.ServeRequestCounter;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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

    @Autowired
    private ServeRequestCounter serveRequestCounter;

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
        ownAdvertiser = advertiserRepository.save(new Advertiser("Own Brand", AdvertiserStatus.ACTIVE, marketplace.getId()));
        foreignAdvertiser = advertiserRepository.save(new Advertiser("Foreign Brand", AdvertiserStatus.ACTIVE, otherMarketplace.getId()));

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

    @Test
    void marketplaceAdminIsNotAPlatformAdmin() throws Exception {
        mockMvc.perform(get("/api/v1/advertisers").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/publishers").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void malformedActAsHeaderIsRefused() throws Exception {
        mockMvc.perform(get("/api/v1/campaigns")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, "not-a-number"))
                .andExpect(status().isForbidden());
    }

    @Test
    void advertiserAccountsCannotActAsAnyoneOrSeeTheMarketplace() throws Exception {
        String email = "self-serve-" + System.nanoTime() + "@example.com";
        String registerJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"a-strong-password","advertiserName":"Self Serve"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(registerJson).get("accessToken").asText();
        Long selfId = jdbcTemplate.queryForObject("SELECT advertiser_id FROM users WHERE email = ?", Long.class, email);

        // The header is ignored, not honoured: the session is still their own advertiser.
        mockMvc.perform(get("/api/v1/session")
                        .header("Authorization", "Bearer " + token)
                        .header(ACT_AS, ownAdvertiser.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actingAsAdvertiser").value(false))
                .andExpect(jsonPath("$.advertiser.id").value(selfId));

        mockMvc.perform(get("/api/v1/marketplace/advertisers").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/sdk/install").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marketplace").doesNotExist())
                .andExpect(jsonPath("$.advertisers.length()").value(1))
                .andExpect(jsonPath("$.advertisers[0].id").value(selfId));
    }

    @Test
    void servingRespectsMarketplacesAndAdvertiserKeys() throws Exception {
        // A slot size nobody else in the shared test DB uses, so leftovers from other tests can't win.
        AdSlot oddSlot = adSlotRepository.save(new AdSlot(marketplace.getId(), "odd", 333, 111));
        Advertiser selfServe = advertiserRepository.save(new Advertiser("Self Serve", AdvertiserStatus.ACTIVE));
        insertActiveCampaign(ownAdvertiser, 1_000_000, "own");
        insertActiveCampaign(selfServe, 50_000_000, "self-serve");
        insertActiveCampaign(foreignAdvertiser, 90_000_000, "foreign");

        // Highest bid among eligible: the foreign marketplace's advertiser is never eligible here.
        mockMvc.perform(get("/serve").param("slot", String.valueOf(oddSlot.getId())).param("key", marketplace.getPublishableKey()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headline").value("self-serve"));

        // An advertiser key pins the slot to that advertiser even though it bids lowest.
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(oddSlot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", ownAdvertiser.getSdkKey()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headline").value("own"));

        // A self-serve advertiser has no marketplace, so its key isn't valid on a marketplace slot.
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(oddSlot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", selfServe.getSdkKey()))
                .andExpect(status().isForbidden());
    }

    @Test
    void suspendingAnAdvertiserStopsItsAdsAndReactivatingResumesThem() throws Exception {
        AdSlot oddSlot = adSlotRepository.save(new AdSlot(marketplace.getId(), "odd", 333, 111));
        insertActiveCampaign(ownAdvertiser, 1_000_000, "own");
        // Pinned to this advertiser's key, so other tests' leftover campaigns can't stand in for it.
        var pinnedServe = get("/serve")
                .param("slot", String.valueOf(oddSlot.getId()))
                .param("key", marketplace.getPublishableKey())
                .param("advertiser", ownAdvertiser.getSdkKey());
        mockMvc.perform(pinnedServe).andExpect(status().isOk());

        mockMvc.perform(patch("/api/v1/marketplace/advertisers/{id}/status", ownAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"SUSPENDED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUSPENDED"));
        mockMvc.perform(pinnedServe).andExpect(status().isNoContent());

        mockMvc.perform(patch("/api/v1/marketplace/advertisers/{id}/status", ownAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"ACTIVE"}
                                """))
                .andExpect(status().isOk());
        mockMvc.perform(pinnedServe).andExpect(status().isOk());

        // Another marketplace's advertiser looks like it doesn't exist.
        mockMvc.perform(patch("/api/v1/marketplace/advertisers/{id}/status", foreignAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"SUSPENDED"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminCanGiveALoginLaterAndResettingItSignsThemOutEverywhere() throws Exception {
        String email = "later-" + System.nanoTime() + "@example.com";
        mockMvc.perform(put("/api/v1/marketplace/advertisers/{id}/login", ownAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"first-password"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.password").doesNotExist());
        mockMvc.perform(get("/api/v1/sdk/install").header("Authorization", "Bearer " + adminToken))
                .andExpect(jsonPath("$.advertisers[0].loginEmail").value(email));

        // The advertiser signs in on some device before the reset.
        String before = mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"first-password"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String oldAccess = objectMapper.readTree(before).get("accessToken").asText();
        String oldRefresh = objectMapper.readTree(before).get("refreshToken").asText();
        mockMvc.perform(get("/api/v1/session").header("Authorization", "Bearer " + oldAccess)).andExpect(status().isOk());

        // Reset: same user row, new password; the old one stops working.
        mockMvc.perform(put("/api/v1/marketplace/advertisers/{id}/login", ownAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"second-password"}
                                """.formatted(email)))
                .andExpect(status().isOk());
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM users WHERE advertiser_id = ?", Integer.class, ownAdvertiser.getId())).isEqualTo(1);
        // Signed out everywhere: tokens from before the reset fail both on API calls and on refresh.
        mockMvc.perform(get("/api/v1/session").header("Authorization", "Bearer " + oldAccess)).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"refreshToken":"%s"}
                                """.formatted(oldRefresh)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"first-password"}
                                """.formatted(email)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"second-password"}
                                """.formatted(email)))
                .andExpect(status().isOk());

        // Someone else's email is refused, and so is another marketplace's advertiser.
        String takenEmail = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.MARKETPLACE_ADMIN)
                .findFirst().orElseThrow().getEmail();
        mockMvc.perform(put("/api/v1/marketplace/advertisers/{id}/login", ownAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"third-password"}
                                """.formatted(takenEmail)))
                .andExpect(status().isConflict());
        mockMvc.perform(put("/api/v1/marketplace/advertisers/{id}/login", foreignAdvertiser.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"x-%d@example.com","password":"third-password"}
                                """.formatted(System.nanoTime())))
                .andExpect(status().isNotFound());
    }

    @Test
    void excludingCreativesAlreadyOnThePageGivesTheNextBestAd() throws Exception {
        AdSlot oddSlot = adSlotRepository.save(new AdSlot(marketplace.getId(), "odd", 333, 111));
        insertActiveCampaign(ownAdvertiser, 2_000_000, "first choice");
        insertActiveCampaign(ownAdvertiser, 1_000_000, "runner-up");
        var serve = get("/serve")
                .param("slot", String.valueOf(oddSlot.getId()))
                .param("key", marketplace.getPublishableKey())
                .param("advertiser", ownAdvertiser.getSdkKey());

        String first = mockMvc.perform(serve)
                .andExpect(jsonPath("$.headline").value("first choice"))
                .andReturn().getResponse().getContentAsString();
        long firstId = objectMapper.readTree(first).get("creativeId").asLong();

        String second = mockMvc.perform(serve.param("exclude", String.valueOf(firstId)))
                .andExpect(jsonPath("$.headline").value("runner-up"))
                .andReturn().getResponse().getContentAsString();
        long secondId = objectMapper.readTree(second).get("creativeId").asLong();

        // Sloppy lists from a publisher page (trailing comma, empty items, empty value) still serve.
        for (String sloppy : new String[]{firstId + ",", "," + firstId + ",,", ""}) {
            mockMvc.perform(get("/serve")
                            .param("slot", String.valueOf(oddSlot.getId()))
                            .param("key", marketplace.getPublishableKey())
                            .param("advertiser", ownAdvertiser.getSdkKey())
                            .param("exclude", sloppy))
                    .andExpect(status().isOk());
        }

        // Everything excluded: nothing left to show, so the slot stays empty rather than repeating.
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(oddSlot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", ownAdvertiser.getSdkKey())
                        .param("exclude", firstId + "," + secondId))
                .andExpect(status().isNoContent());
    }

    @Test
    void reportsDeliveryPerPlacement() throws Exception {
        AdSlot banner = adSlotRepository.save(new AdSlot(marketplace.getId(), "odd-banner", 333, 111));
        AdSlot infeed = adSlotRepository.save(new AdSlot(marketplace.getId(), "odd-infeed", 333, 111));
        insertActiveCampaign(ownAdvertiser, 1_000_000, "placement test");
        Long campaignId = jdbcTemplate.queryForObject(
                "SELECT id FROM campaigns WHERE advertiser_id = ? AND name = 'placement test'", Long.class, ownAdvertiser.getId());

        // Two impressions on the banner, one on the in-feed slot; one click, on the in-feed one.
        serveAndTrack(banner, false);
        serveAndTrack(banner, false);
        serveAndTrack(infeed, true);

        String today = java.time.LocalDate.now().toString();
        mockMvc.perform(get("/api/v1/reports/placements")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, ownAdvertiser.getId())
                        .param("campaignId", String.valueOf(campaignId))
                        .param("from", today).param("to", today))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].slotName").value("odd-banner"))
                .andExpect(jsonPath("$[0].impressions").value(2))
                .andExpect(jsonPath("$[0].clicks").value(0))
                .andExpect(jsonPath("$[1].slotName").value("odd-infeed"))
                .andExpect(jsonPath("$[1].siteName").value(marketplace.getName()))
                .andExpect(jsonPath("$[1].impressions").value(1))
                .andExpect(jsonPath("$[1].clicks").value(1))
                .andExpect(jsonPath("$[1].spendMicros").value(1_000_000))
                .andExpect(jsonPath("$[1].ctrPercent").value(100.0));

        // Someone else's campaign is invisible, same as every other report.
        Long foreignCampaign = jdbcTemplate.queryForObject("""
                INSERT INTO campaigns (advertiser_id, name, status, bid_micros, daily_budget_micros, total_budget_micros, start_at, end_at)
                VALUES (?, 'foreign', 'DRAFT', 1000000, 100000000, 100000000, now(), now() + interval '1 day') RETURNING id
                """, Long.class, foreignAdvertiser.getId());
        mockMvc.perform(get("/api/v1/reports/placements")
                        .header("Authorization", "Bearer " + adminToken)
                        .header(ACT_AS, ownAdvertiser.getId())
                        .param("campaignId", String.valueOf(foreignCampaign))
                        .param("from", today).param("to", today))
                .andExpect(status().isNotFound());
    }

    @Test
    void marketplaceReportCoversEveryAdvertiserOnItsOwnSlotsOnly() throws Exception {
        AdSlot ownSlot = adSlotRepository.save(new AdSlot(marketplace.getId(), "mp-slot", 333, 111));
        Publisher elsewhere = publisherRepository.save(new Publisher("Elsewhere " + System.nanoTime(), "elsewhere.example"));
        AdSlot otherSiteSlot = adSlotRepository.save(new AdSlot(elsewhere.getId(), "other-site", 333, 111));
        Advertiser selfServe = advertiserRepository.save(new Advertiser("Self Serve Buyer", AdvertiserStatus.ACTIVE));
        insertActiveCampaign(ownAdvertiser, 1_000_000, "own on mp");
        insertActiveCampaign(selfServe, 2_000_000, "self-serve on mp");

        recordDelivery(ownAdvertiser, ownSlot, 3, 1, 1_000_000);
        recordDelivery(selfServe, ownSlot, 2, 2, 2_000_000);
        // The self-serve advertiser also ran elsewhere: not this marketplace's revenue.
        recordDelivery(selfServe, otherSiteSlot, 50, 10, 2_000_000);

        String today = java.time.LocalDate.now().toString();
        mockMvc.perform(get("/api/v1/reports/marketplace")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("from", today).param("to", today))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slots.length()").value(1))
                .andExpect(jsonPath("$.slots[0].slotName").value("mp-slot"))
                .andExpect(jsonPath("$.slots[0].impressions").value(5))
                .andExpect(jsonPath("$.slots[0].clicks").value(3))
                .andExpect(jsonPath("$.slots[0].spendMicros").value(5_000_000))
                // Highest revenue first; only the marketplace's own advertiser can be acted as.
                .andExpect(jsonPath("$.advertisers.length()").value(2))
                .andExpect(jsonPath("$.advertisers[0].name").value("Self Serve Buyer"))
                .andExpect(jsonPath("$.advertisers[0].spendMicros").value(4_000_000))
                .andExpect(jsonPath("$.advertisers[0].ownAdvertiser").value(false))
                .andExpect(jsonPath("$.advertisers[1].name").value("Own Brand"))
                .andExpect(jsonPath("$.advertisers[1].ownAdvertiser").value(true));

        String registerJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"peek-%d@example.com","password":"a-strong-password","advertiserName":"Peek"}
                                """.formatted(System.nanoTime())))
                .andReturn().getResponse().getContentAsString();
        mockMvc.perform(get("/api/v1/reports/marketplace")
                        .header("Authorization", "Bearer " + objectMapper.readTree(registerJson).get("accessToken").asText())
                        .param("from", today).param("to", today))
                .andExpect(status().isForbidden());
    }

    @Test
    void fillRateCountsEveryValidRequestFilledOrNot() throws Exception {
        AdSlot slotUnderTest = adSlotRepository.save(new AdSlot(marketplace.getId(), "fill-slot", 333, 111));
        insertActiveCampaign(ownAdvertiser, 1_000_000, "fills");
        Long creativeId = jdbcTemplate.queryForObject("""
                SELECT cre.id FROM creatives cre JOIN campaigns camp ON camp.id = cre.campaign_id
                WHERE camp.advertiser_id = ? AND camp.name = 'fills'
                """, Long.class, ownAdvertiser.getId());
        var pinned = get("/serve")
                .param("slot", String.valueOf(slotUnderTest.getId()))
                .param("key", marketplace.getPublishableKey())
                .param("advertiser", ownAdvertiser.getSdkKey());

        mockMvc.perform(pinned).andExpect(status().isOk());
        mockMvc.perform(pinned).andExpect(status().isOk());
        // Nothing left once its only creative is excluded: a real request that went unfilled.
        mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(slotUnderTest.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", ownAdvertiser.getSdkKey())
                        .param("exclude", String.valueOf(creativeId)))
                .andExpect(status().isNoContent());
        // A wrong key isn't demand at all, so it isn't counted.
        mockMvc.perform(get("/serve").param("slot", String.valueOf(slotUnderTest.getId())).param("key", "pk_wrong"))
                .andExpect(status().isForbidden());
        serveRequestCounter.flush();

        String today = java.time.LocalDate.now().toString();
        String json = mockMvc.perform(get("/api/v1/reports/marketplace")
                        .header("Authorization", "Bearer " + adminToken)
                        .param("from", today).param("to", today))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var fill = objectMapper.readTree(json).get("fill");
        var row = java.util.stream.StreamSupport.stream(fill.spliterator(), false)
                .filter(n -> n.get("slotId").asLong() == slotUnderTest.getId())
                .findFirst().orElseThrow();
        assertThat(row.get("requests").asLong()).isEqualTo(3);
        assertThat(row.get("filled").asLong()).isEqualTo(2);
        // The daily series covers the whole range (one day here) and includes this test's requests.
        var daily = objectMapper.readTree(json).get("fillDaily");
        assertThat(daily.size()).isEqualTo(1);
        assertThat(daily.get(0).get("day").asText()).isEqualTo(today);
        assertThat(daily.get(0).get("requests").asLong()).isGreaterThanOrEqualTo(3);
        // Every slot of the marketplace is listed, even one never asked for an ad.
        assertThat(fill.size()).isEqualTo(adSlotRepository.findAllByPublisherId(marketplace.getId()).size());
    }

    @Test
    void floorPriceKeepsLowBidsOffTheSlot() throws Exception {
        AdSlot premium = adSlotRepository.save(new AdSlot(marketplace.getId(), "premium", 333, 111));
        insertActiveCampaign(ownAdvertiser, 2_000_000, "cheap"); // ₹2 bid
        var pinned = get("/serve")
                .param("slot", String.valueOf(premium.getId()))
                .param("key", marketplace.getPublishableKey())
                .param("advertiser", ownAdvertiser.getSdkKey());
        mockMvc.perform(pinned).andExpect(status().isOk());

        // ₹3 floor: the ₹2 bid no longer qualifies.
        mockMvc.perform(put("/api/v1/marketplace/slots/{id}/floor", premium.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"floorCpcMicros\":3000000}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.floorCpcMicros").value(3_000_000));
        mockMvc.perform(pinned).andExpect(status().isNoContent());

        // Exactly at the floor qualifies.
        mockMvc.perform(put("/api/v1/marketplace/slots/{id}/floor", premium.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"floorCpcMicros\":2000000}"))
                .andExpect(status().isOk());
        mockMvc.perform(pinned).andExpect(status().isOk());

        // Bad values and other sites' slots are refused.
        mockMvc.perform(put("/api/v1/marketplace/slots/{id}/floor", premium.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"floorCpcMicros\":-1}"))
                .andExpect(status().isBadRequest());
        Publisher elsewhere = publisherRepository.save(new Publisher("Floor Elsewhere " + System.nanoTime(), "floor.example"));
        AdSlot otherSiteSlot = adSlotRepository.save(new AdSlot(elsewhere.getId(), "theirs", 333, 111));
        mockMvc.perform(put("/api/v1/marketplace/slots/{id}/floor", otherSiteSlot.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"floorCpcMicros\":1}"))
                .andExpect(status().isNotFound());
        assertThat(adSlotRepository.findById(otherSiteSlot.getId()).orElseThrow().getFloorCpcMicros()).isZero();

        // The install view shows the floor.
        mockMvc.perform(get("/api/v1/sdk/install").header("Authorization", "Bearer " + adminToken))
                .andExpect(jsonPath("$.slots[?(@.name == 'premium')].floorCpcMicros").value(2_000_000));
    }

    /** Writes delivery rows directly: serving can't put a self-serve advertiser on a chosen slot on demand. */
    private void recordDelivery(Advertiser advertiser, AdSlot slot, int impressions, int clicks, long costMicros) {
        jdbcTemplate.update("""
                INSERT INTO impressions (request_id, campaign_id, creative_id, slot_id, served_at)
                SELECT gen_random_uuid(), cre.campaign_id, cre.id, ?, now()
                FROM creatives cre JOIN campaigns camp ON camp.id = cre.campaign_id
                CROSS JOIN generate_series(1, ?)
                WHERE camp.advertiser_id = ?
                """, slot.getId(), impressions, advertiser.getId());
        jdbcTemplate.update("""
                INSERT INTO clicks (request_id, campaign_id, creative_id, slot_id, clicked_at, cost_micros)
                SELECT gen_random_uuid(), cre.campaign_id, cre.id, ?, now(), ?
                FROM creatives cre JOIN campaigns camp ON camp.id = cre.campaign_id
                CROSS JOIN generate_series(1, ?)
                WHERE camp.advertiser_id = ?
                """, slot.getId(), costMicros, clicks, advertiser.getId());
    }

    private void serveAndTrack(AdSlot slot, boolean click) throws Exception {
        String json = mockMvc.perform(get("/serve")
                        .param("slot", String.valueOf(slot.getId()))
                        .param("key", marketplace.getPublishableKey())
                        .param("advertiser", ownAdvertiser.getSdkKey()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        var served = objectMapper.readTree(json);
        mockMvc.perform(get(served.get("impressionUrl").asText())).andExpect(status().is2xxSuccessful());
        if (click) {
            mockMvc.perform(get(served.get("clickUrl").asText())).andExpect(status().is3xxRedirection());
        }
    }

    private void insertActiveCampaign(Advertiser advertiser, long bidMicros, String headline) {
        Long campaignId = jdbcTemplate.queryForObject("""
                INSERT INTO campaigns (advertiser_id, name, status, bid_micros, daily_budget_micros, total_budget_micros, start_at, end_at)
                VALUES (?, ?, 'ACTIVE', ?, 100000000000, 100000000000, now() - interval '1 hour', now() + interval '1 day')
                RETURNING id
                """, Long.class, advertiser.getId(), headline, bidMicros);
        jdbcTemplate.update("""
                INSERT INTO creatives (campaign_id, headline, image_url, click_url, width, height, status)
                VALUES (?, ?, 'https://example.com/a.png', 'https://example.com', 333, 111, 'ACTIVE')
                """, campaignId, headline);
    }

    @Test
    void onboardsAnAdvertiserIntoTheAdminsOwnMarketplace() throws Exception {
        String json = mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"  Fresh Brand  "}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Fresh Brand"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andReturn().getResponse().getContentAsString();
        long id = objectMapper.readTree(json).get("id").asLong();

        Advertiser saved = advertiserRepository.findById(id).orElseThrow();
        assertThat(saved.getMarketplaceId()).isEqualTo(marketplace.getId());
        assertThat(saved.getSdkKey()).startsWith("ak_");
        // No login asked for, so none made: the admin runs this one through act-as.
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM users WHERE advertiser_id = ?", Integer.class, id)).isZero();

        mockMvc.perform(get("/api/v1/marketplace/advertisers").header("Authorization", "Bearer " + adminToken))
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/v1/campaigns").header("Authorization", "Bearer " + adminToken).header(ACT_AS, id))
                .andExpect(status().isOk());

        // Names are unique per marketplace, ignoring case.
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"fresh brand"}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void onboardingWithALoginLetsTheAdvertiserSignInAsThemselves() throws Exception {
        String email = "onboarded-" + System.nanoTime() + "@example.com";
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Brand With Login","loginEmail":"%s","loginPassword":"a-strong-password"}
                                """.formatted(email)))
                .andExpect(status().isCreated());

        String loginJson = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"a-strong-password"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(loginJson).get("accessToken").asText();

        mockMvc.perform(get("/api/v1/session").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.role").value("ADVERTISER"))
                .andExpect(jsonPath("$.advertiser.name").value("Brand With Login"))
                .andExpect(jsonPath("$.marketplace.id").value(marketplace.getId()));

        // Same email again: refused, and the second advertiser row is rolled back with it.
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Copycat","loginEmail":"%s","loginPassword":"a-strong-password"}
                                """.formatted(email)))
                .andExpect(status().isConflict());
        assertThat(advertiserRepository.existsByMarketplaceIdAndNameIgnoreCase(marketplace.getId(), "Copycat")).isFalse();
    }

    @Test
    void onboardingRejectsBadInputAndNonAdmins() throws Exception {
        // An email with no password.
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Half Login","loginEmail":"half-%d@example.com"}
                                """.formatted(System.nanoTime())))
                .andExpect(status().isBadRequest());
        // Blank name.
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"   "}
                                """))
                .andExpect(status().isBadRequest());

        String registerJson = mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"nosy-%d@example.com","password":"a-strong-password","advertiserName":"Nosy"}
                                """.formatted(System.nanoTime())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String advertiserToken = objectMapper.readTree(registerJson).get("accessToken").asText();
        mockMvc.perform(post("/api/v1/marketplace/advertisers")
                        .header("Authorization", "Bearer " + advertiserToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Sneaky"}
                                """))
                .andExpect(status().isForbidden());
    }
}
