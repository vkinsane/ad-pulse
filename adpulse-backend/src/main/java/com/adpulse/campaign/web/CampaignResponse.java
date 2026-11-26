package com.adpulse.campaign.web;

import com.adpulse.campaign.domain.Campaign;

import java.time.Instant;
import java.util.Map;

/**
 * LEARN [Q41, Q43, Q46]: response DTO. The static factory {@code from(...)} is the Entity -> DTO conversion
 * done by hand (Factory Method pattern). A mapping library such as ModelMapper/MapStruct can generate this
 * (Q43, checklist T11); here we keep it manual because spendMicros comes from a different source than the entity.
 */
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
