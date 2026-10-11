package com.adpulse.creative.web;

import com.adpulse.creative.domain.Creative;

import java.time.Instant;

public record CreativeResponse(
        Long id,
        Long campaignId,
        String headline,
        String imageUrl,
        String clickUrl,
        int width,
        int height,
        String status,
        Instant createdAt,
        Instant updatedAt
) {

    public static CreativeResponse from(Creative creative) {
        return new CreativeResponse(
                creative.getId(),
                creative.getCampaignId(),
                creative.getHeadline(),
                creative.getImageUrl(),
                creative.getClickUrl(),
                creative.getWidth(),
                creative.getHeight(),
                creative.getStatus().name(),
                creative.getCreatedAt(),
                creative.getUpdatedAt()
        );
    }
}
