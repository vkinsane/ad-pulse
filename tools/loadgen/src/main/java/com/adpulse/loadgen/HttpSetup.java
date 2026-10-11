package com.adpulse.loadgen;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Registers a fresh advertiser and creates+activates one campaign with one
 * creative, entirely over AdPulse's real public API -- mirrors exactly what
 * the integration tests do (register, create, activate, add creative), just
 * without MockMvc. The creative is fixed at 300x250 to match the ad_slot
 * this harness expects to already exist (see tools/loadgen/README.md for
 * the one-time admin/publisher/slot bootstrap).
 */
final class HttpSetup {

    private static final int CREATIVE_WIDTH = 300;
    private static final int CREATIVE_HEIGHT = 250;

    private final HttpClient client;
    private final String baseUrl;

    HttpSetup(HttpClient client, String baseUrl) {
        this.client = client;
        this.baseUrl = baseUrl;
    }

    record CampaignContext(long campaignId) {
    }

    CampaignContext run(long bidMicros, long dailyBudgetMicros, long totalBudgetMicros, String strategyLabel) throws Exception {
        String email = "loadgen-" + strategyLabel + "-" + System.nanoTime() + "@example.com";
        String accessToken = registerAdvertiser(email);
        long campaignId = createCampaign(accessToken, bidMicros, dailyBudgetMicros, totalBudgetMicros);
        activate(accessToken, campaignId);
        createCreative(accessToken, campaignId);
        return new CampaignContext(campaignId);
    }

    private String registerAdvertiser(String email) throws Exception {
        String body = """
                {"email":"%s","password":"a-strong-password","advertiserName":"Loadgen Advertiser"}
                """.formatted(email);
        String response = post("/api/v1/auth/register", null, body, 201);
        return JsonFields.stringField(response, "accessToken");
    }

    private long createCampaign(String accessToken, long bidMicros, long dailyBudgetMicros, long totalBudgetMicros) throws Exception {
        Instant startAt = Instant.now().minus(1, ChronoUnit.HOURS);
        Instant endAt = Instant.now().plus(30, ChronoUnit.DAYS);
        String body = """
                {
                  "name": "Loadgen Campaign",
                  "bidMicros": %d,
                  "dailyBudgetMicros": %d,
                  "totalBudgetMicros": %d,
                  "startAt": "%s",
                  "endAt": "%s",
                  "targeting": {}
                }
                """.formatted(bidMicros, dailyBudgetMicros, totalBudgetMicros, startAt, endAt);
        String response = post("/api/v1/campaigns", accessToken, body, 201);
        return JsonFields.numberField(response, "id");
    }

    private void activate(String accessToken, long campaignId) throws Exception {
        post("/api/v1/campaigns/" + campaignId + "/activate", accessToken, "", 200);
    }

    private void createCreative(String accessToken, long campaignId) throws Exception {
        String landingUrl = "https://example.com/loadgen-landing-" + System.nanoTime();
        String body = """
                {"headline":"Loadgen Ad","imageUrl":"https://example.com/loadgen.png","clickUrl":"%s","width":%d,"height":%d}
                """.formatted(landingUrl, CREATIVE_WIDTH, CREATIVE_HEIGHT);
        post("/api/v1/campaigns/" + campaignId + "/creatives", accessToken, body, 201);
    }

    private String post(String path, String bearerToken, String body, int expectedStatus) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body));
        if (bearerToken != null) {
            builder.header("Authorization", "Bearer " + bearerToken);
        }
        HttpResponse<String> response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != expectedStatus) {
            throw new IllegalStateException(
                    "POST " + path + " expected " + expectedStatus + " but got " + response.statusCode() + ": " + response.body());
        }
        return response.body();
    }
}
