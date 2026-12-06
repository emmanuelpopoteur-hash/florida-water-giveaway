import {randomToken} from './auth.mjs';
// Internal administrative operation; household-wide revocation by design.
export async function revokeHousehold(db,security,request,householdKey){
 const actor=await security?.authorizeAdmin?.(request);
 if(!actor?.id)throw new Error('Forbidden');
 if(typeof householdKey!=='string'||!householdKey.trim()||householdKey.length>128)throw new Error('Invalid household');
 const now=Math.floor(Date.now()/1000);
 const members="SELECT member_id FROM vip_member_verifications WHERE household_key=?";
 const results=await db.batch([
 db.prepare("UPDATE vip_customer_eligibility SET revoked_at=CURRENT_TIMESTAMP WHERE household_key=? AND revoked_at IS NULL").bind(householdKey),
 db.prepare("INSERT INTO vip_admin_audit(id,actor_id,member_id,action) SELECT ?,?,id,'disable' FROM vip_members WHERE id IN ("+members+") AND status<>'disabled'").bind(randomToken(),actor.id,householdKey),
 db.prepare("UPDATE vip_members SET status='disabled' WHERE id IN ("+members+") AND status<>'disabled'").bind(householdKey),
 db.prepare("UPDATE vip_invites SET revoked_at=? WHERE member_id IN ("+members+") AND revoked_at IS NULL AND used_at IS NULL").bind(now,householdKey),
 db.prepare("UPDATE vip_sessions SET revoked_at=? WHERE member_id IN ("+members+") AND revoked_at IS NULL").bind(now,householdKey)
 ]);
 return {eligibilitiesRevoked:results[0].meta.changes,membersDisabled:results[2].meta.changes,invitesRevoked:results[3].meta.changes,sessionsRevoked:results[4].meta.changes};
}
// Requires trusted admin route, registry-level audit for households without
// membership, and staging tests before deployment. No rewards are modified.
