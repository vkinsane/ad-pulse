package com.adpulse.marketplace.web;

import com.adpulse.advertiser.web.AdvertiserResponse;
import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.marketplace.service.MarketplaceService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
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

    @GetMapping("/api/v1/sdk/install")
    @PreAuthorize("hasAnyRole('ADVERTISER', 'MARKETPLACE_ADMIN')")
    public InstallResponse install(@AuthenticationPrincipal AuthenticatedUser principal) {
        return marketplaceService.install(principal);
    }
}
