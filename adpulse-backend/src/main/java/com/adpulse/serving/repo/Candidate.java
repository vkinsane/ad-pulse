package com.adpulse.serving.repo;

import java.util.Map;

/** One (campaign, creative) pair eligible for a slot, before targeting is evaluated. */
public record Candidate(
        Long campaignId,
        long bidMicros,
        Map<String, Object> targeting,
        Long creativeId,
        String headline,
        String imageUrl,
        String clickUrl
) {
}
