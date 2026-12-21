package com.adpulse.marketplace.web;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Gives an advertiser a login, or resets the one they have. Same rules as registration. */
public record AdvertiserLoginRequest(
        @NotBlank @Email String email,
        @NotBlank @Size(min = 8, max = 72) String password
) {
}
