package com.adpulse.reporting.domain;

/** Valid /serve requests for one slot and how many came back with an ad. */
public record SlotFill(Long slotId, String slotName, int width, int height, long requests, long filled) {
}
