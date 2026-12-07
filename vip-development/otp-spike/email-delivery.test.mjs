import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmailDelivery} from './email-delivery.mjs';
const payload={email:'pilot@example.invalid',otp:'123456',type:'sign-in'};
const config={apiKey:'synthetic-not-a-key',from:'Legacy <test@example.invalid>',enabled:true};
test('disabled delivery never calls transport',async()=>{
 const deliver=createEmailDelivery({fetcher:()=>assert.fail('unexpected transport')});
 await assert.rejects(deliver(payload),/disabled/);
});
test('missing configuration fails closed',async()=>{
 await assert.rejects(createEmailDelivery({enabled:true,fetcher:()=>assert.fail('unexpected transport')})(payload),/not configured/);
});
test('invalid OTP and purpose rejected before transport',async()=>{
 const deliver=createEmailDelivery({...config,fetcher:()=>assert.fail('unexpected transport')});
 await assert.rejects(deliver({...payload,otp:'123'}),/Invalid/);
 await assert.rejects(deliver({...payload,type:'other'}),/Invalid/);
});
test('mock delivery builds expected bilingual message',async()=>{
 let calls=0;
 const deliver=createEmailDelivery({...config,fetcher:async(url,req)=>{
 calls++;
 assert.equal(url,'https://api.resend.com/emails');
 assert.equal(req.method,'POST');
 const body=JSON.parse(req.body);
 assert.deepEqual(body.to,[payload.email]);
 assert.equal(body.from,config.from);
 assert.match(body.text,/123456/);
 assert.match(body.text,/5 minutos/);
 assert.match(body.text,/5 minutes/);
 return {ok:true};
 }});
 await deliver(payload);
 assert.equal(calls,1);
});
test('provider failure rejects without exposing response body',async()=>{
 const deliver=createEmailDelivery({...config,fetcher:async()=>({ok:false,status:429})});
 await assert.rejects(deliver(payload),/Email delivery failed/);
});
