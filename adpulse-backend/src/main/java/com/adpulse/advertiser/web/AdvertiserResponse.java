package com.adpulse.advertiser.web;

import com.adpulse.advertiser.domain.Advertiser;

import java.time.Instant;

public record AdvertiserResponse(Long id, String name, String status, Instant createdAt) {

    public static AdvertiserResponse from(Advertiser advertiser) {
        return new AdvertiserResponse(
                advertiser.getId(),
                advertiser.getName(),
                advertiser.getStatus().name(),
                advertiser.getCreatedAt()
        );
    }
}
