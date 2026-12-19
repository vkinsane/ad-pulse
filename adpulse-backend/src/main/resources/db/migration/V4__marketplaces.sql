-- Marketplaces: a publisher that runs its own ad business on its site and
-- signs up the brands selling there as advertisers. A marketplace admin
-- manages those advertisers; the SDK on the marketplace's pages authenticates
-- with the marketplace's publishable key.

-- Publishable key: public (it sits in page HTML), identifies whose page is asking for an ad.
ALTER TABLE publishers ADD COLUMN publishable_key TEXT;
UPDATE publishers SET publishable_key = 'pk_' || replace(gen_random_uuid()::text, '-', '');
ALTER TABLE publishers ALTER COLUMN publishable_key SET NOT NULL;
ALTER TABLE publishers ADD CONSTRAINT publishers_publishable_key_key UNIQUE (publishable_key);

-- marketplace_id NULL = a self-serve advertiser that can run on any publisher.
-- sdk_key pins an SDK placement to one advertiser's campaigns (brand pages).
ALTER TABLE advertisers ADD COLUMN marketplace_id BIGINT REFERENCES publishers(id);
ALTER TABLE advertisers ADD COLUMN sdk_key TEXT;
UPDATE advertisers SET sdk_key = 'ak_' || replace(gen_random_uuid()::text, '-', '');
ALTER TABLE advertisers ALTER COLUMN sdk_key SET NOT NULL;
ALTER TABLE advertisers ADD CONSTRAINT advertisers_sdk_key_key UNIQUE (sdk_key);
CREATE INDEX idx_advertisers_marketplace_id ON advertisers (marketplace_id);

-- MARKETPLACE_ADMIN users belong to exactly one publisher and no advertiser.
ALTER TABLE users ADD COLUMN publisher_id BIGINT REFERENCES publishers(id);
ALTER TABLE users DROP CONSTRAINT users_role_check;
ALTER TABLE users DROP CONSTRAINT advertiser_role_requires_advertiser_id;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN', 'ADVERTISER', 'MARKETPLACE_ADMIN'));
ALTER TABLE users ADD CONSTRAINT users_role_scope CHECK (
    (role = 'ADVERTISER' AND advertiser_id IS NOT NULL AND publisher_id IS NULL)
    OR (role = 'ADMIN' AND advertiser_id IS NULL AND publisher_id IS NULL)
    OR (role = 'MARKETPLACE_ADMIN' AND advertiser_id IS NULL AND publisher_id IS NOT NULL)
);
