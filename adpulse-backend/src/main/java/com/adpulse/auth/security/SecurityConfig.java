package com.adpulse.auth.security;

import com.adpulse.advertiser.repo.AdvertiserRepository;
import com.adpulse.auth.repo.UserRepository;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * LEARN [Q104, Q125, Q30, Q85, Q126]: all HTTP security is declared here.
 *
 * <p>{@code @Configuration} (Q30) marks a class whose {@code @Bean} methods are the recipe
 * for third-party objects we can't annotate ourselves (PasswordEncoder, SecurityFilterChain).
 * Unlike {@code @Component}, a @Configuration class is CGLIB-proxied, so calling
 * {@code corsConfigurationSource()} from another @Bean method below returns the same singleton
 * instead of creating a new one.
 *
 * <p>{@code @EnableMethodSecurity} turns on {@code @PreAuthorize("hasRole(..)")} on controllers
 * (method-level authorization, Q126); URL-level rules live in {@link #securityFilterChain}.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    /**
     * LEARN [Q34, Q8, Q17]: {@code @Value} on a field = field injection of a single property.
     * Fine for one value; for a group of related settings prefer type-safe
     * {@code @ConfigurationProperties} (see checklist T5). Field injection hides dependencies
     * and can't be {@code final}, so for beans we prefer constructor injection (as in JwtService).
     */
    @Value("${adpulse.cors.allowed-origins}")
    private String allowedOrigins;

    /**
     * LEARN [Q20]: {@code @Bean} on a method registers its return value in the container --
     * the way to put classes we don't own (BCryptPasswordEncoder) under Spring's management.
     * BCrypt is a slow, salted one-way hash: passwords are never stored or compared in plain text (Q84).
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /**
     * The frontend is a separate origin (Vite dev server), so a browser's
     * preflight needs this -- auth is a Bearer header, never a cookie, so
     * allowCredentials stays false.
     */
    // LEARN [Q84]: CORS is enforced by the browser; the server opts specific origins in.
    // Listing exact origins (never "*" together with credentials) is part of hardening.
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of(allowedOrigins.split(",")));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", JwtAuthenticationFilter.ACT_AS_HEADER));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    /**
     * LEARN [Q125, Q85]: a {@code SecurityFilterChain} is an ordered list of servlet filters
     * (CORS -> authentication -> exception translation -> authorization ...) that every request
     * passes through BEFORE reaching a controller. Spring Security is just this chain; each
     * {@code .xxx(...)} call below configures one of its filters.
     * Note that {@code JwtService} is received as a method parameter: Spring injects any bean
     * into a @Bean method, which is a fourth form of dependency injection.
     */
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http, JwtService jwtService, AdvertiserRepository advertiserRepository, UserRepository userRepository
    ) throws Exception {
        http
                // LEARN [Q84]: CSRF protects cookie/session logins. We authenticate with a
                // Bearer header the browser never attaches automatically, so CSRF is safe to
                // turn off here -- it must be turned back on if we ever add cookies (checklist T27/T29).
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                // LEARN [Q124, Q108]: STATELESS = no HttpSession; identity comes from the JWT on every request.
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // LEARN [Q126]: endpoint-level authorization. Rules are matched top to bottom,
                // first match wins, so the specific permitAll() rules must precede anyRequest().
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/v1/auth/**").permitAll()
                        // /serve and /t/** are called directly from a publisher's page, by an
                        // anonymous browser -- there's no user to authenticate here at all.
                        .requestMatchers("/serve", "/t/**").permitAll()
                        // Errors are re-dispatched to /error; if that needed auth, every 400/403/404
                        // (and the act-as filter's 403) would reach the client as a misleading 401.
                        .requestMatchers("/error").permitAll()
                        // LEARN: an SseEmitter (the live metrics feed) finishes on an ASYNC re-dispatch
                        // of the same request. The JWT filter is a OncePerRequestFilter, so it doesn't run
                        // again there, and anyRequest().authenticated() would reject a request that was
                        // already authorized -- logged as "AccessDenied ... response is already committed"
                        // every time a dashboard tab closed the stream. The original dispatch was checked.
                        .dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()
                        .anyRequest().authenticated()
                )
                // Without this, an anonymous (unauthenticated) request to a protected
                // endpoint is denied as a 403 by the default AccessDeniedHandler, since
                // Spring Security treats "no token" as an authenticated anonymous principal
                // that then fails the authorization check. Forcing a 401 entry point here
                // keeps 401 = "not authenticated" and 403 = "authenticated but not allowed".
                .exceptionHandling(exceptions -> exceptions
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                )
                // LEARN [Q86, Q113]: plug our own filter into the chain, before the built-in
                // username/password filter, so the JWT is turned into an Authentication first.
                // It is created with `new` (not a @Component) so Spring Boot does not also register
                // it a second time as a plain servlet filter outside the security chain.
                .addFilterBefore(new JwtAuthenticationFilter(jwtService, advertiserRepository, userRepository), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
