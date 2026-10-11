package com.adpulse.reporting.service;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.reporting.domain.LiveMetric;
import com.adpulse.reporting.repo.ReportingRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;

/**
 * Holds every subscribed SSE client and does the actual query-and-push.
 * ADMIN subscribers go in their own list rather than a null-keyed map
 * entry -- ConcurrentHashMap can't take a null key, and platform-wide vs.
 * per-advertiser are different enough queries that separate collections
 * read more clearly than a sentinel value.
 */
@Service
public class LiveMetricsRegistry {

    private final ReportingRepository reportingRepository;
    private final List<SseEmitter> platformEmitters = new CopyOnWriteArrayList<>();
    private final Map<Long, List<SseEmitter>> advertiserEmitters = new ConcurrentHashMap<>();

    public LiveMetricsRegistry(ReportingRepository reportingRepository) {
        this.reportingRepository = reportingRepository;
    }

    /**
     * EventSource clients reconnect automatically, so this timeout just
     * bounds one connection segment, not how long the feature "lives" --
     * explicit and long on purpose, to override the servlet container's
     * much shorter default async-request timeout.
     */
    public SseEmitter subscribe(AuthenticatedUser principal) {
        SseEmitter emitter = new SseEmitter(TimeUnit.MINUTES.toMillis(30));
        Long advertiserScope = principal.isAdmin() ? null : principal.advertiserId();

        if (advertiserScope == null) {
            platformEmitters.add(emitter);
            emitter.onCompletion(() -> platformEmitters.remove(emitter));
            emitter.onTimeout(() -> platformEmitters.remove(emitter));
            emitter.onError(ex -> platformEmitters.remove(emitter));
        } else {
            advertiserEmitters.computeIfAbsent(advertiserScope, id -> new CopyOnWriteArrayList<>()).add(emitter);
            emitter.onCompletion(() -> removeAdvertiserEmitter(advertiserScope, emitter));
            emitter.onTimeout(() -> removeAdvertiserEmitter(advertiserScope, emitter));
            emitter.onError(ex -> removeAdvertiserEmitter(advertiserScope, emitter));
        }

        sendTo(emitter, reportingRepository.liveMetrics(advertiserScope));
        return emitter;
    }

    /** Called on a timer by LiveMetricsBroadcastScheduler. */
    public void broadcast() {
        if (!platformEmitters.isEmpty()) {
            LiveMetric platformMetric = reportingRepository.liveMetrics(null);
            for (SseEmitter emitter : platformEmitters) {
                sendOrRemove(emitter, platformMetric, () -> platformEmitters.remove(emitter));
            }
        }

        for (Long advertiserId : advertiserEmitters.keySet()) {
            List<SseEmitter> emitters = advertiserEmitters.get(advertiserId);
            if (emitters == null || emitters.isEmpty()) {
                continue;
            }
            LiveMetric metric = reportingRepository.liveMetrics(advertiserId);
            for (SseEmitter emitter : emitters) {
                sendOrRemove(emitter, metric, () -> removeAdvertiserEmitter(advertiserId, emitter));
            }
        }
    }

    private void sendTo(SseEmitter emitter, LiveMetric metric) {
        try {
            emitter.send(SseEmitter.event().name("metrics").data(metric));
        } catch (IOException ex) {
            emitter.completeWithError(ex);
        }
    }

    private void sendOrRemove(SseEmitter emitter, LiveMetric metric, Runnable onFailure) {
        try {
            emitter.send(SseEmitter.event().name("metrics").data(metric));
        } catch (IOException ex) {
            onFailure.run();
        }
    }

    /**
     * Atomic check-and-prune via compute() -- a separate get/isEmpty/remove
     * sequence would race a new subscriber landing in the list between the
     * check and the removal, silently dropping it. Same pattern
     * InMemoryBudgetPacer.stateFor() uses for its own atomic get-or-create.
     */
    private void removeAdvertiserEmitter(Long advertiserId, SseEmitter emitter) {
        advertiserEmitters.compute(advertiserId, (id, emitters) -> {
            if (emitters == null) {
                return null;
            }
            emitters.remove(emitter);
            return emitters.isEmpty() ? null : emitters;
        });
    }
}
