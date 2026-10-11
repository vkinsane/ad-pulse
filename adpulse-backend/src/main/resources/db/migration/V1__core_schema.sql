-- Core CRUD schema: auth, advertisers, campaigns, creatives.
-- Pricing is CPC-only, so campaigns carry a single bid_micros (no pricing_model column).
-- Money is always stored as BIGINT micros (1 INR = 1,000,000 micros) -- never floats.

CREATE TABLE advertisers (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        TEXT NOT NULL,
    status      TEXT NOT NULL CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One user per advertiser: advertiser_id is UNIQUE (not just indexed) to enforce the 1:1 link.
-- ADMIN users have advertiser_id = NULL.
CREATE TABLE users (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email           TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    role            TEXT NOT NULL CHECK (role IN ('ADMIN', 'ADVERTISER')),
    advertiser_id   BIGINT UNIQUE REFERENCES advertisers (id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT advertiser_role_requires_advertiser_id
        CHECK (
            (role = 'ADVERTISER' AND advertiser_id IS NOT NULL)
            OR (role = 'ADMIN' AND advertiser_id IS NULL)
        )
);

CREATE TABLE campaigns (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    advertiser_id           BIGINT NOT NULL REFERENCES advertisers (id),
    name                    TEXT NOT NULL,
    status                  TEXT NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE', 'PAUSED', 'EXHAUSTED', 'ENDED')),
    bid_micros              BIGINT NOT NULL CHECK (bid_micros > 0),
    daily_budget_micros     BIGINT NOT NULL CHECK (daily_budget_micros > 0),
    total_budget_micros     BIGINT NOT NULL CHECK (total_budget_micros > 0),
    start_at                TIMESTAMPTZ NOT NULL,
    end_at                  TIMESTAMPTZ NOT NULL,
    targeting               JSONB NOT NULL DEFAULT '{}'::JSONB,
    version                 BIGINT NOT NULL DEFAULT 0,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT campaign_dates_valid CHECK (end_at > start_at)
);

CREATE INDEX idx_campaigns_advertiser_id ON campaigns (advertiser_id);
CREATE INDEX idx_campaigns_status ON campaigns (status);

CREATE TABLE creatives (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    campaign_id BIGINT NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
    headline    TEXT NOT NULL,
    image_url   TEXT NOT NULL,
    click_url   TEXT NOT NULL,
    width       INT NOT NULL CHECK (width > 0),
    height      INT NOT NULL CHECK (height > 0),
    status      TEXT NOT NULL CHECK (status IN ('ACTIVE', 'PAUSED')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_creatives_campaign_id ON creatives (campaign_id);
