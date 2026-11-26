package com.adpulse.advertiser.web;

import com.adpulse.advertiser.service.AdvertiserService;
import com.adpulse.auth.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/advertisers")
public class AdvertiserController {

    private final AdvertiserService advertiserService;

    public AdvertiserController(AdvertiserService advertiserService) {
        this.advertiserService = advertiserService;
    }

    // LEARN [Q80]: pagination + sorting for free: Spring MVC builds the Pageable from ?page=&size=&sort=, the repository's
    // findAll(pageable) adds LIMIT/OFFSET/ORDER BY plus a COUNT query, and Page.map(...) converts each entity to a DTO.
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public Page<AdvertiserResponse> list(Pageable pageable) {
        return advertiserService.list(pageable).map(AdvertiserResponse::from);
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('ADVERTISER')")
    public AdvertiserResponse me(@AuthenticationPrincipal AuthenticatedUser principal) {
        return AdvertiserResponse.from(advertiserService.get(principal.advertiserId()));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public AdvertiserResponse updateStatus(@PathVariable Long id, @Valid @RequestBody AdvertiserStatusUpdateRequest request) {
        return AdvertiserResponse.from(advertiserService.updateStatus(id, request.status()));
    }
}
