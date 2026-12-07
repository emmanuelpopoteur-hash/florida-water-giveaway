-- Candidate only. Do not apply to staging or production.
CREATE TABLE payout_claim (
 id TEXT PRIMARY KEY NOT NULL,
 reward_id TEXT NOT NULL UNIQUE REFERENCES vip_rewards(id),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
 approved_revision INTEGER,
 CHECK(approved_revision IS NULL OR approved_revision=revision)
);
CREATE TABLE payout_allocation (
 id TEXT PRIMARY KEY NOT NULL,
 claim_id TEXT NOT NULL REFERENCES payout_claim(id),
 cents INTEGER NOT NULL CHECK(typeof(cents)='integer' AND cents>0),
 method TEXT NOT NULL CHECK(method IN ('digital','charity','zelle','physical')),
 product_id TEXT
);
CREATE TABLE payout_attempt (
 allocation_id TEXT PRIMARY KEY NOT NULL REFERENCES payout_allocation(id),
 external_id TEXT NOT NULL UNIQUE,
 environment TEXT NOT NULL CHECK(environment='sandbox'),
 state TEXT NOT NULL CHECK(state IN ('reserved','unknown','fulfilled')),
 provider_order_id TEXT UNIQUE
);
CREATE TABLE payout_event (
 id TEXT PRIMARY KEY NOT NULL,
 allocation_id TEXT NOT NULL REFERENCES payout_attempt(allocation_id),
 event_type TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Deliberately incomplete: approval actor, immutable allocation revisions,
-- entitlement state checks, atomic reservation and event transitions must
-- be implemented and tested before this candidate can become a migration.
