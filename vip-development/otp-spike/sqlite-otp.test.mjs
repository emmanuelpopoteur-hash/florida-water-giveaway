import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';
import { getMigrations } from 'better-auth/db/migration';

test('local SQLite (not D1): approved synthetic identity, OTP login and replay rejection', async () => {
 const db = new DatabaseSync(':memory:');
 try {
 const email = 'pilot@example.invalid';
 let delivered;
 const options = {database:db,baseURL:'http://localhost:3000',secret:'synthetic-test-only-secret-not-for-production-123456789',emailAndPassword:{enabled:false},plugins:[emailOTP({disableSignUp:true,otpLength:6,expiresIn:300,async sendVerificationOTP({email:recipient,otp}){assert.equal(recipient,email);delivered=otp;}})]};
 const migrations = await getMigrations(options);
 await migrations.runMigrations();
 const auth = betterAuth(options);
 const ctx = await auth.$context;
 await ctx.internalAdapter.createUser({email,name:'Synthetic pilot',emailVerified:true});
 const call = (path,body)=>auth.handler(new Request('http://localhost:3000/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:3000'},body:JSON.stringify(body)}));
 const sent=await call('email-otp/send-verification-otp',{email,type:'sign-in'});
 assert.equal(sent.status,200); assert.match(delivered,/^\d{6}$/);
 const result=await call('sign-in/email-otp',{email,otp:delivered});
 assert.equal(result.status,200);
 assert.ok(result.headers.get('set-cookie'));
 const replay=await call('sign-in/email-otp',{email,otp:delivered});
 assert.ok(replay.status>=400);
 } finally {db.close();}
});

async function fixture(run, expiresIn=300) {
 const db=new DatabaseSync(':memory:');
 try {
  const email='pilot@example.invalid';
  const deliveries=[];
  const options={database:db,baseURL:'http://localhost:3000',secret:'synthetic-test-only-secret-not-for-production-123456789',emailAndPassword:{enabled:false},plugins:[emailOTP({disableSignUp:true,otpLength:6,expiresIn,allowedAttempts:3,async sendVerificationOTP({email,otp}){deliveries.push({email,otp});}})]};
  await (await getMigrations(options)).runMigrations();
  const auth=betterAuth(options);
  const ctx=await auth.$context;
  await ctx.internalAdapter.createUser({email,name:'Synthetic pilot',emailVerified:true});
  const call=(path,body)=>auth.handler(new Request('http://localhost:3000/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:3000'},body:JSON.stringify(body)}));
  const send=(recipient=email)=>call('email-otp/send-verification-otp',{email:recipient,type:'sign-in'});
  const login=(otp,recipient=email)=>call('sign-in/email-otp',{email:recipient,otp});
  await run({send,login,deliveries,email});
 } finally {db.close();}
}
test('unknown identity receives no sign-in OTP',()=>fixture(async ({send,deliveries})=>{
 await send('unknown@example.invalid');
 assert.equal(deliveries.length,0);
}));
test('wrong OTP is rejected and attempt limit invalidates correct OTP',()=>fixture(async ({send,login,deliveries})=>{
 assert.equal((await send()).status,200);
 const otp=deliveries.at(-1).otp;
 const wrong=otp==='000000'?'111111':'000000';
 for(let i=0;i<3;i++) assert.ok((await login(wrong)).status>=400);
 assert.ok((await login(otp)).status>=400);
}));
test('expired OTP is rejected',()=>fixture(async ({send,login,deliveries})=>{
 assert.equal((await send()).status,200);
 await new Promise(resolve=>setTimeout(resolve,2200));
 assert.ok((await login(deliveries.at(-1).otp)).status>=400);
},1));
test('concurrent consumption permits exactly one successful login',()=>fixture(async ({send,login,deliveries})=>{
 assert.equal((await send()).status,200);
 const otp=deliveries.at(-1).otp;
 const results=await Promise.all([login(otp),login(otp)]);
 assert.equal(results.filter(r=>r.status===200).length,1);
 assert.equal(results.filter(r=>r.status>=400).length,1);
}));

