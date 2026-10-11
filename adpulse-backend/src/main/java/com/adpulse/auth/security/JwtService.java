package com.adpulse.auth.security;

import com.adpulse.auth.domain.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;

@Component
public class JwtService {

    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_ROLE = "role";
    private static final String CLAIM_ADVERTISER_ID = "advertiserId";
    private static final String CLAIM_TYPE = "type";

    public static final String TYPE_ACCESS = "access";
    public static final String TYPE_REFRESH = "refresh";

    private final SecretKey key;
    private final Duration accessTokenTtl;
    private final Duration refreshTokenTtl;

    public JwtService(
            @Value("${adpulse.jwt.secret}") String secret,
            @Value("${adpulse.jwt.access-token-ttl-minutes}") long accessTokenTtlMinutes,
            @Value("${adpulse.jwt.refresh-token-ttl-days}") long refreshTokenTtlDays
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessTokenTtl = Duration.ofMinutes(accessTokenTtlMinutes);
        this.refreshTokenTtl = Duration.ofDays(refreshTokenTtlDays);
    }

    public String generateAccessToken(AuthenticatedUser user) {
        return buildToken(user, TYPE_ACCESS, accessTokenTtl);
    }

    public String generateRefreshToken(AuthenticatedUser user) {
        return buildToken(user, TYPE_REFRESH, refreshTokenTtl);
    }

    public long accessTokenTtlSeconds() {
        return accessTokenTtl.toSeconds();
    }

    private String buildToken(AuthenticatedUser user, String type, Duration ttl) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(user.userId()))
                .claim(CLAIM_EMAIL, user.email())
                .claim(CLAIM_ROLE, user.role().name())
                .claim(CLAIM_ADVERTISER_ID, user.advertiserId() == null ? null : String.valueOf(user.advertiserId()))
                .claim(CLAIM_TYPE, type)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)))
                .signWith(key)
                .compact();
    }

    /**
     * Parses and validates the token's signature/expiry, and checks that its
     * "type" claim matches expectedType (so a refresh token can't be used to
     * authenticate a normal request, and vice versa).
     *
     * @throws JwtException if the token is invalid, expired, or the wrong type
     */
    public AuthenticatedUser parse(String token, String expectedType) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String type = claims.get(CLAIM_TYPE, String.class);
        if (!expectedType.equals(type)) {
            throw new JwtException("Expected token type '" + expectedType + "' but got '" + type + "'");
        }

        Long userId = Long.parseLong(claims.getSubject());
        String email = claims.get(CLAIM_EMAIL, String.class);
        Role role = Role.valueOf(claims.get(CLAIM_ROLE, String.class));
        String advertiserIdClaim = claims.get(CLAIM_ADVERTISER_ID, String.class);
        Long advertiserId = advertiserIdClaim == null ? null : Long.parseLong(advertiserIdClaim);

        return new AuthenticatedUser(userId, email, role, advertiserId);
    }
}
