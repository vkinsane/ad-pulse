package com.adpulse.serving.domain;

/** Everything about the incoming ad request that targeting rules can match against. */
public record ServeContext(String city, String device, int hour) {
}
