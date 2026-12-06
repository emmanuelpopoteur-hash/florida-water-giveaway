-- Candidate migration; staging preflight required.
CREATE UNIQUE INDEX vip_members_crm_unique ON vip_members(crm_lead_id) WHERE crm_lead_id IS NOT NULL;
CREATE TABLE vip_member_verifications (
 member_id TEXT PRIMARY KEY NOT NULL REFERENCES vip_members(id),
 household_key TEXT NOT NULL UNIQUE,
 evidence_ref TEXT NOT NULL,
 verified_by TEXT NOT NULL,
 verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 verification_type TEXT NOT NULL CHECK(verification_type IN ('installation','authorized_household'))
);
CREATE TABLE vip_admin_audit (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL,
 member_id TEXT NOT NULL REFERENCES vip_members(id),
 action TEXT NOT NULL CHECK(action IN ('provision','invite','disable','enable','revoke_sessions')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX vip_admin_audit_member_idx ON vip_admin_audit(member_id,created_at);
-- Evidence references must point to trusted private records.
-- Never store raw invitation tokens, passwords or payment details here.
