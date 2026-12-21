package com.adpulse.serving.service;

import jakarta.annotation.PreDestroy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;

/**
 * Counts /serve requests per slot and day, filled or not, for fill rate.
 *
 * LEARN: same trade as InMemoryBudgetPacer. A DB upsert on every ad request would put a write (and
 * row-lock contention on hot slots) on the hottest path, so requests only bump in-memory LongAdders
 * (cheap under contention: each thread adds to its own cell) and a scheduler flushes the totals as
 * one batched upsert every few seconds. The cost: a crash loses at most one interval of counts,
 * which is fine for a ratio on a dashboard, and not fine for money (pacing flushes spend the same
 * way but re-reads the DB on warm-up).
 */
@Component
public class ServeRequestCounter {

    private record SlotDay(Long slotId, LocalDate day) {
    }

    private static final class Counts {
        final LongAdder requests = new LongAdder();
        final LongAdder filled = new LongAdder();
    }

    private final ConcurrentHashMap<SlotDay, Counts> counts = new ConcurrentHashMap<>();
    private final JdbcTemplate jdbcTemplate;

    public ServeRequestCounter(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void record(Long slotId, boolean filled) {
        Counts c = counts.computeIfAbsent(new SlotDay(slotId, LocalDate.now()), k -> new Counts());
        c.requests.increment();
        if (filled) {
            c.filled.increment();
        }
    }

    /** Public so tests can flush on demand instead of waiting for the schedule. */
    @Scheduled(fixedRateString = "${adpulse.serving.request-count-flush-ms:5000}")
    public synchronized void flush() {
        LocalDate today = LocalDate.now();
        List<Object[]> rows = new ArrayList<>();
        counts.forEach((key, c) -> {
            long requests = c.requests.sumThenReset();
            long filled = c.filled.sumThenReset();
            if (requests > 0) {
                rows.add(new Object[]{key.slotId(), java.sql.Date.valueOf(key.day()), requests, filled});
            }
            // Yesterday's counter is done once drained; today's stays to avoid re-creating it per request.
            if (key.day().isBefore(today)) {
                counts.remove(key, c);
            }
        });
        if (!rows.isEmpty()) {
            jdbcTemplate.batchUpdate("""
                    INSERT INTO slot_requests_daily (slot_id, day, requests, filled)
                    VALUES (?, ?, ?, ?)
                    ON CONFLICT (slot_id, day) DO UPDATE
                    SET requests = slot_requests_daily.requests + EXCLUDED.requests,
                        filled = slot_requests_daily.filled + EXCLUDED.filled
                    """, rows);
        }
    }

    /** Don't lose the last few seconds on a clean shutdown. */
    @PreDestroy
    public void flushOnShutdown() {
        flush();
    }
}
