package com.adpulse.publisher.web;

import jakarta.validation.constraints.NotBlank;

public record PublisherRequest(@NotBlank String name, @NotBlank String domain) {
}
