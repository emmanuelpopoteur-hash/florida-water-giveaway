import {randomToken} from './auth.mjs';
// Internal service: memberId must originate from authenticated server context.
export async function requestRewardClaim(db,memberId,{rewardId,method,catalogItemId=null}={}){
 if(typeof memberId!=='string'||!memberId||typeof rewardId!=='string'||!rewardId||!['gift','cash'].includes(method)) throw new Error('Invalid claim');
 if(method==='gift'?(typeof catalogItemId!=='string'||!catalogItemId):catalogItemId!==null) throw new Error('Invalid claim');
 const id=randomToken();
 const result=await db.batch([
 db.prepare(`INSERT INTO vip_reward_claims(id,reward_id,method,catalog_item_id,amount_cents)
 SELECT ?,r.id,?,?,CASE WHEN ?='cash' THEN r.approved_amount_cents ELSE c.redemption_cents END
 FROM vip_rewards r JOIN vip_referrals f ON f.id=r.referral_id
 JOIN vip_members m ON m.id=f.member_id
 LEFT JOIN vip_catalog_items c ON c.id=?
 WHERE r.id=? AND m.id=? AND m.status='active' AND f.status='installed'
 AND r.status='approved' AND r.approved_amount_cents>0
 AND (?='cash' OR (c.status='active' AND c.redemption_cents<=r.approved_amount_cents))
 AND NOT EXISTS(SELECT 1 FROM vip_reward_claims x WHERE x.reward_id=r.id)`)
 .bind(id,method,catalogItemId,method,catalogItemId,rewardId,memberId,method),
 db.prepare("UPDATE vip_rewards SET status='claimed',reward_type=? WHERE id=? AND status='approved' AND EXISTS(SELECT 1 FROM vip_reward_claims WHERE id=? AND reward_id=vip_rewards.id)").bind(method,rewardId,id)
 ]);
 if(result[0].meta.changes!==1||result[1].meta.changes!==1) throw new Error('Claim unavailable');
 return {id,status:'requested'};
}
// No payout, ordering, cancellation or customer route in this candidate.
