package com.adpulse.publisher.web;

import com.adpulse.publisher.domain.AdSlot;

import java.time.Instant;

public record AdSlotResponse(Long id, Long publisherId, String name, int width, int height, Instant createdAt) {

    public static AdSlotResponse from(AdSlot slot) {
        return new AdSlotResponse(
                slot.getId(),
                slot.getPublisherId(),
                slot.getName(),
                slot.getWidth(),
                slot.getHeight(),
                slot.getCreatedAt()
        );
    }
}
