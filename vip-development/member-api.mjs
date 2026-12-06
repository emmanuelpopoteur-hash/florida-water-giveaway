import {activateMember,issueSession,getMember,getReferrals,revokeSession} from './member-service.mjs';
import {verifyPassword,sessionCookie} from './auth.mjs';
const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store',...headers}});
const cookie=req=>{const matches=(req.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-vip_session='));return matches.length===1?matches[0].slice('__Host-vip_session='.length):null;};
// Draft adapter. No public registration endpoint. Do not mount until
// security hooks, admin provisioning, migration and runtime tests pass.
export async function handleMemberRequest(req,db,security){
 const url=new URL(req.url), path=url.pathname;
 if(!security || typeof security.allowRequest!=='function' || typeof security.origin!=='string') return json({error:'Unavailable'},503);
 try{
 if(url.origin!==security.origin) return json({error:'Forbidden'},403);
 if(!await security.allowRequest(req)) return json({error:'Too many requests'},429);
 if(req.method==='POST'){
 if(req.headers.get('Origin')!==security.origin) return json({error:'Forbidden'},403);
 if(path==='/api/vip/logout'){
 await revokeSession(db,cookie(req));
 return json({ok:true},200,{'Set-Cookie':'__Host-vip_session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'});
 }
 if(!['/api/vip/activate','/api/vip/login'].includes(path)) return json({error:'Not found'},404);
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')||'')) return json({error:'Unsupported media type'},415);
 const reader=req.body?.getReader(); if(!reader)return json({error:'Invalid body'},400);
 let size=0; const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return json({error:'Too large'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 let body;try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{return json({error:'Invalid body'},400);}
 if(!body||typeof body.password!=='string'||body.password.length>128)return json({error:'Invalid request'},400);
 if(path==='/api/vip/activate'){
 if(typeof body.invitation!=='string'||!/^[a-f0-9]{64}$/.test(body.invitation)||body.password.length<15)return json({error:'Invalid request'},400);
 const result=await activateMember(db,body.invitation,body.password);
 return result?json({activated:true}):json({error:'Invalid or expired invitation'},400);
 }
 // Login identifier is a private member ID, not a public referral code.
 if(typeof body.memberId!=='string'||body.memberId.length>128)return json({error:'Invalid credentials'},401);
 const m=await db.prepare("SELECT id,password_hash FROM vip_members WHERE id=? AND status='active'").bind(body.memberId).first();
 if(!m||!await verifyPassword(body.password,m.password_hash))return json({error:'Invalid credentials'},401);
 const token=await issueSession(db,m.id);
 return token?json({ok:true},200,{'Set-Cookie':sessionCookie(token)}):json({error:'Invalid credentials'},401);
 }
 if(req.method==='GET'&&['/api/vip/me','/api/vip/referrals'].includes(path)){
 const data=path.endsWith('/me')?await getMember(db,cookie(req)):await getReferrals(db,cookie(req));
 return data===null?json({error:'Unauthorized'},401):json(data);
 }
 return json({error:'Not found'},404);
 }catch{return json({error:'Request failed'},500);}
}
