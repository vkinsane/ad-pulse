package com.adpulse.reporting.domain;

import java.math.BigDecimal;

public record OverviewMetric(
        long campaignsWithActivity,
        long impressions,
        long clicks,
        long spendMicros,
        BigDecimal ctrPercent
) {
}
