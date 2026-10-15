package com.adpulse.campaign.web;

import com.adpulse.campaign.domain.Campaign;

import java.time.Instant;
import java.util.Map;

public record CampaignResponse(
        Long id,
        Long advertiserId,
        String name,
        String status,
        long bidMicros,
        long dailyBudgetMicros,
        long totalBudgetMicros,
        long spendMicros,
        Instant startAt,
        Instant endAt,
        Map<String, Object> targeting,
        long version,
        Instant createdAt,
        Instant updatedAt
) {

    /** spendMicros is looked up from the pacing ledger by the caller -- see CampaignController. */
    public static CampaignResponse from(Campaign campaign, long spendMicros) {
        return new CampaignResponse(
                campaign.getId(),
                campaign.getAdvertiserId(),
                campaign.getName(),
                campaign.getStatus().name(),
                campaign.getBidMicros(),
                campaign.getDailyBudgetMicros(),
                campaign.getTotalBudgetMicros(),
                spendMicros,
                campaign.getStartAt(),
                campaign.getEndAt(),
                campaign.getTargeting(),
                campaign.getVersion(),
                campaign.getCreatedAt(),
                campaign.getUpdatedAt()
        );
    }
}
