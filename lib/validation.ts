export function requiredString(v:unknown,max=100):string{if(typeof v!=='string')throw new Error('Eksik veya geçersiz bilgi.');const s=v.trim();if(!s||s.length>max)throw new Error('Alan boş veya çok uzun.');return s;}
export function validateEmail(v:unknown):string{const s=requiredString(v,160).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))throw new Error('Geçerli bir e-posta adresi girin.');return s;}
export function validateId(v:unknown):string{const s=requiredString(v,80);if(!/^[a-zA-Z0-9-]{1,80}$/.test(s))throw new Error('Geçersiz kimlik bilgisi.');return s;}
export function validateClock(v:unknown){const s=requiredString(v,5);if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s))throw new Error('Saat biçimi HH:MM olmalı.');return s;}
