import {randomToken,tokenHash} from './auth.mjs';
// Internal service: authorization and customer verification must be supplied
// by trusted server-side adapters, never by the browser request body.
export async function provisionMember(db, security, request, input) {
 const actor=await security?.authorizeAdmin?.(request);
 if(!actor?.id) throw new Error('Forbidden');
 const verified=await security.verifyCustomer(input.customerId, input.householdAuthorizationId);
 if(!verified?.eligible || !verified.crmLeadId || !verified.displayName || !verified.phone) throw new Error('Customer not verified');
 const id=randomToken(), code=randomToken().slice(0,24);
 const result=await db.prepare("INSERT INTO vip_members(id,display_name,phone,locale,referral_code,crm_lead_id) SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM vip_members WHERE crm_lead_id=?)").bind(id,verified.displayName,verified.phone, input.locale==='en'?'en':'es',code,verified.crmLeadId,verified.crmLeadId).run();
 if(result.meta.changes!==1) throw new Error('Membership already exists');
 return {id,referralCode:code};
}
export async function createInvitation(db,security,request,memberId){
 const actor=await security?.authorizeAdmin?.(request);
 if(!actor?.id) throw new Error('Forbidden');
 const token=randomToken(), digest=await tokenHash(token);
 const now=Math.floor(Date.now()/1000), expires=now+900;
 const results=await db.batch([
 db.prepare("UPDATE vip_invites SET revoked_at=? WHERE member_id=? AND used_at IS NULL AND revoked_at IS NULL AND EXISTS (SELECT 1 FROM vip_members WHERE id=vip_invites.member_id AND status IN ('invited','active'))").bind(now,memberId),
 db.prepare("INSERT INTO vip_invites(token_hash,member_id,expires_at) SELECT ?,id,? FROM vip_members WHERE id=? AND status IN ('invited','active')").bind(digest,expires,memberId)
 ]);
 if(results[1].meta.changes!==1) throw new Error('Member not eligible for invitation');
 return {memberId,token,expiresAt:expires};
}
// Release blockers: durable verification evidence and actor audit,
// unique household/customer identity constraint, trusted admin adapter,
// invitation delivery and integration tests. Never log returned token.
