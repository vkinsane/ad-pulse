-- Minimum CPC bid a campaign needs to serve on this slot, in micros. 0 = no floor.
-- Set by the marketplace that owns the slot, to keep cheap bids off premium placements.
ALTER TABLE ad_slots ADD COLUMN floor_cpc_micros BIGINT NOT NULL DEFAULT 0 CHECK (floor_cpc_micros >= 0);
