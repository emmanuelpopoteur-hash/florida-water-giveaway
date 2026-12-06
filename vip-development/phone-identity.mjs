// US/NANP pilot only. Reject ambiguous or unsupported international numbers.
export function normalizePhone(value) {
 if(typeof value!=='string'||value.length>40)return null;
 const raw=value.trim();
 if(!/^\+?[0-9().\s-]+$/.test(raw))return null;
 let digits=raw.replace(/[^0-9]/g,'');
 if(raw.startsWith('+')&&!/^1[0-9]{10}$/.test(digits))return null;
 if(digits.length===11&&digits.startsWith('1'))digits=digits.slice(1);
 if(!/^[2-9][0-9]{2}[2-9][0-9]{6}$/.test(digits))return null;
 return '+1'+digits;
}
