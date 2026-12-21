package com.adpulse.reporting.domain;

import java.util.List;

/** A marketplace admin's view of its own inventory, across every advertiser that ran on it. */
public record MarketplaceReport(List<PlacementMetric> slots, List<AdvertiserDelivery> advertisers, List<SlotFill> fill, List<DailyFill> fillDaily) {
}
