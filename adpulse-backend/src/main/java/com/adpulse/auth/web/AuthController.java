package com.adpulse.auth.web;

import com.adpulse.auth.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * LEARN [Q23, Q48, Q49, Q52, Q53, Q57]: {@code @RestController} = {@code @Controller} +
 * {@code @ResponseBody}: return values are serialized to JSON by Jackson instead of being treated as a
 * view name. {@code @RequestMapping("/api/v1/auth")} puts a common prefix on the class; the method-level
 * {@code @PostMapping} is shorthand for {@code @RequestMapping(method = POST)}.
 * {@code @RequestBody} turns the JSON body into the record; {@code @Valid} runs its Bean Validation
 * annotations (@Email, @Size...) and a failure raises MethodArgumentNotValidException, which
 * {@link com.adpulse.common.ApiExceptionHandler} converts into a 400.
 * Controllers only translate HTTP <-> service calls; no business logic and no repositories here (Q42).
 */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request.refreshToken());
    }
}
