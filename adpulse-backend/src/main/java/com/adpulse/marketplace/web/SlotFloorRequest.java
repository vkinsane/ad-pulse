package com.adpulse.marketplace.web;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/** Minimum CPC bid for a slot, in micros. 0 removes the floor; capped at ₹1,000 to catch typos. */
public record SlotFloorRequest(@NotNull @Min(0) @Max(1_000_000_000L) Long floorCpcMicros) {
}
