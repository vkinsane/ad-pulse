package com.adpulse.reporting.domain;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DailyMetric(
        LocalDate day,
        long impressions,
        long clicks,
        long spendMicros,
        long cumulativeSpendMicros,
        BigDecimal ctrPercent
) {
}
