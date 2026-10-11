package com.adpulse.serving.domain;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/** Turns a campaign's raw {@code targeting} JSONB map into rules, and evaluates them. */
public final class TargetingEvaluator {

    private TargetingEvaluator() {
    }

    public static List<TargetingRule> parse(Map<String, Object> targeting) {
        return List.of(
                new TargetingRule.CityRule(stringSet(targeting, "cities")),
                new TargetingRule.DeviceRule(stringSet(targeting, "devices")),
                new TargetingRule.HourRule(intSet(targeting, "hours"))
        );
    }

    public static boolean matchesAll(Map<String, Object> targeting, ServeContext context) {
        return parse(targeting).stream().allMatch(rule -> rule.matches(context));
    }

    @SuppressWarnings("unchecked")
    private static Set<String> stringSet(Map<String, Object> targeting, String key) {
        Object value = targeting.get(key);
        if (!(value instanceof List<?> list)) {
            return Set.of();
        }
        return list.stream().map(String::valueOf).collect(Collectors.toSet());
    }

    private static Set<Integer> intSet(Map<String, Object> targeting, String key) {
        Object value = targeting.get(key);
        if (!(value instanceof List<?> list)) {
            return Set.of();
        }
        return list.stream()
                .filter(item -> item instanceof Number)
                .map(item -> ((Number) item).intValue())
                .collect(Collectors.toSet());
    }
}
