package com.adpulse.auth.security;

import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.auth.repo.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * LEARN [Q86, Q85, Q108, Q113, Q110]: a servlet {@code Filter} runs before Spring MVC even picks
 * a controller (a {@code HandlerInterceptor} runs after, and knows which handler method will run).
 * That is why authentication belongs in a filter.
 *
 * <p>{@code OncePerRequestFilter} is the template-method base class: it guarantees one execution per
 * request and we only fill in {@code doFilterInternal}. Flow for every request:
 * read the {@code Authorization: Bearer <jwt>} header -> verify signature + expiry + type
 * ({@link JwtService#parse}) -> put an {@code Authentication} into the {@code SecurityContextHolder}
 * (a ThreadLocal) -> continue the chain. A bad/missing token does NOT fail here; the context just
 * stays empty and the authorization step later answers 401 (Q127).
 * The "ROLE_" prefix is what {@code hasRole('ADMIN')} looks for (Q114).
 */
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";
    /** Marketplace admins send this to work as one of their marketplace's advertisers. */
    public static final String ACT_AS_HEADER = "X-Act-As-Advertiser";

    private final JwtService jwtService;
    private final AdvertiserRepository advertiserRepository;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, AdvertiserRepository advertiserRepository, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.advertiserRepository = advertiserRepository;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        String header = request.getHeader("Authorization");

        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length());
            try {
                AuthenticatedUser user = jwtService.parse(token, JwtService.TYPE_ACCESS);
                // LEARN: checking only at refresh would leave a reset user signed in for up to the
                // access token's 15 minutes. One primary-key read per authenticated call closes that gap;
                // the hot public paths (/serve, /t/**) send no token and never pay for it.
                Integer currentVersion = userRepository.findTokenVersionById(user.userId()).orElse(null);
                if (currentVersion == null || currentVersion != user.tokenVersion()) {
                    throw new JwtException("Token predates a credential change");
                }
                List<GrantedAuthority> authorities = new ArrayList<>(List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name())));
                String actAs = request.getHeader(ACT_AS_HEADER);
                // Only marketplace admins can act as someone; anyone else's header is ignored, not trusted.
                if (user.isMarketplaceAdmin() && actAs != null && !actAs.isBlank()) {
                    Long advertiserId = parseId(actAs);
                    if (advertiserId == null || !advertiserRepository.existsByIdAndMarketplaceId(advertiserId, user.publisherId())) {
                        SecurityContextHolder.clearContext();
                        // Written directly: sendError would re-dispatch to /error and lose the 403.
                        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                        response.setContentType("application/problem+json");
                        response.getWriter().write("{\"status\":403,\"title\":\"Forbidden\",\"detail\":\"Advertiser is not in your marketplace\"}");
                        return;
                    }
                    user = user.actingAs(advertiserId);
                    authorities.add(new SimpleGrantedAuthority("ROLE_ADVERTISER"));
                }
                var authentication = new UsernamePasswordAuthenticationToken(user, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (JwtException | IllegalArgumentException ex) {
                // Leave the SecurityContext unauthenticated; downstream authorization will reject with 401/403.
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }

    private static Long parseId(String value) {
        try {
            return Long.parseLong(value.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
