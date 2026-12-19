package com.adpulse.marketplace.web;

import com.adpulse.advertiser.web.AdvertiserResponse;

/**
 * Who is signed in and in what capacity. advertiser is the user's own
 * advertiser, or the one a marketplace admin is acting as; marketplace is
 * the admin's marketplace, or the marketplace an advertiser belongs to.
 */
public record SessionResponse(
        String email,
        String role,
        boolean actingAsAdvertiser,
        AdvertiserResponse advertiser,
        MarketplaceSummary marketplace
) {

    public record MarketplaceSummary(Long id, String name, String domain) {
    }
}
