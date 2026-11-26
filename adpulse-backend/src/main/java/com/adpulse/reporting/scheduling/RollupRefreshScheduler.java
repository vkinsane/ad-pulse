package com.adpulse.reporting.scheduling;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * creative_daily_rollup (V3 migration) is a materialized view, not a live
 * table -- it only reflects reality as of the last refresh. CONCURRENTLY
 * means reads against the view keep working while this runs, at the cost
 * of needing the unique index the migration also creates.
 */
@Component
public class RollupRefreshScheduler {

    private final JdbcTemplate jdbcTemplate;

    public RollupRefreshScheduler(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    // LEARN [Q82]: another fixed-rate job. All @Scheduled methods share ONE scheduler thread by default, so a slow
    // REFRESH here would delay the other jobs -- see checklist T23 (spring.task.scheduling.pool.size).
    @Scheduled(fixedRateString = "${adpulse.reporting.rollup-refresh-interval-ms}")
    public void refresh() {
        jdbcTemplate.execute("REFRESH MATERIALIZED VIEW CONCURRENTLY creative_daily_rollup");
    }
}
