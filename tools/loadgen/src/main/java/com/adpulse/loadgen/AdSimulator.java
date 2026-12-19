package com.adpulse.loadgen;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.concurrent.Callable;

/**
 * One simulated ad view, end to end: GET /serve for a fresh signed click
 * token (every call needs its own -- tokens carry a unique requestId, and
 * reusing one across calls would just hit the click-dedupe no-op path
 * instead of exercising the pacer), then GET the click URL it returns.
 * clickUrl comes back relative ("/t/click?token=..."), so the base URL is
 * prepended here. Redirects must not be followed -- the landing page is a
 * fake example.com URL, and the status this harness cares about is the
 * 302 from /t/click itself, not whatever example.com would say.
 */
final class AdSimulator implements Callable<ClickResult> {

    private final HttpClient client;
    private final String baseUrl;
    private final long slotId;
    private final String publishableKey;

    AdSimulator(HttpClient client, String baseUrl, long slotId, String publishableKey) {
        this.client = client;
        this.baseUrl = baseUrl;
        this.slotId = slotId;
        this.publishableKey = publishableKey;
    }

    @Override
    public ClickResult call() throws Exception {
        long start = System.nanoTime();

        HttpRequest serveRequest = HttpRequest.newBuilder(
                        URI.create(baseUrl + "/serve?slot=" + slotId + "&key=" + publishableKey + "&city=Pune&device=mobile"))
                .GET()
                .build();
        HttpResponse<String> serveResponse = client.send(serveRequest, HttpResponse.BodyHandlers.ofString());

        if (serveResponse.statusCode() == 204) {
            return ClickResult.notServed(System.nanoTime() - start);
        }
        if (serveResponse.statusCode() != 200) {
            throw new IllegalStateException("GET /serve returned " + serveResponse.statusCode() + ": " + serveResponse.body());
        }

        String clickUrl = JsonFields.stringField(serveResponse.body(), "clickUrl");
        HttpRequest clickRequest = HttpRequest.newBuilder(URI.create(baseUrl + clickUrl)).GET().build();
        HttpResponse<String> clickResponse = client.send(clickRequest, HttpResponse.BodyHandlers.ofString());

        return ClickResult.clicked(clickResponse.statusCode(), System.nanoTime() - start);
    }
}
