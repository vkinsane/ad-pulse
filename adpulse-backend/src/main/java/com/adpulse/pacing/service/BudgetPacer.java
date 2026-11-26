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
/**
 * LEARN [Q46, Q24, Q25, Q20]: Strategy pattern -- callers (TrackingService) depend on this interface, and
 * Spring supplies exactly one implementation, chosen by config. Programming to an interface is what lets
 * us swap implementations without touching callers (and mock them in unit tests). If two implementations were
 * both beans, injection would be ambiguous (NoUniqueBeanDefinitionException) and we'd need {@code @Primary} or
 * {@code @Qualifier} (checklist T1); here {@code @ConditionalOnProperty} makes only one bean exist.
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
