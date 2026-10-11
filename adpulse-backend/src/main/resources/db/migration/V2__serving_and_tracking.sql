-- Publishers + ad slots (the demo publisher site registers slots here),
-- plus the event-tracking tables for /serve and /t/imp, /t/click.

CREATE TABLE publishers (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL,
    domain      TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ad_slots (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    publisher_id    BIGINT NOT NULL REFERENCES publishers (id),
    name            TEXT NOT NULL,
    width           INT NOT NULL CHECK (width > 0),
    height          INT NOT NULL CHECK (height > 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ad_slots_publisher_id ON ad_slots (publisher_id);

-- campaign_spend_daily is the source of truth for budget: the pacer (a later
-- step) reads and locks THIS table, not the impressions/clicks tables below.
CREATE TABLE campaign_spend_daily (
    campaign_id     BIGINT NOT NULL REFERENCES campaigns (id),
    day             DATE NOT NULL,
    spend_micros    BIGINT NOT NULL DEFAULT 0,
    impressions     BIGINT NOT NULL DEFAULT 0,
    clicks          BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (campaign_id, day)
);

-- impressions/clicks are range-partitioned by time: they're the
-- highest-volume tables in the system, and partitioning keeps old data
-- cheap to query (and droppable) without indexing the whole history.
--
-- Postgres gotcha this encodes: a partitioned table's PRIMARY KEY and any
-- UNIQUE constraint must include the partition key. That's why the PK below
-- is (id, served_at) instead of just (id), and why idempotency for retried
-- tracking pixels is NOT done with a unique constraint on request_id here --
-- see impression_dedupe / click_dedupe further down, which exist specifically
-- to give us one global uniqueness check that partitioning can't.
CREATE TABLE impressions (
    id          UUID NOT NULL DEFAULT gen_random_uuid(),
    request_id  UUID NOT NULL,
    campaign_id BIGINT NOT NULL REFERENCES campaigns (id),
    creative_id BIGINT NOT NULL REFERENCES creatives (id),
    slot_id     BIGINT NOT NULL REFERENCES ad_slots (id),
    served_at   TIMESTAMPTZ NOT NULL,
    city        TEXT,
    device      TEXT,
    cost_micros BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (id, served_at)
) PARTITION BY RANGE (served_at);

CREATE INDEX idx_impressions_campaign_time ON impressions (campaign_id, served_at);

CREATE TABLE clicks (
    id              UUID NOT NULL DEFAULT gen_random_uuid(),
    request_id      UUID NOT NULL,
    -- Not a real FK: impressions' primary key is composite (id, served_at),
    -- and a plain single-column FK can't reference that. Acceptable for an
    -- analytics table -- we don't need the DB to enforce this link.
    impression_id   UUID,
    campaign_id     BIGINT NOT NULL REFERENCES campaigns (id),
    creative_id     BIGINT NOT NULL REFERENCES creatives (id),
    clicked_at      TIMESTAMPTZ NOT NULL,
    cost_micros     BIGINT NOT NULL,
    PRIMARY KEY (id, clicked_at)
) PARTITION BY RANGE (clicked_at);

CREATE INDEX idx_clicks_campaign_time ON clicks (campaign_id, clicked_at);

-- Small, NOT partitioned, tables purely for request_id idempotency. A
-- tracking token's request_id is looked up here first (INSERT ... ON
-- CONFLICT DO NOTHING); only a first-time insert proceeds to write the
-- partitioned row and update campaign_spend_daily. Rows older than the
-- token TTL (see TrackingTokenService) are safe to prune -- not done yet,
-- noted as a future @Scheduled job rather than implemented here.
CREATE TABLE impression_dedupe (
    request_id UUID PRIMARY KEY,
    served_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE click_dedupe (
    request_id UUID PRIMARY KEY,
    clicked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Bootstrap monthly partitions from last month through 3 months ahead, plus
-- a DEFAULT partition as a catch-all. Driven by now() rather than hardcoded
-- dates so this migration doesn't go stale; a production system would run
-- the same CREATE TABLE ... PARTITION OF logic from a monthly @Scheduled job
-- so there's always a partition ready for next month.
DO $$
DECLARE
    month_start date;
    month_end date;
    suffix text;
BEGIN
    FOR i IN -1..3 LOOP
        month_start := date_trunc('month', now() + (i || ' month')::interval);
        month_end := month_start + interval '1 month';
        suffix := to_char(month_start, 'YYYY_MM');

        EXECUTE format(
            'CREATE TABLE IF NOT EXISTS impressions_%s PARTITION OF impressions FOR VALUES FROM (%L) TO (%L)',
            suffix, month_start, month_end
        );
        EXECUTE format(
            'CREATE TABLE IF NOT EXISTS clicks_%s PARTITION OF clicks FOR VALUES FROM (%L) TO (%L)',
            suffix, month_start, month_end
        );
    END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS impressions_default PARTITION OF impressions DEFAULT;
CREATE TABLE IF NOT EXISTS clicks_default PARTITION OF clicks DEFAULT;
