import {handleVipAdmin} from './crm-admin-adapter.mjs';
import {vipAdminHtml,vipAdminCss,vipAdminScript} from './admin-ui.mjs';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
export async function mountVipAdmin(request,env,authenticatedEmail){
 const url=new URL(request.url),p=url.pathname;
 if(p!=='/vip-admin'&&p!=='/assets/vip-admin.css'&&p!=='/assets/vip-admin.js'&&!p.startsWith('/api/vip/admin/'))return null;
 if(!authenticatedEmail||env.VIP_ADMIN_ENABLED!=='true'||!env.DB)return Response.json({error:'Forbidden'},{status:403,headers});
 if(p.startsWith('/api/vip/admin/'))return handleVipAdmin(request,env.DB,{actor:{id:authenticatedEmail}});
 if(request.method!=='GET')return new Response(null,{status:405,headers});
 const [body,type]=p==='/vip-admin'?[vipAdminHtml,'text/html']:p.endsWith('.css')?[vipAdminCss,'text/css']:[vipAdminScript,'application/javascript'];
 return new Response(body,{headers:{...headers,'Content-Type':type+'; charset=utf-8'}});
}
// Integration contract: call ONLY after existing CRM authorized(request,env,ctx)
// and mutation origin checks, before existing route dispatch:
// const vipResponse=await mountVipAdmin(request,env,email);
// if(vipResponse)return vipResponse;
// Keep VIP_ADMIN_ENABLED absent or false until staging tests pass.
// This module is not itself a Worker entry point.
