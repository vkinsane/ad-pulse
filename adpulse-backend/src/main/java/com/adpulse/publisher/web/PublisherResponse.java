package com.adpulse.publisher.web;

import com.adpulse.publisher.domain.Publisher;

import java.time.Instant;

public record PublisherResponse(Long id, String name, String domain, String publishableKey, Instant createdAt) {

    public static PublisherResponse from(Publisher publisher) {
        return new PublisherResponse(publisher.getId(), publisher.getName(), publisher.getDomain(),
                publisher.getPublishableKey(), publisher.getCreatedAt());
    }
}
