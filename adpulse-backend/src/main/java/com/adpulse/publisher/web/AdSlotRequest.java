package com.adpulse.publisher.web;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;

public record AdSlotRequest(@NotBlank String name, @Positive int width, @Positive int height) {
}
