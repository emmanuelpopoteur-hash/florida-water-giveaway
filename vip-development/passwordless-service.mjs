import {randomToken,tokenHash} from './auth.mjs';
// Internal service. Only call after origin and rate-limit checks.
// Delivery and verified recipient selection belong to trusted admin service.
export async function exchangeLink(db, rawToken) {
 if(typeof rawToken!=='string'||!/^[a-f0-9]{64}$/.test(rawToken))return null;
 const digest=await tokenHash(rawToken);
 const session=randomToken();
 const sessionDigest=await tokenHash(session);
 const now=Math.floor(Date.now()/1000);
 const results=await db.batch([
  db.prepare("UPDATE vip_invites SET used_at=? WHERE token_hash=? AND used_at IS NULL AND revoked_at IS NULL AND expires_at>? AND EXISTS(SELECT 1 FROM vip_members m WHERE m.id=vip_invites.member_id AND m.status IN ('invited','active'))").bind(now,digest,now),
  db.prepare("INSERT INTO vip_sessions(token_hash,member_id,expires_at) SELECT ?,member_id,? FROM vip_invites WHERE token_hash=? AND changes()=1").bind(sessionDigest,now+28800,digest),
  db.prepare("UPDATE vip_members SET status='active' WHERE status='invited' AND id=(SELECT member_id FROM vip_sessions WHERE token_hash=?)").bind(sessionDigest)
 ]);
 if(results[0].meta.changes!==1)return null;
 if(results[1].meta.changes!==1)throw new Error('Session exchange invariant failed');
 return session;
}
// No GET redemption: email scanners must not consume links.
// Never log raw tokens. Require explicit same-origin POST.
// Candidate only: validate D1 batch semantics and concurrency before wiring.
