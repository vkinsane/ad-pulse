package com.adpulse.reporting.scheduling;

import com.adpulse.reporting.service.LiveMetricsRegistry;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Thin trigger -- all the actual subscriber bookkeeping and querying lives in LiveMetricsRegistry. */
@Component
public class LiveMetricsBroadcastScheduler {

    private final LiveMetricsRegistry registry;

    public LiveMetricsBroadcastScheduler(LiveMetricsRegistry registry) {
        this.registry = registry;
    }

    @Scheduled(fixedRateString = "${adpulse.reporting.live-feed-interval-ms}")
    public void broadcast() {
        registry.broadcast();
    }
}
