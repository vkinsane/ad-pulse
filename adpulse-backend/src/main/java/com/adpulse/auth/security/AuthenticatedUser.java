package com.adpulse.auth.security;

import com.adpulse.auth.domain.Role;

/**
 * JWT-derived principal. Set as the Authentication principal by
 * {@link JwtAuthenticationFilter} and injected into controllers via
 * {@code @AuthenticationPrincipal}.
 */
public record AuthenticatedUser(Long userId, String email, Role role, Long advertiserId) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
