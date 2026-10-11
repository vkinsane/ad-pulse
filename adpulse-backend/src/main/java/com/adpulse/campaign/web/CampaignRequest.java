package com.adpulse.campaign.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.Instant;
import java.util.Map;

/**
 * startAt intentionally has no @FutureOrPresent: a campaign is allowed to
 * start in the past, so activating it serves immediately rather than
 * waiting for a future date.
 */
public record CampaignRequest(
        @NotBlank String name,
        @Positive long bidMicros,
        @Positive long dailyBudgetMicros,
        @Positive long totalBudgetMicros,
        @NotNull Instant startAt,
        @NotNull Instant endAt,
        Map<String, Object> targeting
) {
}
