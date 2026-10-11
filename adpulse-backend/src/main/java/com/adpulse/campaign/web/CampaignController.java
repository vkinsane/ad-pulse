package com.adpulse.campaign.web;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.campaign.service.CampaignService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/campaigns")
public class CampaignController {

    private final CampaignService campaignService;

    public CampaignController(CampaignService campaignService) {
        this.campaignService = campaignService;
    }

    @GetMapping
    public Page<CampaignResponse> list(@AuthenticationPrincipal AuthenticatedUser principal, Pageable pageable) {
        return campaignService.list(principal, pageable).map(CampaignResponse::from);
    }

    @GetMapping("/{id}")
    public CampaignResponse get(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        return CampaignResponse.from(campaignService.get(principal, id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADVERTISER')")
    public ResponseEntity<CampaignResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CampaignRequest request
    ) {
        CampaignResponse response = CampaignResponse.from(campaignService.create(principal, request));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody CampaignRequest request
    ) {
        return CampaignResponse.from(campaignService.update(principal, id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADVERTISER')")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        campaignService.delete(principal, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/activate")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse activate(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        return CampaignResponse.from(campaignService.activate(principal, id));
    }

    @PostMapping("/{id}/pause")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse pause(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        return CampaignResponse.from(campaignService.pause(principal, id));
    }

    @PostMapping("/{id}/resume")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse resume(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        return CampaignResponse.from(campaignService.resume(principal, id));
    }
}
