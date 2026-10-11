package com.adpulse.serving.domain;

import java.util.Set;

/**
 * One dimension of a campaign's {@code targeting} JSONB column. An empty set
 * means "unconstrained on this dimension" -- a campaign with no "cities" key
 * targets every city.
 *
 * <p>Dispatch here is plain polymorphism rather than a pattern-matching
 * {@code switch} over the sealed type: exhaustive switch patterns over
 * sealed interfaces are a Java 21 feature (JEP 441), and this project is
 * pinned to Java 17. Sealed interfaces + records are still worth it on 17 --
 * {@link #matches} is exhaustively implemented by construction, and nothing
 * outside this file can add a fourth rule type.
 */
public sealed interface TargetingRule {

    boolean matches(ServeContext context);

    record CityRule(Set<String> cities) implements TargetingRule {
        @Override
        public boolean matches(ServeContext context) {
            return cities.isEmpty() || cities.contains(context.city());
        }
    }

    record DeviceRule(Set<String> devices) implements TargetingRule {
        @Override
        public boolean matches(ServeContext context) {
            return devices.isEmpty() || devices.contains(context.device());
        }
    }

    record HourRule(Set<Integer> hours) implements TargetingRule {
        @Override
        public boolean matches(ServeContext context) {
            return hours.isEmpty() || hours.contains(context.hour());
        }
    }
}
