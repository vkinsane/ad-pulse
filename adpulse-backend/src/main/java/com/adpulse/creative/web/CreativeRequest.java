package com.adpulse.creative.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public record CreativeRequest(
        @NotBlank String headline,
        @NotBlank String imageUrl,
        @NotBlank String clickUrl,
        @Positive int width,
        @Positive int height
) {
}
