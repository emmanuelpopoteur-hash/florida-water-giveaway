// Experimental adapter. No network delivery unless explicitly enabled.
export function createEmailDelivery({apiKey,from,enabled=false,fetcher=globalThis.fetch}={}) {
 return async function deliver({email,otp,type}) {
  if(type!=='sign-in'||typeof email!=='string'||!/^\d{6}$/.test(otp)) throw new Error('Invalid OTP delivery request');
  if(!enabled) throw new Error('Email delivery disabled');
  if(!apiKey||!from) throw new Error('Email delivery not configured');
  const response=await fetcher('https://api.resend.com/emails',{
   method:'POST',
   headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
   body:JSON.stringify({from,to:[email],subject:'Legacy VIP — Código de acceso / Sign-in code',text:'Tu código de acceso / Your sign-in code: '+otp+'\nVálido por 5 minutos / Valid for 5 minutes.\nNo compartas este código / Do not share this code.'})
  });
  if(!response.ok) throw new Error('Email delivery failed');
 };
}
