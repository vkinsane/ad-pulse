package com.adpulse.auth.service;

import com.adpulse.advertiser.domain.Advertiser;
import com.adpulse.advertiser.domain.AdvertiserStatus;
import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.auth.domain.Role;
import com.adpulse.auth.domain.User;
import com.adpulse.auth.repo.UserRepository;
import com.adpulse.auth.security.AuthenticatedUser;
import com.adpulse.auth.security.JwtService;
import com.adpulse.auth.web.AuthResponse;
import com.adpulse.auth.web.LoginRequest;
import com.adpulse.auth.web.RegisterRequest;
import com.adpulse.common.ConflictException;
import io.jsonwebtoken.JwtException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * LEARN [Q101, Q102, Q103, Q16, Q17, Q21]: authentication = proving who you are (login: email +
 * password checked against the BCrypt hash); authorization = what you may do (roles, checked later
 * by Spring Security). This class does the former.
 *
 * <p>{@code @Service} is a {@code @Component} that documents "business logic lives here". It takes its
 * four dependencies through the constructor (constructor injection, Q16): fields can be {@code final},
 * the bean can't exist half-built, tests can pass mocks without Spring, and circular dependencies
 * fail at startup instead of at runtime (Q28).
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AdvertiserRepository advertiserRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            AdvertiserRepository advertiserRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.advertiserRepository = advertiserRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    /**
     * LEARN [Q58, Q62]: two inserts (advertiser + user) must succeed or fail together. Spring wraps this
     * method in a proxy that opens a DB transaction, commits on normal return and rolls back on an
     * unchecked exception (RuntimeException/Error) -- e.g. if saving the user fails, the advertiser row
     * vanishes too. {@code login} below needs no @Transactional: it only reads.
     */
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.email())) {
            throw new ConflictException("An account with this email already exists");
        }

        Advertiser advertiser = advertiserRepository.save(
                new Advertiser(request.advertiserName(), AdvertiserStatus.ACTIVE)
        );

        User user = userRepository.save(new User(
                request.email(),
                passwordEncoder.encode(request.password()),
                Role.ADVERTISER,
                advertiser.getId()
        ));

        return issueTokens(user);
    }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        return issueTokens(user);
    }

    public AuthResponse refresh(String refreshToken) {
        AuthenticatedUser parsed;
        try {
            parsed = jwtService.parse(refreshToken, JwtService.TYPE_REFRESH);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new BadCredentialsException("Invalid or expired refresh token");
        }

        // Re-load from the DB in case the user/advertiser was deleted or suspended since the token was issued.
        User user = userRepository.findById(parsed.userId())
                .orElseThrow(() -> new BadCredentialsException("Invalid or expired refresh token"));
        // Credentials changed since this token was issued (e.g. an admin reset the password).
        if (parsed.tokenVersion() != user.getTokenVersion()) {
            throw new BadCredentialsException("Invalid or expired refresh token");
        }

        String newAccessToken = jwtService.generateAccessToken(toAuthenticatedUser(user));
        return new AuthResponse(newAccessToken, refreshToken, "Bearer", jwtService.accessTokenTtlSeconds());
    }

    private AuthResponse issueTokens(User user) {
        AuthenticatedUser authenticatedUser = toAuthenticatedUser(user);
        String accessToken = jwtService.generateAccessToken(authenticatedUser);
        String refreshToken = jwtService.generateRefreshToken(authenticatedUser);
        return new AuthResponse(accessToken, refreshToken, "Bearer", jwtService.accessTokenTtlSeconds());
    }

    private AuthenticatedUser toAuthenticatedUser(User user) {
        return new AuthenticatedUser(user.getId(), user.getEmail(), user.getRole(), user.getAdvertiserId(),
                user.getPublisherId(), false, user.getTokenVersion());
    }
}
