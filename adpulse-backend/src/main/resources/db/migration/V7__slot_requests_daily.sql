-- Every valid /serve request per slot and day, filled or not: the denominator of fill rate.
-- Written in batches from memory (ServeRequestCounter), so it costs the hot path no DB write.
CREATE TABLE slot_requests_daily (
    slot_id   BIGINT NOT NULL REFERENCES ad_slots (id),
    day       DATE NOT NULL,
    requests  BIGINT NOT NULL DEFAULT 0,
    filled    BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (slot_id, day)
);
