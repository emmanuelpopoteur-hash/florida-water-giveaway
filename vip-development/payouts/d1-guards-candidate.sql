-- Experimental companion to d1-candidate.sql. Not a migration.
CREATE TRIGGER payout_allocation_insert_guard BEFORE INSERT ON payout_allocation BEGIN
 SELECT CASE WHEN NOT EXISTS (
 SELECT 1 FROM payout_claim c JOIN vip_rewards r ON r.id=c.reward_id
 WHERE c.id=NEW.claim_id AND c.approved_revision IS NULL
 AND r.status='approved' AND typeof(r.approved_amount_cents)='integer'
 AND NEW.cents+COALESCE((SELECT SUM(a.cents) FROM payout_allocation a WHERE a.claim_id=c.id),0)<=r.approved_amount_cents
 ) THEN RAISE(ABORT,'allocation not authorized') END;
END;
CREATE TRIGGER payout_allocation_update_guard BEFORE UPDATE ON payout_allocation BEGIN
 SELECT RAISE(ABORT,'allocation immutable in candidate');
END;
CREATE TRIGGER payout_allocation_delete_guard BEFORE DELETE ON payout_allocation BEGIN
 SELECT RAISE(ABORT,'allocation immutable in candidate');
END;
CREATE TRIGGER payout_approval_guard BEFORE UPDATE OF approved_revision ON payout_claim WHEN NEW.approved_revision IS NOT NULL BEGIN
 SELECT CASE WHEN NOT EXISTS (
 SELECT 1 FROM vip_rewards r WHERE r.id=NEW.reward_id AND r.status='approved'
 AND typeof(r.approved_amount_cents)='integer' AND r.approved_amount_cents>0
 AND r.approved_amount_cents=(SELECT SUM(a.cents) FROM payout_allocation a WHERE a.claim_id=NEW.id)
 ) THEN RAISE(ABORT,'approval amount mismatch') END;
END;
CREATE TRIGGER payout_reservation_guard BEFORE INSERT ON payout_attempt BEGIN
 SELECT CASE WHEN NEW.state<>'reserved' OR NOT EXISTS (
 SELECT 1 FROM payout_allocation a JOIN payout_claim c ON c.id=a.claim_id JOIN vip_rewards r ON r.id=c.reward_id
 WHERE a.id=NEW.allocation_id AND c.approved_revision=c.revision AND r.status='approved'
 AND typeof(r.approved_amount_cents)='integer'
 AND r.approved_amount_cents=(SELECT SUM(x.cents) FROM payout_allocation x WHERE x.claim_id=c.id)
 ) THEN RAISE(ABORT,'reservation not authorized') END;
END;
-- Remaining gates: approval actor, claim insertion/update guards, source reward
-- mutation controls, revision lifecycle, attempt transitions and audit atomicity.
-- Do not deploy or dispatch payments using this draft.
