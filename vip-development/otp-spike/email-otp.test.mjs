import test from 'node:test';
import assert from 'node:assert/strict';
import { Miniflare } from 'miniflare';
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';
import { getMigrations } from 'better-auth/db/migration';

test('local D1: approved synthetic identity, OTP login and replay rejection', async () => {
 const mf = new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:['DB']});
 try {
 const db = await mf.getD1Database('DB');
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
 } finally {await mf.dispose();}
});
