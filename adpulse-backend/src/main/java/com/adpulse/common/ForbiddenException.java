package com.adpulse.common;

/** Mapped to 403. Used where Spring Security's AccessDeniedException would turn into a 401 for anonymous callers (public /serve). */
public class ForbiddenException extends RuntimeException {

    public ForbiddenException(String message) {
        super(message);
    }
}
