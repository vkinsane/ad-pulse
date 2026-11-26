package com.adpulse.publisher.web;

import com.adpulse.publisher.service.PublisherService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Publishers and their ad slots are onboarded by AdPulse, not self-serve --
 * there's no "publisher" role yet, so every endpoint here is ADMIN-only.
 */
// LEARN [Q126, Q114]: @PreAuthorize at CLASS level applies to every method (needs @EnableMethodSecurity).
// hasRole('ADMIN') is checked against the "ROLE_ADMIN" authority the JWT filter granted. A failed check throws
// AccessDeniedException -> 403 (authenticated but not allowed), unlike the 401 of a missing token (Q127).
@RestController
@RequestMapping("/api/v1/publishers")
@PreAuthorize("hasRole('ADMIN')")
public class PublisherController {

    private final PublisherService publisherService;

    public PublisherController(PublisherService publisherService) {
        this.publisherService = publisherService;
    }

    @GetMapping
    public List<PublisherResponse> list() {
        return publisherService.list().stream().map(PublisherResponse::from).toList();
    }

    @PostMapping
    public ResponseEntity<PublisherResponse> create(@Valid @RequestBody PublisherRequest request) {
        PublisherResponse response = PublisherResponse.from(publisherService.create(request.name(), request.domain()));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{publisherId}/slots")
    public List<AdSlotResponse> listSlots(@PathVariable Long publisherId) {
        return publisherService.listSlots(publisherId).stream().map(AdSlotResponse::from).toList();
    }

    @PostMapping("/{publisherId}/slots")
    public ResponseEntity<AdSlotResponse> createSlot(@PathVariable Long publisherId, @Valid @RequestBody AdSlotRequest request) {
        AdSlotResponse response = AdSlotResponse.from(
                publisherService.createSlot(publisherId, request.name(), request.width(), request.height())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
