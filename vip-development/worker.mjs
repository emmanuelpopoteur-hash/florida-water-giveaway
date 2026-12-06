import {handleMemberRequest} from './member-api.mjs';
const unavailable=()=>new Response('Unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
export default {
 async fetch(request,env){
  // No public exposure until origin, rate limiter and staging binding are verified.
  if(env.VIP_ENABLED!=='true'||!env.VIP_DB||!env.VIP_RATE_LIMIT||!env.VIP_ORIGIN)return unavailable();
  const url=new URL(request.url);
  if(url.origin!==env.VIP_ORIGIN)return unavailable();
  return handleMemberRequest(request,env.VIP_DB,{
   origin:env.VIP_ORIGIN,
   async allowRequest(req){
    const ip=req.headers.get('CF-Connecting-IP');
    if(!ip)return false;
    const result=await env.VIP_RATE_LIMIT.limit({key:ip});
    return result.success===true;
   }
  });
 }
};
// Admin provisioning remains separate from the customer-facing Worker.
// Do not expose this Worker until rate limiting and authentication tests pass.
