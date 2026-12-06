-- Draft migration: review and test in staging before applying.
PRAGMA foreign_keys = ON;
CREATE TABLE vip_members (
 id TEXT PRIMARY KEY NOT NULL,
 display_name TEXT NOT NULL,
 phone TEXT NOT NULL,
 locale TEXT NOT NULL DEFAULT 'es' CHECK(locale IN ('es','en')),
 referral_code TEXT NOT NULL UNIQUE,
 crm_lead_id TEXT REFERENCES crm_leads(id),
 password_hash TEXT,
 status TEXT NOT NULL DEFAULT 'invited' CHECK(status IN ('invited','active','disabled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE vip_invites (
 token_hash TEXT PRIMARY KEY NOT NULL,
 member_id TEXT NOT NULL REFERENCES vip_members(id),
 expires_at INTEGER NOT NULL,
 used_at INTEGER,
 revoked_at INTEGER
);
CREATE TABLE vip_sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 member_id TEXT NOT NULL REFERENCES vip_members(id),
 expires_at INTEGER NOT NULL,
 revoked_at INTEGER
);
CREATE TABLE vip_referrals (
 id TEXT PRIMARY KEY NOT NULL,
 member_id TEXT NOT NULL REFERENCES vip_members(id),
 crm_lead_id TEXT NOT NULL UNIQUE REFERENCES crm_leads(id),
 status TEXT NOT NULL DEFAULT 'received' CHECK(status IN ('received','contacted','scheduled','installed','closed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE vip_rewards (
 id TEXT PRIMARY KEY NOT NULL,
 referral_id TEXT NOT NULL UNIQUE REFERENCES vip_referrals(id),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','claimed','processing','fulfilled','cancelled')),
 approved_amount_cents INTEGER CHECK(approved_amount_cents >= 0),
 reward_type TEXT CHECK(reward_type IN ('gift','cash')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX vip_referrals_member_idx ON vip_referrals(member_id);
CREATE INDEX vip_invites_member_idx ON vip_invites(member_id);
CREATE INDEX vip_sessions_member_idx ON vip_sessions(member_id);
-- No real customer records, credentials, or tokens belong in source control.
