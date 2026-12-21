-- Which placement a click came from, for per-slot reporting. The tracking token always carried
-- the slot; it just wasn't stored on clicks (impressions had it from V2).
ALTER TABLE clicks ADD COLUMN slot_id BIGINT REFERENCES ad_slots (id);

-- Backfill only what's provable: a click shares its serve's request_id with the impression.
-- Clicks with no matching impression stay NULL and report as "unattributed", not guessed.
UPDATE clicks k
SET slot_id = i.slot_id
FROM impressions i
WHERE k.slot_id IS NULL AND i.request_id = k.request_id;
