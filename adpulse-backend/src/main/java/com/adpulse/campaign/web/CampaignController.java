package com.adpulse.campaign.web;

import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.campaign.domain.Campaign;
import com.adpulse.campaign.service.CampaignService;
import com.adpulse.reporting.repo.ReportingRepository;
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

import java.util.List;
import java.util.Map;

/**
 * LEARN [Q48-Q52, Q80, Q115, Q41, Q42, Q39]: REST verbs map to CRUD -- {@code @GetMapping} read,
 * {@code @PostMapping} create (or an action like /activate), {@code @PutMapping} full replace,
 * {@code @DeleteMapping} remove (and {@code @PatchMapping} partial update, see AdvertiserController).
 * {@code @PathVariable} reads a segment of the URL path ({@code /{id}}) and identifies a resource;
 * {@code @RequestParam} reads the query string ({@code ?from=...}) and filters/modifies the request.
 * {@code @AuthenticationPrincipal} injects the user the JWT filter authenticated. A {@code Pageable}
 * parameter is filled from {@code ?page=0&size=20&sort=name,desc}. {@code @PreAuthorize} is RBAC (Q115)
 * on top of the URL rules in SecurityConfig. The controller maps entity -> DTO ({@code CampaignResponse})
 * before returning (Q41).
 *
 * <p>Known smell (Q42): this controller also injects {@code ReportingRepository} directly -- see
 * checklist task T12 for moving that lookup behind a service.
 */
@RestController
@RequestMapping("/api/v1/campaigns")
public class CampaignController {

    private final CampaignService campaignService;
    private final ReportingRepository reportingRepository;

    public CampaignController(CampaignService campaignService, ReportingRepository reportingRepository) {
        this.campaignService = campaignService;
        this.reportingRepository = reportingRepository;
    }

    @GetMapping
    public Page<CampaignResponse> list(@AuthenticationPrincipal AuthenticatedUser principal, Pageable pageable) {
        Page<Campaign> page = campaignService.list(principal, pageable);
        List<Long> ids = page.getContent().stream().map(Campaign::getId).toList();
        Map<Long, Long> spendByCampaign = reportingRepository.spendByCampaignIds(ids);
        return page.map(campaign -> CampaignResponse.from(campaign, spendByCampaign.getOrDefault(campaign.getId(), 0L)));
    }

    @GetMapping("/{id}")
    public CampaignResponse get(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        Campaign campaign = campaignService.get(principal, id);
        return CampaignResponse.from(campaign, reportingRepository.spendForCampaign(campaign.getId()));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADVERTISER')")
    public ResponseEntity<CampaignResponse> create(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody CampaignRequest request
    ) {
        Campaign campaign = campaignService.create(principal, request);
        CampaignResponse response = CampaignResponse.from(campaign, 0L);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse update(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody CampaignRequest request
    ) {
        Campaign campaign = campaignService.update(principal, id, request);
        return CampaignResponse.from(campaign, reportingRepository.spendForCampaign(campaign.getId()));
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
        Campaign campaign = campaignService.activate(principal, id);
        return CampaignResponse.from(campaign, reportingRepository.spendForCampaign(campaign.getId()));
    }

    @PostMapping("/{id}/pause")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse pause(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        Campaign campaign = campaignService.pause(principal, id);
        return CampaignResponse.from(campaign, reportingRepository.spendForCampaign(campaign.getId()));
    }

    @PostMapping("/{id}/resume")
    @PreAuthorize("hasRole('ADVERTISER')")
    public CampaignResponse resume(@AuthenticationPrincipal AuthenticatedUser principal, @PathVariable Long id) {
        Campaign campaign = campaignService.resume(principal, id);
        return CampaignResponse.from(campaign, reportingRepository.spendForCampaign(campaign.getId()));
    }
}
