package com.adpulse.reporting.domain;

import java.math.BigDecimal;

/**
 * Delivery for one ad slot. {@code slotId} null = clicks recorded before V6 that can't be tied to
 * a slot; they still count in totals, so the table adds up to the overview.
 */
public record PlacementMetric(
        Long slotId,
        String slotName,
        Integer width,
        Integer height,
        String siteName,
        long impressions,
        long clicks,
        long spendMicros,
        BigDecimal ctrPercent
) {
}
