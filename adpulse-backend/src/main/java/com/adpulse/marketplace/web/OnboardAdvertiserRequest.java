package com.adpulse.marketplace.web;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * A marketplace admin adding an advertiser. The login is optional: leave both fields out and the
 * admin runs the account themselves through act-as; fill both and the advertiser can also sign in.
 * Same password rules as self-serve registration (bcrypt only reads the first 72 bytes).
 */
public record OnboardAdvertiserRequest(
        @NotBlank @Size(max = 120) String name,
        @Email String loginEmail,
        @Size(min = 8, max = 72) String loginPassword
) {
    public boolean wantsLogin() {
        return loginEmail != null && !loginEmail.isBlank();
    }
}
