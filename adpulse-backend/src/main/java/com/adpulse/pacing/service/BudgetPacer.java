package com.adpulse.pacing.service;

import java.time.LocalDate;

/**
 * Enforces campaign budgets on the serving/tracking hot path. Two
 * implementations exist so the before/after cost of pacing v2 can be
 * measured by flipping {@code adpulse.pacing.strategy} rather than
 * checking out old code: {@link RowLockBudgetPacer} (v1, correct but
 * serializes every click per campaign+day) and {@link InMemoryBudgetPacer}
 * (v2, lock-free in-process accounting with a batched flush to Postgres).
 */
public interface BudgetPacer {

    /**
     * Charges {@code costMicros} against the campaign's daily and total
     * budget if both allow it. Returns false -- and ensures the campaign is
     * flipped to EXHAUSTED -- the moment a click would push spend over
     * either cap; the caller must not charge the advertiser when this
     * returns false.
     */
    boolean chargeIfBudgetAllows(Long campaignId, LocalDate day, long costMicros);

    /** Impressions are free under CPC pricing -- nothing to enforce, just count them. */
    void recordFreeImpression(Long campaignId, LocalDate day);
}
