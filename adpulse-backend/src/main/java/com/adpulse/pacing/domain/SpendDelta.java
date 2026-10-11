package com.adpulse.pacing.domain;

import java.time.LocalDate;

/**
 * One campaign's accumulated-but-unflushed spend, drained from
 * {@link com.adpulse.pacing.service.InMemoryBudgetPacer}'s in-memory
 * pending counters for a batched write to campaign_spend_daily.
 */
public record SpendDelta(Long campaignId, LocalDate day, long spendMicros, long clicks) {
}
