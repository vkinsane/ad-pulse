package com.adpulse.auth.domain;

public enum Role {
    ADMIN,
    ADVERTISER,
    /** Runs one marketplace (publisher): manages its advertisers and can act as any of them. */
    MARKETPLACE_ADMIN
}
