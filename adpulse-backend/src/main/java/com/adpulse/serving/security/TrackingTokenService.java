package com.adpulse.serving.security;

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
import java.util.UUID;

/**
 * Mints and parses the short-lived signed token embedded in a /serve
 * response's impressionUrl/clickUrl. A separate key from the auth JWTs --
 * this token proves "this specific ad was actually served," not "this is
 * an authenticated user," so it deliberately doesn't carry a user identity
 * at all; anyone with the token can fire the beacon it was issued for, same
 * as a real ad tracking pixel.
 */
@Component
public class TrackingTokenService {

    private static final String CLAIM_CAMPAIGN_ID = "campaignId";
    private static final String CLAIM_CREATIVE_ID = "creativeId";
    private static final String CLAIM_SLOT_ID = "slotId";
    private static final String CLAIM_TYPE = "type";

    private final SecretKey key;
    private final Duration ttl;

    public TrackingTokenService(
            @Value("${adpulse.tracking.secret}") String secret,
            @Value("${adpulse.tracking.token-ttl-minutes}") long ttlMinutes
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.ttl = Duration.ofMinutes(ttlMinutes);
    }

    public String mint(UUID requestId, Long campaignId, Long creativeId, Long slotId, TrackingTokenType type) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(requestId.toString())
                .claim(CLAIM_CAMPAIGN_ID, String.valueOf(campaignId))
                .claim(CLAIM_CREATIVE_ID, String.valueOf(creativeId))
                .claim(CLAIM_SLOT_ID, String.valueOf(slotId))
                .claim(CLAIM_TYPE, type.name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)))
                .signWith(key)
                .compact();
    }

    /** @throws JwtException if the token is invalid, expired, or the wrong type */
    public TrackingToken parse(String token, TrackingTokenType expectedType) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        TrackingTokenType type = TrackingTokenType.valueOf(claims.get(CLAIM_TYPE, String.class));
        if (type != expectedType) {
            throw new JwtException("Expected token type " + expectedType + " but got " + type);
        }

        return new TrackingToken(
                UUID.fromString(claims.getSubject()),
                Long.parseLong(claims.get(CLAIM_CAMPAIGN_ID, String.class)),
                Long.parseLong(claims.get(CLAIM_CREATIVE_ID, String.class)),
                Long.parseLong(claims.get(CLAIM_SLOT_ID, String.class)),
                type
        );
    }
}
