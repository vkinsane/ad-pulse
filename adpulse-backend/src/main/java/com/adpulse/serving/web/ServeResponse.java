package com.adpulse.serving.web;

public record ServeResponse(
        Long creativeId,
        String headline,
        String imageUrl,
        String impressionUrl,
        String clickUrl
) {
}
