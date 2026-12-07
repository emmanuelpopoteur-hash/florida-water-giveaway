import test from 'node:test';
import assert from 'node:assert/strict';
import {createTremendousReader} from './tremendous-read.mjs';
const apiKey='TEST_fixture_not_a_real_key';
const never=()=>{assert.fail('Unexpected network call')};
test('disabled by default',async()=>{await assert.rejects(createTremendousReader({apiKey,fetcher:never}).listProducts(),/disabled/)});
test('rejects non-sandbox credential',async()=>{await assert.rejects(createTremendousReader({apiKey:'invalid',enabled:true,fetcher:never}).listProducts(),/Sandbox credential/)});
test('GET only, sandbox host and no redirects',async()=>{
 const products=[{id:'fixture',name:'Synthetic reward'}];
 const reader=createTremendousReader({apiKey,enabled:true,fetcher:async(url,opts)=>{
 assert.equal(url,'https://testflight.tremendous.com/api/v2/products');
 assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');
 assert.equal(opts.headers.Authorization,'Bearer '+apiKey);
 return new Response(JSON.stringify({products}));
 }});
 assert.deepEqual(await reader.listProducts(),products);
});
test('401 rejects without exposing response body',async()=>{await assert.rejects(createTremendousReader({apiKey,enabled:true,fetcher:async()=>new Response('private detail',{status:401})}).listProducts(),/^Error: Sandbox catalog request failed: HTTP 401$/)});
test('invalid catalog shape rejected',async()=>{await assert.rejects(createTremendousReader({apiKey,enabled:true,fetcher:async()=>new Response('{}')}).listProducts(),/Unexpected catalog response/)});
test('network errors sanitized',async()=>{await assert.rejects(createTremendousReader({apiKey,enabled:true,fetcher:async()=>{throw new Error(apiKey)}}).listProducts(),/^Error: Sandbox connection failed$/)});
