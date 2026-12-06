-- Candidate only: apply in staging after review.
CREATE TABLE vip_customer_eligibility (
 id TEXT PRIMARY KEY NOT NULL,
 crm_lead_id TEXT NOT NULL REFERENCES crm_leads(id),
 household_key TEXT NOT NULL,
 display_name TEXT NOT NULL,
 phone TEXT NOT NULL,
 evidence_ref TEXT NOT NULL,
 verification_type TEXT NOT NULL CHECK(verification_type IN ('installation','authorized_household')),
 household_authorization_id TEXT,
 verified_by TEXT NOT NULL,
 verified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 revoked_at TEXT,
 CHECK(verification_type <> 'authorized_household' OR household_authorization_id IS NOT NULL)
);
CREATE INDEX vip_eligibility_lead_idx ON vip_customer_eligibility(crm_lead_id);
-- Only trusted staff may write this registry after inspecting private evidence.
-- Revocation of eligibility must also disable membership and revoke sessions
-- in a separately implemented transactional administrative operation.
