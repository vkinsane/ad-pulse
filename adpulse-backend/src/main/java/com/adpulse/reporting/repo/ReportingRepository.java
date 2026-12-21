package com.adpulse.reporting.repo;

import com.adpulse.reporting.domain.CreativeMetric;
import com.adpulse.reporting.domain.DailyMetric;
import com.adpulse.reporting.domain.LiveMetric;
import com.adpulse.reporting.domain.OverviewMetric;
import com.adpulse.reporting.domain.AdvertiserDelivery;
import com.adpulse.reporting.domain.DailyFill;
import com.adpulse.reporting.domain.PlacementMetric;
import com.adpulse.reporting.domain.SlotFill;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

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

    /**
     * Account-wide daily series for the dashboard charts. generate_series
     * keeps zero-activity days in the result so the charts don't skip them.
     * advertiserId null means platform-wide (ADMIN).
     */
    public List<DailyMetric> overviewDailySeries(Long advertiserId, LocalDate from, LocalDate to) {
        String sql = """
                WITH days AS (
                    SELECT d::date AS day FROM generate_series(?::date, ?::date, interval '1 day') d
                ), daily AS (
                    SELECT cr.day, SUM(cr.impressions) AS impressions, SUM(cr.clicks) AS clicks, SUM(cr.spend_micros) AS spend_micros
                    FROM creative_daily_rollup cr
                    JOIN campaigns camp ON camp.id = cr.campaign_id
                    WHERE cr.day BETWEEN ? AND ?
                    """ + (advertiserId != null ? "AND camp.advertiser_id = ?" : "") + """

                    GROUP BY cr.day
                ), filled AS (
                    SELECT days.day,
                           COALESCE(daily.impressions, 0) AS impressions,
                           COALESCE(daily.clicks, 0) AS clicks,
                           COALESCE(daily.spend_micros, 0) AS spend_micros
                    FROM days LEFT JOIN daily ON daily.day = days.day
                )
                SELECT
                    day, impressions, clicks, spend_micros,
                    SUM(spend_micros) OVER (ORDER BY day) AS cumulative_spend_micros,
                    CASE WHEN impressions = 0 THEN 0
                         ELSE round(clicks::numeric / impressions * 100, 2) END AS ctr_percent
                FROM filled
                ORDER BY day
                """;

        Object[] args = advertiserId != null
                ? new Object[]{Date.valueOf(from), Date.valueOf(to), Date.valueOf(from), Date.valueOf(to), advertiserId}
                : new Object[]{Date.valueOf(from), Date.valueOf(to), Date.valueOf(from), Date.valueOf(to)};

        return jdbcTemplate.query(sql, (rs, rowNum) -> new DailyMetric(
                rs.getDate("day").toLocalDate(),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getLong("cumulative_spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ), args);
    }

    /**
     * Lifetime spend for one campaign, straight from the pacing ledger (not
     * the rollup -- this is "spend to date," unbounded by any reporting
     * date range, so the live ledger is the only correct source).
     */
    public long spendForCampaign(Long campaignId) {
        Long total = jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(spend_micros), 0) FROM campaign_spend_daily WHERE campaign_id = ?",
                Long.class, campaignId
        );
        return total != null ? total : 0L;
    }

    /** Same as {@link #spendForCampaign}, batched for a page of campaigns to avoid N+1 queries. */
    public Map<Long, Long> spendByCampaignIds(List<Long> campaignIds) {
        if (campaignIds.isEmpty()) {
            return Map.of();
        }
        String placeholders = campaignIds.stream().map(id -> "?").collect(Collectors.joining(","));
        String sql = "SELECT campaign_id, SUM(spend_micros) AS spend_micros FROM campaign_spend_daily "
                + "WHERE campaign_id IN (" + placeholders + ") GROUP BY campaign_id";

        Map<Long, Long> result = new HashMap<>();
        jdbcTemplate.query(sql, rs -> {
            result.put(rs.getLong("campaign_id"), rs.getLong("spend_micros"));
        }, campaignIds.toArray());
        return result;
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

    /**
     * Impressions, clicks and spend per ad slot. Read from the raw tables, not the rollup: the
     * rollup is per creative and day, with no slot. Impressions and clicks are aggregated separately
     * and FULL OUTER JOINed, so a slot with clicks but no impressions in range still shows up.
     * Each filter is optional (null = no filter): advertiserId, campaignId, and publisherId, which
     * keeps only that site's slots (a marketplace's view across all its advertisers).
     */
    public List<PlacementMetric> byPlacement(Long advertiserId, Long campaignId, Long publisherId, LocalDate from, LocalDate to) {
        String scope = """
                AND (?::bigint IS NULL OR camp.advertiser_id = ?)
                AND (?::bigint IS NULL OR camp.id = ?)
                AND (?::bigint IS NULL OR slot.publisher_id = ?)
                """;
        String sql = """
                WITH imp AS (
                    SELECT i.slot_id, COUNT(*) AS impressions
                    FROM impressions i
                    JOIN campaigns camp ON camp.id = i.campaign_id
                    JOIN ad_slots slot ON slot.id = i.slot_id
                    WHERE i.served_at >= ?::date AND i.served_at < ?::date + 1
                    """ + scope + """
                    GROUP BY i.slot_id
                ), clk AS (
                    SELECT k.slot_id, COUNT(*) AS clicks, SUM(k.cost_micros) AS spend_micros
                    FROM clicks k
                    JOIN campaigns camp ON camp.id = k.campaign_id
                    LEFT JOIN ad_slots slot ON slot.id = k.slot_id
                    WHERE k.clicked_at >= ?::date AND k.clicked_at < ?::date + 1
                    """ + scope + """
                    GROUP BY k.slot_id
                ), joined AS (
                    SELECT COALESCE(imp.slot_id, clk.slot_id) AS slot_id,
                           COALESCE(imp.impressions, 0) AS impressions,
                           COALESCE(clk.clicks, 0) AS clicks,
                           COALESCE(clk.spend_micros, 0) AS spend_micros
                    FROM imp FULL OUTER JOIN clk ON clk.slot_id = imp.slot_id
                )
                SELECT j.slot_id, s.name AS slot_name, s.width, s.height, p.name AS site_name,
                       j.impressions, j.clicks, j.spend_micros,
                       CASE WHEN j.impressions = 0 THEN 0
                            ELSE round(j.clicks::numeric / j.impressions * 100, 2) END AS ctr_percent
                FROM joined j
                LEFT JOIN ad_slots s ON s.id = j.slot_id
                LEFT JOIN publishers p ON p.id = s.publisher_id
                ORDER BY j.slot_id IS NULL, j.impressions DESC
                """;
        Date fromDate = Date.valueOf(from);
        Date toDate = Date.valueOf(to);
        return jdbcTemplate.query(sql, (rs, rowNum) -> new PlacementMetric(
                rs.getObject("slot_id", Long.class),
                rs.getString("slot_name"),
                rs.getObject("width", Integer.class),
                rs.getObject("height", Integer.class),
                rs.getString("site_name"),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros"),
                rs.getBigDecimal("ctr_percent")
        ),
                fromDate, toDate, advertiserId, advertiserId, campaignId, campaignId, publisherId, publisherId,
                fromDate, toDate, advertiserId, advertiserId, campaignId, campaignId, publisherId, publisherId);
    }

    /**
     * One row per day in range across all the publisher's slots. generate_series fills in days with
     * no rows, so a day the ad server was down shows as 0 requests rather than vanishing from the chart.
     */
    public List<DailyFill> fillDaily(Long publisherId, LocalDate from, LocalDate to) {
        String sql = """
                SELECT d::date AS day,
                       COALESCE(SUM(r.requests), 0) AS requests, COALESCE(SUM(r.filled), 0) AS filled
                FROM generate_series(?::date, ?::date, interval '1 day') d
                LEFT JOIN slot_requests_daily r ON r.day = d::date
                     AND r.slot_id IN (SELECT id FROM ad_slots WHERE publisher_id = ?)
                GROUP BY d
                ORDER BY d
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new DailyFill(
                rs.getDate("day").toLocalDate(), rs.getLong("requests"), rs.getLong("filled")
        ), Date.valueOf(from), Date.valueOf(to), publisherId);
    }

    /** Every slot of the publisher, with its request and fill counts in range (zeros if never asked). */
    public List<SlotFill> fillBySlot(Long publisherId, LocalDate from, LocalDate to) {
        String sql = """
                SELECT s.id, s.name, s.width, s.height,
                       COALESCE(SUM(r.requests), 0) AS requests, COALESCE(SUM(r.filled), 0) AS filled
                FROM ad_slots s
                LEFT JOIN slot_requests_daily r ON r.slot_id = s.id AND r.day BETWEEN ? AND ?
                WHERE s.publisher_id = ?
                GROUP BY s.id, s.name, s.width, s.height
                ORDER BY s.id
                """;
        return jdbcTemplate.query(sql, (rs, rowNum) -> new SlotFill(
                rs.getLong("id"), rs.getString("name"), rs.getInt("width"), rs.getInt("height"),
                rs.getLong("requests"), rs.getLong("filled")
        ), Date.valueOf(from), Date.valueOf(to), publisherId);
    }

    /**
     * Each advertiser's delivery on one publisher's slots: a marketplace's revenue by advertiser.
     * Includes self-serve advertisers that won its slots, since that's revenue too. Clicks with no
     * slot (pre-V6) can't be placed on a site, so they're left out here.
     */
    public List<AdvertiserDelivery> byAdvertiserOnPublisher(Long publisherId, LocalDate from, LocalDate to) {
        String sql = """
                WITH imp AS (
                    SELECT camp.advertiser_id, COUNT(*) AS impressions
                    FROM impressions i
                    JOIN ad_slots slot ON slot.id = i.slot_id AND slot.publisher_id = ?
                    JOIN campaigns camp ON camp.id = i.campaign_id
                    WHERE i.served_at >= ?::date AND i.served_at < ?::date + 1
                    GROUP BY camp.advertiser_id
                ), clk AS (
                    SELECT camp.advertiser_id, COUNT(*) AS clicks, SUM(k.cost_micros) AS spend_micros
                    FROM clicks k
                    JOIN ad_slots slot ON slot.id = k.slot_id AND slot.publisher_id = ?
                    JOIN campaigns camp ON camp.id = k.campaign_id
                    WHERE k.clicked_at >= ?::date AND k.clicked_at < ?::date + 1
                    GROUP BY camp.advertiser_id
                )
                SELECT adv.id, adv.name, adv.marketplace_id,
                       COALESCE(imp.impressions, 0) AS impressions,
                       COALESCE(clk.clicks, 0) AS clicks,
                       COALESCE(clk.spend_micros, 0) AS spend_micros
                FROM imp FULL OUTER JOIN clk ON clk.advertiser_id = imp.advertiser_id
                JOIN advertisers adv ON adv.id = COALESCE(imp.advertiser_id, clk.advertiser_id)
                ORDER BY spend_micros DESC, impressions DESC
                """;
        Date fromDate = Date.valueOf(from);
        Date toDate = Date.valueOf(to);
        return jdbcTemplate.query(sql, (rs, rowNum) -> new AdvertiserDelivery(
                rs.getLong("id"),
                rs.getString("name"),
                // Self-serve advertisers have no marketplace: the admin can't act as them.
                publisherId.equals(rs.getObject("marketplace_id", Long.class)),
                rs.getLong("impressions"),
                rs.getLong("clicks"),
                rs.getLong("spend_micros")
        ), publisherId, fromDate, toDate, publisherId, fromDate, toDate);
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