test('integrated OTP email adapter with synthetic transport and session',async()=>{
 const db=new DatabaseSync(':memory:');
 try {
  const {createEmailDelivery}=await import('./email-delivery.mjs');
  const email='pilot@example.invalid';
  const messages=[];
  const deliver=createEmailDelivery({enabled:true,apiKey:'synthetic-not-a-key',from:'test@example.invalid',fetcher:async(url,request)=>{
   assert.equal(url,'https://api.resend.com/emails');
   messages.push(JSON.parse(request.body));
   return {ok:true};
  }});
  const options={database:db,baseURL:'http://localhost:3000',secret:'synthetic-test-only-secret-not-for-production-123456789',emailAndPassword:{enabled:false},plugins:[emailOTP({disableSignUp:true,otpLength:6,expiresIn:300,allowedAttempts:3,sendVerificationOTP:deliver})]};
  await (await getMigrations(options)).runMigrations();
  const auth=betterAuth(options);
  const ctx=await auth.$context;
  await ctx.internalAdapter.createUser({email,name:'Synthetic pilot',emailVerified:true});
  const call=(path,body)=>auth.handler(new Request('http://localhost:3000/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:3000'},body:JSON.stringify(body)}));
  await call('email-otp/send-verification-otp',{email:'unknown@example.invalid',type:'sign-in'});
  assert.equal(messages.length,0);
  assert.equal((await call('email-otp/send-verification-otp',{email,type:'sign-in'})).status,200);
  assert.equal(messages.length,1);
  assert.deepEqual(messages[0].to,[email]);
  const otp=messages[0].text.match(/\b\d{6}\b/)?.[0];
  assert.ok(otp);
  const result=await call('sign-in/email-otp',{email,otp});
  assert.equal(result.status,200);
  assert.ok(result.headers.get('set-cookie'));
  assert.ok((await call('sign-in/email-otp',{email,otp})).status>=400);
 } finally {db.close();}
});

test('session identity isolation and logout invalidate session cookie',async()=>{
 const db=new DatabaseSync(':memory:');
 try {
  const deliveries=new Map();
  const options={database:db,baseURL:'http://localhost:3000',secret:'synthetic-test-only-secret-not-for-production-123456789',emailAndPassword:{enabled:false},plugins:[emailOTP({disableSignUp:true,otpLength:6,expiresIn:300,allowedAttempts:3,async sendVerificationOTP({email,otp}){deliveries.set(email,otp);}})]};
  await (await getMigrations(options)).runMigrations();
  const auth=betterAuth(options);
  const ctx=await auth.$context;
  const emails=['alpha@example.invalid','beta@example.invalid'];
  for(const email of emails) await ctx.internalAdapter.createUser({email,name:'Synthetic member',emailVerified:true});
  const call=(path,body,cookie)=>auth.handler(new Request('http://localhost:3000/api/auth/'+path,{method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',origin:'http://localhost:3000',...(cookie?{cookie}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})}));
  const cookies=[];
  for(const email of emails){
   assert.equal((await call('email-otp/send-verification-otp',{email,type:'sign-in'})).status,200);
   const login=await call('sign-in/email-otp',{email,otp:deliveries.get(email)});
   assert.equal(login.status,200);
   const cookie=login.headers.get('set-cookie')?.split(';')[0];
   assert.ok(cookie);
   cookies.push(cookie);
  }
  for(let i=0;i<2;i++){
   const response=await call('get-session',undefined,cookies[i]);
   assert.equal(response.status,200);
   assert.equal((await response.json()).user.email,emails[i]);
  }
  assert.equal((await call('sign-out',{},cookies[0])).status,200);
  assert.equal(await (await call('get-session',undefined,cookies[0])).json(),null);
  assert.equal((await (await call('get-session',undefined,cookies[1])).json()).user.email,emails[1]);
 } finally {db.close();}
});

test('administrative membership suspension denies existing sessions and preserves history',async()=>{
 const db=new DatabaseSync(':memory:');
 try {
  const deliveries=new Map();
  const options={database:db,baseURL:'http://localhost:3000',secret:'synthetic-test-only-secret-not-for-production-123456789',emailAndPassword:{enabled:false},plugins:[emailOTP({disableSignUp:true,otpLength:6,expiresIn:300,allowedAttempts:3,async sendVerificationOTP({email,otp}){deliveries.set(email,otp);}})]};
  await (await getMigrations(options)).runMigrations();
  const auth=betterAuth(options);
  const ctx=await auth.$context;
  db.exec("CREATE TABLE lab_members(user_id TEXT PRIMARY KEY,status TEXT NOT NULL); CREATE TABLE lab_rewards(user_id TEXT,amount INTEGER)");
  const email='suspend@example.invalid';
  const user=await ctx.internalAdapter.createUser({email,name:'Synthetic member',emailVerified:true});
  db.prepare("INSERT INTO lab_members VALUES (?,'active')").run(user.id);
  db.prepare("INSERT INTO lab_rewards VALUES (?,35000)").run(user.id);
  const call=(path,body)=>auth.handler(new Request('http://localhost:3000/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'http://localhost:3000'},body:JSON.stringify(body)}));
  await call('email-otp/send-verification-otp',{email,type:'sign-in'});
  const login=await call('sign-in/email-otp',{email,otp:deliveries.get(email)});
  assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const access=async()=>{
   const session=await auth.api.getSession({headers:new Headers({cookie})});
   return !!session && db.prepare("SELECT status FROM lab_members WHERE user_id=?").get(session.user.id)?.status==='active';
  };
  assert.equal(await access(),true);
  db.prepare("UPDATE lab_members SET status='disabled' WHERE user_id=?").run(user.id);
  assert.equal(await access(),false);
  assert.equal(db.prepare("SELECT amount FROM lab_rewards WHERE user_id=?").get(user.id).amount,35000);
 } finally {db.close();}
});
