package com.adpulse.pacing.domain;

/** A snapshot of one campaign's campaign_spend_daily row, read under a row lock. */
public record DailySpend(long spendMicros, long impressions, long clicks) {
}
