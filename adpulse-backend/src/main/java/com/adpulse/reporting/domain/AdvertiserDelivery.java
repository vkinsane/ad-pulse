package com.adpulse.reporting.domain;

/** One advertiser's delivery on a marketplace's slots. {@code ownAdvertiser} false = a self-serve buyer. */
public record AdvertiserDelivery(
        Long advertiserId,
        String name,
        boolean ownAdvertiser,
        long impressions,
        long clicks,
        long spendMicros
) {
}
