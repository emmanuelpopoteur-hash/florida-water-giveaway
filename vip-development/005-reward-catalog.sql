-- Draft only. Validate on disposable database before staging.
CREATE TABLE vip_catalog_items (
 id TEXT PRIMARY KEY NOT NULL,
 category TEXT NOT NULL,
 name_es TEXT NOT NULL,
 name_en TEXT NOT NULL,
 supplier_url TEXT,
 acquisition_cents INTEGER CHECK(acquisition_cents >= 0),
 shipping_cents INTEGER CHECK(shipping_cents >= 0),
 redemption_cents INTEGER NOT NULL CHECK(redemption_cents BETWEEN 1 AND 35000),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','unavailable','archived')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(status <> 'active' OR (acquisition_cents IS NOT NULL AND shipping_cents IS NOT NULL AND acquisition_cents + shipping_cents <= 35000 AND acquisition_cents + shipping_cents <= redemption_cents))
);
CREATE TABLE vip_reward_claims (
 id TEXT PRIMARY KEY NOT NULL,
 reward_id TEXT NOT NULL UNIQUE REFERENCES vip_rewards(id),
 method TEXT NOT NULL CHECK(method IN ('gift','cash')),
 catalog_item_id TEXT REFERENCES vip_catalog_items(id),
 amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
 status TEXT NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','processing','fulfilled','cancelled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK((method='gift' AND catalog_item_id IS NOT NULL) OR (method='cash' AND catalog_item_id IS NULL))
);
CREATE INDEX vip_catalog_status_idx ON vip_catalog_items(status,category);
-- Claim creation must atomically validate ownership, approved reward balance,
-- catalog availability and price, and update vip_rewards. No automatic payout.
-- Do not expose supplier_url, acquisition_cents or shipping_cents to customers.
