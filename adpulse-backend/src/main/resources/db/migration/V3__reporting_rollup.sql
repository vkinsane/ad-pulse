-- campaign_spend_daily (from V2) is the real-time budget ledger pacing
-- locks on every click -- it has no creative_id, because the pacer never
-- needs a creative-level breakdown. Reporting does (CTR per creative), so
-- it gets its own rollup, built from the raw partitioned impressions/clicks
-- tables and refreshed on a schedule rather than on every write.
CREATE MATERIALIZED VIEW creative_daily_rollup AS
SELECT
    i.campaign_id,
    i.creative_id,
    date_trunc('day', i.served_at)::date AS day,
    COUNT(i.id) AS impressions,
    COALESCE(c.click_count, 0) AS clicks,
    COALESCE(c.spend_micros, 0) AS spend_micros
FROM impressions i
LEFT JOIN (
    SELECT
        creative_id,
        date_trunc('day', clicked_at)::date AS day,
        COUNT(*) AS click_count,
        SUM(cost_micros) AS spend_micros
    FROM clicks
    GROUP BY creative_id, date_trunc('day', clicked_at)::date
) c ON c.creative_id = i.creative_id AND c.day = date_trunc('day', i.served_at)::date
GROUP BY i.campaign_id, i.creative_id, date_trunc('day', i.served_at)::date, c.click_count, c.spend_micros;

-- REFRESH MATERIALIZED VIEW CONCURRENTLY (used by the scheduled refresh job
-- so reads aren't blocked while it runs) requires a unique index.
CREATE UNIQUE INDEX idx_creative_daily_rollup_pk ON creative_daily_rollup (campaign_id, creative_id, day);
