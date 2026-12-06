import {randomToken,tokenHash,hashPassword} from './auth.mjs';
// Internal service only; HTTP adapter must enforce admin authorization,
// origin checks, rate limits and secure cookie handling before exposure.
export async function activateMember(db, invitation, password) {
 const digest=await tokenHash(invitation);
 const now=Math.floor(Date.now()/1000);
 const candidate=await db.prepare("SELECT i.member_id FROM vip_invites i JOIN vip_members m ON m.id=i.member_id WHERE i.token_hash=? AND i.used_at IS NULL AND i.revoked_at IS NULL AND i.expires_at>? AND m.status='invited'").bind(digest,now).first();
 if(!candidate) return null;
 const hash=await hashPassword(password);
 const t=Math.floor(Date.now()/1000);
 // A single guarded UPDATE activates the member. Concurrent attempts
 // cannot overwrite an active member's password.
 const result=await db.prepare("UPDATE vip_members SET password_hash=?,status='active' WHERE id=? AND status='invited' AND EXISTS (SELECT 1 FROM vip_invites WHERE token_hash=? AND member_id=vip_members.id AND used_at IS NULL AND revoked_at IS NULL AND expires_at>?)").bind(hash,candidate.member_id,digest,t).run();
 if(result.meta.changes!==1) return null;
 // Active status already prevents replay, even if this bookkeeping fails.
 await db.prepare("UPDATE vip_invites SET used_at=? WHERE token_hash=? AND used_at IS NULL").bind(t,digest).run();
 return {activated:true};
}
export async function issueSession(db,memberId) {
 // Internal only: caller must first verify credentials.
 const token=randomToken();
 const digest=await tokenHash(token);
 const expires=Math.floor(Date.now()/1000)+28800;
 const r=await db.prepare("INSERT INTO vip_sessions(token_hash,member_id,expires_at) SELECT ?,id,? FROM vip_members WHERE id=? AND status='active'").bind(digest,expires,memberId).run();
 return r.meta.changes===1 ? token : null;
}
export async function getMember(db,token) {
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) return null;
 return db.prepare("SELECT m.id,m.display_name,m.locale,m.referral_code FROM vip_sessions s JOIN vip_members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>? AND s.revoked_at IS NULL AND m.status='active'").bind(await tokenHash(token),Math.floor(Date.now()/1000)).first();
}
export async function getReferrals(db,token) {
 const member=await getMember(db,token);
 if(!member) return null;
 const r=await db.prepare("SELECT r.id,r.status,r.created_at,w.status AS reward_status,w.approved_amount_cents FROM vip_referrals r LEFT JOIN vip_rewards w ON w.referral_id=r.id WHERE r.member_id=? ORDER BY r.created_at DESC").bind(member.id).all();
 return r.results;
}
export async function revokeSession(db,token) {
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)) return;
 await db.prepare("UPDATE vip_sessions SET revoked_at=? WHERE token_hash=? AND revoked_at IS NULL").bind(Math.floor(Date.now()/1000),await tokenHash(token)).run();
}
