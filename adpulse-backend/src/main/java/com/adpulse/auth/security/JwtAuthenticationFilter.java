package com.adpulse.auth.security;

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

    private final JwtService jwtService;

    public JwtAuthenticationFilter(JwtService jwtService) {
        this.jwtService = jwtService;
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
                List<GrantedAuthority> authorities = List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()));
                var authentication = new UsernamePasswordAuthenticationToken(user, null, authorities);
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (JwtException | IllegalArgumentException ex) {
                // Leave the SecurityContext unauthenticated; downstream authorization will reject with 401/403.
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }
}
