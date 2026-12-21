package com.adpulse.marketplace.web;

/** The password is never echoed back: the admin typed it and shares it themselves. */
public record AdvertiserLoginResponse(Long advertiserId, String email) {
}
