// Sandbox only. Inject credentials at runtime; never commit or log them.
export function createTremendousReader({apiKey,enabled=false,fetcher=globalThis.fetch}={}){
 return Object.freeze({
  async listProducts(){
   if(enabled!==true) throw new Error('Tremendous reader disabled');
   if(typeof apiKey!=='string'||!apiKey.startsWith('TEST_')||/\s/.test(apiKey)) throw new Error('Sandbox credential required');
   let response;
   try {
    response=await fetcher('https://testflight.tremendous.com/api/v2/products',{
     method:'GET',redirect:'error',headers:{Authorization:'Bearer '+apiKey,Accept:'application/json'},signal:AbortSignal.timeout(30000)
    });
   } catch {throw new Error('Sandbox connection failed');}
   if(!response.ok) throw new Error('Sandbox catalog request failed: HTTP '+response.status);
   const data=await response.json();
   if(!Array.isArray(data?.products)) throw new Error('Unexpected catalog response');
   return data.products;
  }
 });
}
// No order creation, funding, production URL or credential persistence.
