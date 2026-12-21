package com.adpulse.marketplace.web;

import com.adpulse.advertiser.web.AdvertiserResponse;
import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.marketplace.service.MarketplaceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.adpulse.advertiser.web.AdvertiserStatusUpdateRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class MarketplaceController {

    private final MarketplaceService marketplaceService;

    public MarketplaceController(MarketplaceService marketplaceService) {
        this.marketplaceService = marketplaceService;
    }

    @GetMapping("/api/v1/session")
    public SessionResponse session(@AuthenticationPrincipal AuthenticatedUser principal) {
        return marketplaceService.session(principal);
    }

    /** The advertiser switcher's options. */
    @GetMapping("/api/v1/marketplace/advertisers")
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public List<AdvertiserResponse> advertisers(@AuthenticationPrincipal AuthenticatedUser principal) {
        return marketplaceService.advertisers(principal).stream().map(AdvertiserResponse::from).toList();
    }

    /** Onboards an advertiser into the admin's marketplace (optionally with their own login). */
    @PostMapping("/api/v1/marketplace/advertisers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public AdvertiserResponse onboard(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @Valid @RequestBody OnboardAdvertiserRequest request
    ) {
        return AdvertiserResponse.from(marketplaceService.onboard(principal, request));
    }

    @PatchMapping("/api/v1/marketplace/advertisers/{id}/status")
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public AdvertiserResponse setStatus(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody AdvertiserStatusUpdateRequest request
    ) {
        return AdvertiserResponse.from(marketplaceService.setStatus(principal, id, request.status()));
    }

    /** PUT: idempotent, the same call creates the login or resets it. */
    @PutMapping("/api/v1/marketplace/advertisers/{id}/login")
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public AdvertiserLoginResponse setLogin(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody AdvertiserLoginRequest request
    ) {
        return marketplaceService.setLogin(principal, id, request);
    }

    @PutMapping("/api/v1/marketplace/slots/{id}/floor")
    @PreAuthorize("hasRole('MARKETPLACE_ADMIN')")
    public InstallResponse.Slot setFloor(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable Long id,
            @Valid @RequestBody SlotFloorRequest request
    ) {
        return marketplaceService.setFloor(principal, id, request.floorCpcMicros());
    }

    @GetMapping("/api/v1/sdk/install")
    @PreAuthorize("hasAnyRole('ADVERTISER', 'MARKETPLACE_ADMIN')")
    public InstallResponse install(@AuthenticationPrincipal AuthenticatedUser principal) {
        return marketplaceService.install(principal);
    }
}
