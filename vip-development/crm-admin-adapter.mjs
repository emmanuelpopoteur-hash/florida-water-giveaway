import {provisionMember,createInvitation} from './admin-service.mjs';
import {createCustomerVerifier} from './customer-verifier.mjs';
import {revokeHousehold} from './revoke-eligibility.mjs';
// Mount only after CRM's verified Access identity and same-origin checks.
// verifyCustomer must resolve trusted private evidence, not browser assertions.
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function handleVipAdmin(request,db,{actor}={}){
 if(!actor?.id||!db)return reply({error:'Forbidden'},403);
 const url=new URL(request.url);
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==url.origin)return reply({error:'Forbidden'},403);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reply({error:'JSON required'},415);
 const reader=request.body?.getReader();if(!reader)return reply({error:'Invalid body'},400);
 let size=0;const chunks=[];
 try{
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4096){await reader.cancel();return reply({error:'Too large'},413);}chunks.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 let input;try{input=JSON.parse(new TextDecoder().decode(bytes));}catch{return reply({error:'Invalid JSON'},400);}
 if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'Invalid body'},400);
 const security={authorizeAdmin:async()=>actor,verifyCustomer:(...args)=>createCustomerVerifier(db)(...args)};
 const validId=v=>typeof v==='string'&&v.length>0&&v.length<=128;
 if(url.pathname==='/api/vip/admin/members'){
 if(Object.keys(input).some(k=>!['customerId','householdAuthorizationId','locale'].includes(k))||!validId(input.customerId)||(input.householdAuthorizationId!=null&&!validId(input.householdAuthorizationId))||(input.locale!=null&&!['es','en'].includes(input.locale)))return reply({error:'Invalid fields'},400);
 return reply(await provisionMember(db,security,request,input),201);
 }
 if(url.pathname==='/api/vip/admin/invite'){
 if(Object.keys(input).some(k=>k!=='memberId')||typeof input.memberId!=='string'||!/^[a-f0-9]{64}$/.test(input.memberId))return reply({error:'Invalid member'},400);
 return reply(await createInvitation(db,security,request,input.memberId),201);
 }
 if(url.pathname==='/api/vip/admin/revoke'){
 if(Object.keys(input).some(k=>k!=='householdKey')||!validId(input.householdKey))return reply({error:'Invalid household'},400);
 return reply(await revokeHousehold(db,security,request,input.householdKey));
 }
 return reply({error:'Not found'},404);
 }catch{return reply({error:'Administrative operation failed'},409);}
}
// Candidate only. No route mounting, registry write workflow or delivery yet.
