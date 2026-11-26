package com.adpulse.campaign.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.time.Instant;
import java.util.Map;

/**
 * LEARN [Q40, Q41, Q57, Q5]: a DTO (Data Transfer Object) is the shape of the HTTP contract, separate from
 * the {@code Campaign} entity. Using a request DTO means a client can't set fields it shouldn't (id, status,
 * version -- "mass assignment") and the API doesn't change when the table does. Java {@code record}s are
 * ideal DTOs: immutable and boilerplate-free. Bean Validation annotations (@NotBlank, @Positive, @NotNull)
 * are enforced when the controller parameter is annotated with {@code @Valid}.
 *
 * <p>startAt intentionally has no @FutureOrPresent: a campaign is allowed to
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
