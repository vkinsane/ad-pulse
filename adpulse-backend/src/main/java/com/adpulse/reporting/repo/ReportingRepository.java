package com.adpulse.reporting.repo;

import com.adpulse.reporting.domain.CreativeMetric;
import com.adpulse.reporting.domain.DailyMetric;
import com.adpulse.reporting.domain.LiveMetric;
import com.adpulse.reporting.domain.OverviewMetric;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.List;

/** All reads come from creative_daily_rollup (see V3 migration), not the raw partitioned tables. */
@Repository
public class ReportingRepository {

    private final JdbcTemplate jdbcTemplate;

    public ReportingRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /** SUM(...) OVER (ORDER BY day) gives the running total without a second round-trip. */
    public List<DailyMetric> dailySeries(Long campaignId, LocalDate from, LocalDate to) {
        String sql = """
                WITH daily AS (
                    SELECT day, SUM(impressions) AS impressions, SUM(clicks) AS clicks, SUM(spend_micros) AS spend_micros
                    FROM creative_daily_rollup
                    WHERE campaign_id = ? AND day BETWEEN ? AND ?
                    GROUP BY day
                )
                SELECT
                    day, impressions, clicks, spend_micros,
                    SUM(spend_micros) OVER (ORDER BY day) AS cumulative_spend_micros,
                    CASE WHEN impressions = 0 THEN 0
                         ELSE round(clicks::numeric / impressions * 100, 2) END AS ctr_percent
                FROM daily
                ORDER BY day
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> new DailyMetric(
                rs.getDate("day").toLocalDate(),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getLong("cumulative_spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ), campaignId, Date.valueOf(from), Date.valueOf(to));
    }

    public List<CreativeMetric> byCreative(Long campaignId) {
        String sql = """
                SELECT
                    cr.creative_id, cre.headline,
                    SUM(cr.impressions) AS impressions, SUM(cr.clicks) AS clicks, SUM(cr.spend_micros) AS spend_micros,
                    CASE WHEN SUM(cr.impressions) = 0 THEN 0
                         ELSE round(SUM(cr.clicks)::numeric / SUM(cr.impressions) * 100, 2) END AS ctr_percent
                FROM creative_daily_rollup cr
                JOIN creatives cre ON cre.id = cr.creative_id
                WHERE cr.campaign_id = ?
                GROUP BY cr.creative_id, cre.headline
                ORDER BY spend_micros DESC
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> new CreativeMetric(
                rs.getLong("creative_id"),
                rs.getString("headline"),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ), campaignId);
    }

    /** advertiserId null means platform-wide (ADMIN); otherwise scoped to that advertiser's campaigns. */
    public OverviewMetric overview(Long advertiserId) {
        String sql = """
                SELECT
                    COUNT(DISTINCT cr.campaign_id) AS campaigns_with_activity,
                    COALESCE(SUM(cr.impressions), 0) AS impressions,
                    COALESCE(SUM(cr.clicks), 0) AS clicks,
                    COALESCE(SUM(cr.spend_micros), 0) AS spend_micros,
                    CASE WHEN COALESCE(SUM(cr.impressions), 0) = 0 THEN 0
                         ELSE round(COALESCE(SUM(cr.clicks), 0)::numeric / SUM(cr.impressions) * 100, 2) END AS ctr_percent
                FROM creative_daily_rollup cr
                JOIN campaigns camp ON camp.id = cr.campaign_id
                """ + (advertiserId != null ? "WHERE camp.advertiser_id = ?" : "");

        Object[] args = advertiserId != null ? new Object[]{advertiserId} : new Object[0];

        return jdbcTemplate.queryForObject(sql, (rs, rowNum) -> new OverviewMetric(
                rs.getLong("campaigns_with_activity"),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ), args);
    }

    /**
     * Same shape as {@link #overview}, but against the live ledger instead
     * of the rollup -- for the SSE feed, where staleness has to be bounded
     * by the pacer's flush interval, not the 10s rollup refresh.
     *
     * The FILTER is required, not optional: PacingRepository.ensureRowExists()
     * inserts a zero-valued campaign_spend_daily row the moment a campaign's
     * pacer state is warmed up, including on a denied first click -- so a
     * bare COUNT(DISTINCT ...) would count campaigns with no real activity.
     * creative_daily_rollup rows only ever exist when a real impression
     * happened, which is why overview() doesn't need this guard.
     */
    public LiveMetric liveMetrics(Long advertiserId) {
        String sql = """
                SELECT
                    COUNT(DISTINCT csd.campaign_id) FILTER (
                        WHERE csd.impressions > 0 OR csd.clicks > 0 OR csd.spend_micros > 0
                    ) AS campaigns_with_activity,
                    COALESCE(SUM(csd.impressions), 0) AS impressions,
                    COALESCE(SUM(csd.clicks), 0) AS clicks,
                    COALESCE(SUM(csd.spend_micros), 0) AS spend_micros,
                    CASE WHEN COALESCE(SUM(csd.impressions), 0) = 0 THEN 0
                         ELSE round(COALESCE(SUM(csd.clicks), 0)::numeric / SUM(csd.impressions) * 100, 2) END AS ctr_percent
                FROM campaign_spend_daily csd
                JOIN campaigns camp ON camp.id = csd.campaign_id
                """ + (advertiserId != null ? "WHERE camp.advertiser_id = ?" : "");

        Object[] args = advertiserId != null ? new Object[]{advertiserId} : new Object[0];

        return jdbcTemplate.queryForObject(sql, (rs, rowNum) -> new LiveMetric(
                rs.getLong("campaigns_with_activity"),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ), args);
    }
}
