package com.adpulse.reporting.domain;

import java.math.BigDecimal;

public record CreativeMetric(
        Long creativeId,
        String headline,
        long impressions,
        long clicks,
        long spendMicros,
        BigDecimal ctrPercent
) {
}
