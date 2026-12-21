package com.adpulse.auth.security;

import com.adpulse.auth.domain.Role;
import org.springframework.security.access.AccessDeniedException;

/**
 * JWT-derived principal. Set as the Authentication principal by
 * {@link JwtAuthenticationFilter} and injected into controllers via
 * {@code @AuthenticationPrincipal}.
 *
 * <p>publisherId is set only for MARKETPLACE_ADMIN. When a marketplace admin
 * sends {@code X-Act-As-Advertiser}, the filter fills advertiserId with that
 * advertiser (after checking it belongs to the admin's marketplace) and sets
 * actingAsAdvertiser, so advertiser-scoped code works unchanged.
 */
public record AuthenticatedUser(
        Long userId,
        String email,
        Role role,
        Long advertiserId,
        Long publisherId,
        boolean actingAsAdvertiser,
        /* The user's token_version when the token was issued; see JwtAuthenticationFilter. */
        int tokenVersion
) {

    public AuthenticatedUser(Long userId, String email, Role role, Long advertiserId, Long publisherId) {
        this(userId, email, role, advertiserId, publisherId, false, 0);
    }

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }

    public boolean isMarketplaceAdmin() {
        return role == Role.MARKETPLACE_ADMIN;
    }

    public AuthenticatedUser actingAs(Long advertiserId) {
        return new AuthenticatedUser(userId, email, role, advertiserId, publisherId, true, tokenVersion);
    }

    /**
     * The advertiser whose data this request may read; null means every
     * advertiser, which only a platform ADMIN gets. A marketplace admin who
     * hasn't picked an advertiser is refused rather than falling through to
     * "everything".
     */
    public Long advertiserScope() {
        if (isAdmin()) {
            return null;
        }
        if (advertiserId == null) {
            throw new AccessDeniedException("Select an advertiser to act as (X-Act-As-Advertiser)");
        }
        return advertiserId;
    }
}
