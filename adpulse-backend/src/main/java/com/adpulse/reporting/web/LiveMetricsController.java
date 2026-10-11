package com.adpulse.reporting.web;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.reporting.service.LiveMetricsRegistry;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * A sibling of /api/v1/reports/**, not nested under it -- the project
 * brief commits to this exact path. No @PreAuthorize: authenticated,
 * either role, scoped inside LiveMetricsRegistry -- same pattern
 * ReportingController uses for /overview.
 */
@RestController
public class LiveMetricsController {

    private final LiveMetricsRegistry liveMetricsRegistry;

    public LiveMetricsController(LiveMetricsRegistry liveMetricsRegistry) {
        this.liveMetricsRegistry = liveMetricsRegistry;
    }

    @GetMapping(value = "/api/v1/stream/metrics", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(@AuthenticationPrincipal AuthenticatedUser principal) {
        return liveMetricsRegistry.subscribe(principal);
    }
}
