package com.adpulse.marketplace.web;

import java.util.List;

/** Everything the "SDK & keys" page needs to print copy-paste install snippets. */
public record InstallResponse(Marketplace marketplace, List<Slot> slots, List<AdvertiserKey> advertisers) {

    public record Marketplace(Long id, String name, String domain, String publishableKey) {
    }

    public record Slot(Long id, String name, int width, int height, long floorCpcMicros) {
    }

    /** {@code loginEmail} null = nobody signs in as this advertiser; the admin runs it via act-as. */
    public record AdvertiserKey(Long id, String name, String status, String sdkKey, String loginEmail) {
    }
}
