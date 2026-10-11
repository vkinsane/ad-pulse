package com.adpulse.creative.web;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.creative.service.CreativeService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class CreativeController {

    private final CreativeService creativeService;

    public CreativeController(CreativeService creativeService) {
        this.creativeService = creativeService;
    }

    @GetMapping("/api/v1/campaigns/{campaignId}/creatives")
    public List<CreativeResponse> listForCampaign(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long campaignId
    ) {
        return creativeService.listForCampaign(principal, campaignId).stream()
                .map(CreativeResponse::from)
                .toList();
    }

    @PostMapping("/api/v1/campaigns/{campaignId}/creatives")
    @PreAuthorize("hasRole('ADVERTISER')")
    public ResponseEntity<CreativeResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long campaignId,
            @Valid @RequestBody CreativeRequest request
    ) {
        CreativeResponse response = CreativeResponse.from(creativeService.create(principal, campaignId, request));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/api/v1/creatives/{id}")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CreativeResponse update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody CreativeRequest request
    ) {
        return CreativeResponse.from(creativeService.update(principal, id, request));
    }

    @DeleteMapping("/api/v1/creatives/{id}")
    @PreAuthorize("hasRole('ADVERTISER')")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        creativeService.delete(principal, id);
        return ResponseEntity.noContent().build();
    }
}
