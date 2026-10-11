package com.adpulse.pacing.domain;

import java.time.LocalDate;

/**
 * Immutable per-campaign remaining-budget view held in an AtomicReference
 * by {@link com.adpulse.pacing.service.InMemoryBudgetPacer}. {@code day} is
 * the UTC date this snapshot's daily figure was warmed for -- a day
 * rollover is detected by comparing it against the day being charged.
 */
public record BudgetSnapshot(long remainingDailyMicros, long remainingTotalMicros, LocalDate day) {
}
