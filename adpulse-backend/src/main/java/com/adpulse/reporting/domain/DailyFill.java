package com.adpulse.reporting.domain;

import java.time.LocalDate;

/** One day's valid /serve requests across a marketplace's slots, and how many got an ad. */
public record DailyFill(LocalDate day, long requests, long filled) {
}
