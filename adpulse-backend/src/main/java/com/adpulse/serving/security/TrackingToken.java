package com.adpulse.serving.security;

import java.util.UUID;

/** Decoded claims from a signed tracking token minted by {@link TrackingTokenService} at serve time. */
public record TrackingToken(
        UUID requestId,
        Long campaignId,
        Long creativeId,
        Long slotId,
        TrackingTokenType type
) {
}
