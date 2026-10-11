package com.adpulse.advertiser.web;

import jakarta.validation.constraints.NotNull;

import com.adpulse.advertiser.domain.AdvertiserStatus;

public record AdvertiserStatusUpdateRequest(@NotNull AdvertiserStatus status) {
}
