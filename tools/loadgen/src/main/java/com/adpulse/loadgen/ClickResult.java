package com.adpulse.loadgen;

/**
 * One simulated ad view's outcome: either a click landed (statusCode from
 * the click-URL request) or /serve itself returned 204 because the
 * campaign had already dropped out of the candidate pool.
 */
public record ClickResult(boolean served, int statusCode, long latencyNanos) {

    static ClickResult notServed(long latencyNanos) {
        return new ClickResult(false, 204, latencyNanos);
    }

    static ClickResult clicked(int statusCode, long latencyNanos) {
        return new ClickResult(true, statusCode, latencyNanos);
    }
}
