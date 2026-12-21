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

/**
 * LEARN [Q105, Q106, Q107, Q108, Q110, Q111, Q112]: JWT = JSON Web Token. Three Base64URL parts joined
 * by dots: {@code header.payload.signature} -- header (algorithm), payload (claims: sub, exp, our
 * role/email/advertiserId) and an HMAC signature over both using the server-only secret. The payload
 * is only encoded, NOT encrypted, so never put secrets in it.
 *
 * <p>Stateless login: the server stores nothing; any instance holding the key can validate a token
 * (signature + {@code exp}). A short-lived ACCESS token (15 min) is sent on every API call; a long-lived
 * REFRESH token (7 days) is only used at /auth/refresh to get a new access token without re-entering the
 * password. When the access token expires the API answers 401 and the client refreshes. The "type" claim
 * stops a refresh token being used as an access token.
 *
 * <p>{@code @Component} (Q21) = generic "make this a bean" stereotype; it is neither a service nor a repository.
 * It is a singleton, and its constructor receives config through {@code @Value} (Q34).
 */
@Component
public class JwtService {

    private static final String CLAIM_EMAIL = "email";
    private static final String CLAIM_ROLE = "role";
    private static final String CLAIM_ADVERTISER_ID = "advertiserId";
    private static final String CLAIM_PUBLISHER_ID = "publisherId";
    private static final String CLAIM_TYPE = "type";
    private static final String CLAIM_TOKEN_VERSION = "tv";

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
                .claim(CLAIM_PUBLISHER_ID, user.publisherId() == null ? null : String.valueOf(user.publisherId()))
                .claim(CLAIM_TYPE, type)
                .claim(CLAIM_TOKEN_VERSION, user.tokenVersion())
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
    // LEARN [Q110]: validating = verifyWith(key) checks the signature (tamper-proof) and rejects expired
    // tokens; a JwtException is thrown on failure. We then also check our own "type" claim.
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
        String publisherIdClaim = claims.get(CLAIM_PUBLISHER_ID, String.class);
        Long publisherId = publisherIdClaim == null ? null : Long.parseLong(publisherIdClaim);

        // Tokens minted before V5 have no "tv" claim; they count as version 0, the column's default.
        Integer tokenVersion = claims.get(CLAIM_TOKEN_VERSION, Integer.class);

        return new AuthenticatedUser(userId, email, role, advertiserId, publisherId, false, tokenVersion == null ? 0 : tokenVersion);
    }
}
