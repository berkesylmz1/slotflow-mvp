import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
export const token=()=>randomBytes(24).toString('hex');
export const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
export function same(a:string,b:string){const aH=hash(a),bH=hash(b);return timingSafeEqual(Buffer.from(aH),Buffer.from(bH));}
function secret(){const s=process.env.SESSION_SECRET||'';if(s.length<32)throw new Error('SESSION_SECRET en az 32 karakter olmalı.');return s;}
export function sessionValue(){const payload=String(Date.now()+12*60*60*1000);return `${payload}.${createHmac('sha256',secret()).update(payload).digest('hex')}`;}
export function validSession(value:string|undefined){if(!value)return false;const [payload,sig]=value.split('.');if(!payload||!sig||Number(payload)<Date.now()||Number(payload)>Date.now()+86400000)return false;const expected=createHmac('sha256',secret()).update(payload).digest('hex');return sig.length===expected.length&&timingSafeEqual(Buffer.from(sig),Buffer.from(expected));}
export async function isAdmin(){const jar=await cookies();return validSession(jar.get('slotflow_session')?.value);}
