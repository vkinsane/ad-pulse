package com.adpulse.common;

import java.security.SecureRandom;
import java.util.HexFormat;

/** Random, prefixed keys ("pk_…" publishable, "ak_…" advertiser), same shape the V4 migration backfills. */
public final class ApiKeys {

    private static final SecureRandom RANDOM = new SecureRandom();

    private ApiKeys() {
    }

    public static String newKey(String prefix) {
        byte[] bytes = new byte[16];
        RANDOM.nextBytes(bytes);
        return prefix + "_" + HexFormat.of().formatHex(bytes);
    }
}
