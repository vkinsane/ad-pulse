package com.adpulse.publisher.web;

public record InventorySlotResponse(Long id, String name, int width, int height, Long publisherId, String publisherName, String publisherDomain) {
}
