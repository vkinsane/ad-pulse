package com.adpulse.pacing.scheduling;

import com.adpulse.pacing.service.InMemoryBudgetPacer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically drains {@link InMemoryBudgetPacer}'s in-memory pending spend
 * to campaign_spend_daily. Gated by the same property as the pacer itself
 * -- under adpulse.pacing.strategy=row-lock there is no in-memory state to
 * flush, so this bean doesn't exist at all.
 */
@Component
@ConditionalOnProperty(name = "adpulse.pacing.strategy", havingValue = "in-memory", matchIfMissing = true)
public class PacingFlushScheduler {

    private final InMemoryBudgetPacer inMemoryBudgetPacer;

    public PacingFlushScheduler(InMemoryBudgetPacer inMemoryBudgetPacer) {
        this.inMemoryBudgetPacer = inMemoryBudgetPacer;
    }

    @Scheduled(fixedRateString = "${adpulse.pacing.flush-interval-ms}")
    public void flush() {
        inMemoryBudgetPacer.flushPendingSpend();
    }
}
