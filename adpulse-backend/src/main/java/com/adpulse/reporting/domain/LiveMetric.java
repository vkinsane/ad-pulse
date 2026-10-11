package com.adpulse.reporting.domain;

import java.math.BigDecimal;

/**
 * Sourced from campaign_spend_daily (the pacing ledger), not
 * creative_daily_rollup -- no staleness beyond pacing v2's own flush
 * interval (default 1000ms), unlike {@link OverviewMetric} which lags up to
 * rollup-refresh-interval-ms (10s). Kept as a distinct type from
 * OverviewMetric, same shape, so "fresh ledger" data and "stale rollup"
 * data can't be confused for each other at the type level.
 */
public record LiveMetric(
        long campaignsWithActivity,
        long impressions,
        long clicks,
        long spendMicros,
        BigDecimal ctrPercent
) {
}
