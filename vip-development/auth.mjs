// Development module only. Not wired to production routes.
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
export function randomToken() {
 return hex(crypto.getRandomValues(new Uint8Array(32)));
}
export async function tokenHash(token) {
 if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid token');
 return hex(await crypto.subtle.digest('SHA-256', encoder.encode(token)));
}
const iterations = 600000;
async function derive(password, salt) {
 const key = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations},key,256));
}
export async function hashPassword(password) {
 if(typeof password !== 'string' || password.length < 15 || password.length > 128) throw new Error('Invalid password length');
 const salt = crypto.getRandomValues(new Uint8Array(16));
 return 'pbkdf2-sha256$'+iterations+'$'+hex(salt)+'$'+await derive(password,salt);
}
export async function verifyPassword(password, stored) {
 if(typeof password !== 'string' || password.length > 128 || typeof stored !== 'string') return false;
 const match = /^pbkdf2-sha256\$600000\$([a-f0-9]{32})\$([a-f0-9]{64})$/.exec(stored);
 if(!match) return false;
 const salt = Uint8Array.from(match[1].match(/../g),x=>parseInt(x,16));
 const actual = await derive(password,salt);
 let diff=0;
 for(let i=0;i<64;i++) diff |= actual.charCodeAt(i)^match[2].charCodeAt(i);
 return diff===0;
}
export function sessionCookie(token,maxAge=28800) {
 if(!/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid token');
 return '__Host-vip_session='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+maxAge;
}
// Before deployment: benchmark KDF on target runtime, enforce rate limits,
// validate origin, implement atomic invite consumption and session revocation.
