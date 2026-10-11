package com.adpulse.loadgen;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * This CLI deliberately has no JSON library on its classpath -- it only
 * ever needs to pull 2-3 flat fields (accessToken, id, clickUrl) out of
 * responses from AdPulse's own REST API, and a couple of regexes do that
 * without pulling in Jackson for a throwaway load-test harness.
 */
final class JsonFields {

    private JsonFields() {
    }

    static String stringField(String json, String field) {
        Matcher m = Pattern.compile("\"" + Pattern.quote(field) + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"").matcher(json);
        if (!m.find()) {
            throw new IllegalStateException("Field \"" + field + "\" not found in response: " + json);
        }
        return m.group(1).replace("\\/", "/");
    }

    static long numberField(String json, String field) {
        Matcher m = Pattern.compile("\"" + Pattern.quote(field) + "\"\\s*:\\s*(-?\\d+)").matcher(json);
        if (!m.find()) {
            throw new IllegalStateException("Field \"" + field + "\" not found in response: " + json);
        }
        return Long.parseLong(m.group(1));
    }
}
