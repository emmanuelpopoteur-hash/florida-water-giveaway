import {randomToken,tokenHash} from './auth.mjs';
// Internal service: authorization and customer verification must be supplied
// by trusted server-side adapters, never by the browser request body.
export async function provisionMember(db, security, request, input) {
 const actor=await security?.authorizeAdmin?.(request);
 if(!actor?.id) throw new Error('Forbidden');
 const verified=await security.verifyCustomer(input.customerId, input.householdAuthorizationId);
 if(!verified?.eligible || !verified.crmLeadId || !verified.displayName || !verified.phone) throw new Error('Customer not verified');
 if(!verified.householdKey || !verified.evidenceRef || !['installation','authorized_household'].includes(verified.verificationType)) throw new Error('Verification evidence required');
 const id=randomToken(), code=randomToken().slice(0,24);
 const results=await db.batch([
 db.prepare("INSERT INTO vip_members(id,display_name,phone,locale,referral_code,crm_lead_id) SELECT ?,display_name,phone,?,?,crm_lead_id FROM vip_customer_eligibility WHERE id=? AND revoked_at IS NULL AND crm_lead_id=? AND household_key=? AND evidence_ref=? AND verification_type=? AND ((verification_type='installation' AND ? IS NULL) OR (verification_type='authorized_household' AND household_authorization_id=?))").bind(id,input.locale==='en'?'en':'es',code,input.customerId,verified.crmLeadId,verified.householdKey,verified.evidenceRef,verified.verificationType,input.householdAuthorizationId??null,input.householdAuthorizationId??null),
 db.prepare("INSERT INTO vip_member_verifications(member_id,household_key,evidence_ref,verified_by,verification_type) SELECT id,?,?,?,? FROM vip_members WHERE id=? AND changes()=1").bind(verified.householdKey,verified.evidenceRef,actor.id,verified.verificationType,id),
 db.prepare("INSERT INTO vip_admin_audit(id,actor_id,member_id,action) SELECT ?,?,member_id,'provision' FROM vip_member_verifications WHERE member_id=? AND changes()=1").bind(randomToken(),actor.id,id)
 ]);
 if(results.some(r=>r.meta.changes!==1)) throw new Error('Provision invariant failed');
 return {id,referralCode:code};
}
export async function createInvitation(db,security,request,memberId){
 const actor=await security?.authorizeAdmin?.(request);
 if(!actor?.id) throw new Error('Forbidden');
 const token=randomToken(), digest=await tokenHash(token);
 const now=Math.floor(Date.now()/1000), expires=now+900;
 const results=await db.batch([
 db.prepare("UPDATE vip_invites SET revoked_at=? WHERE member_id=? AND used_at IS NULL AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM vip_members WHERE id=vip_invites.member_id AND status IN ('invited','active'))").bind(now,memberId),
 db.prepare("INSERT INTO vip_invites(token_hash,member_id,expires_at) SELECT ?,id,? FROM vip_members WHERE id=? AND status IN ('invited','active') AND EXISTS (SELECT 1 FROM vip_member_verifications v JOIN vip_customer_eligibility e ON e.household_key=v.household_key AND e.evidence_ref=v.evidence_ref AND e.verification_type=v.verification_type AND e.crm_lead_id=vip_members.crm_lead_id WHERE v.member_id=vip_members.id AND e.revoked_at IS NULL)").bind(digest,expires,memberId),
 db.prepare("INSERT INTO vip_admin_audit(id,actor_id,member_id,action) SELECT ?,?,member_id,'invite' FROM vip_invites WHERE token_hash=? AND changes()=1").bind(randomToken(),actor.id,digest)
 ]);
 if(results[1].meta.changes!==1) throw new Error('Member not eligible for invitation');
 if(results[2].meta.changes!==1) throw new Error('Invitation audit invariant failed');
 return {memberId,token,expiresAt:expires};
}
// Release blockers: validate transactional audit and trusted admin adapter,
// invitation delivery and integration tests. Never log returned token.
