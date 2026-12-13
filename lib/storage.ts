import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type {Appointment,Offer,Service,Settings,State,WaitEntry} from './types';
import {hash,same,token} from './security';
import {eligibleWaiter,localDate,localTime,slotsForDate,overlapping,validDate,clockMinutes} from './time.mjs';

const isDemo=process.env.DEMO_MODE==='true';
const demoPath=path.join(process.cwd(),'data','demo.json');
const initial=():State=>({
 services:[
 {id:'haircut',name:'Saç kesimi',duration_minutes:30,price_try:450,active:true},
 {id:'manicure',name:'Manikür',duration_minutes:60,price_try:600,active:true},
 {id:'color',name:'Saç boyama',duration_minutes:90,price_try:1250,active:true},
 {id:'care',name:'Cilt bakımı',duration_minutes:60,price_try:850,active:true}
 ],
 settings:{business_name:'SlotFlow Demo Studio',opening_time:'10:00',closing_time:'19:00',closed_weekdays:[0]},appointments:[],waitlist:[],offers:[]});
function assertConfig(){if(isDemo){if(process.env.VERCEL==='1'||process.env.NODE_ENV==='production')throw new Error('DEMO_MODE yalnızca yerel geliştirme içindir. Canlı yayında Supabase bağlayın.');return;}if(!process.env.SUPABASE_URL||!(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY))throw new Error('Supabase henüz bağlı değil. .env.local ayarlarına bakın.');}
async function supa(endpoint:string,opts:RequestInit={}){
 assertConfig();const url=process.env.SUPABASE_URL!.replace(/\/$/,'')+'/rest/v1/'+endpoint;
 const apiKey=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY!;
 const headers:Record<string,string>={'apikey':apiKey,'Content-Type':'application/json','Prefer':'return=representation'};
 // Legacy service_role JWTs may use Authorization; modern sb_secret keys must be sent via apikey only.
 if(apiKey.startsWith('eyJ'))headers.Authorization='Bearer '+apiKey;
 const resp=await fetch(url,{...opts,headers:{...headers,...(opts.headers||{})},cache:'no-store'});
 const txt=await resp.text();let data:any;try{data=txt?JSON.parse(txt):null;}catch{data={error:txt};}
 if(!resp.ok)throw new Error(data?.message||data?.error||'Veritabanı işlemi başarısız.');
 return data;
}
async function rpc(name:string,args:Record<string,unknown>){return supa(`rpc/${name}`,{method:'POST',body:JSON.stringify(args)});}
async function readDemo():Promise<State>{try{return JSON.parse(await fs.readFile(demoPath,'utf-8'));}catch(e:any){if(e.code!=='ENOENT')throw e;return initial();}}
async function saveDemo(d:State){await fs.mkdir(path.dirname(demoPath),{recursive:true});const tmp=demoPath+'.tmp';await fs.writeFile(tmp,JSON.stringify(d,null,2));await fs.rename(tmp,demoPath);}
let lock:Promise<any>=Promise.resolve();
function transaction<T>(operation:(s:State)=>Promise<T>|T):Promise<T>{const next=lock.then(async()=>{const d=await readDemo();const result=await operation(d);await saveDemo(d);return result;});lock=next.then(()=>{},()=>{});return next;}
export async function getServices():Promise<Service[]>{assertConfig();return isDemo?(await readDemo()).services:await supa('services?select=*&active=eq.true&order=name.asc');}
export async function getSettings():Promise<Settings>{assertConfig();return isDemo?(await readDemo()).settings:(await supa('settings?select=*&id=eq.1&limit=1'))[0];}
export async function confirmedForDate(date:string):Promise<Appointment[]>{assertConfig();if(isDemo)return (await readDemo()).appointments.filter(x=>x.status==='confirmed'&&localDate(x.starts_at)===date);
 const gte=new Date(`${date}T00:00:00+03:00`).toISOString(),lt=new Date(Date.parse(gte)+86400000).toISOString();
 return supa(`appointments?select=*&status=eq.confirmed&starts_at=gte.${encodeURIComponent(gte)}&starts_at=lt.${encodeURIComponent(lt)}&limit=300`);
}
export async function available(service:Service,date:string){return slotsForDate(service,await getSettings(),date,await confirmedForDate(date));}
export async function createBooking(args:{service_id:string;customer_name:string;customer_email:string;starts_at:string}){
 const raw=token(),cancel_hash=hash(raw);
 if(isDemo){const appointment=await transaction(s=>{
  const service=s.services.find(x=>x.id===args.service_id&&x.active);if(!service)throw new Error('Hizmet bulunamadı.');
  const date=localDate(args.starts_at);if(!slotsForDate(service,s.settings,date,s.appointments).some(x=>x.start===args.starts_at))throw new Error('Bu randevu saati artık müsait değil.');
  const item:Appointment={id:randomUUID(),service_id:service.id,customer_name:args.customer_name,customer_email:args.customer_email,starts_at:args.starts_at,ends_at:new Date(Date.parse(args.starts_at)+service.duration_minutes*60000).toISOString(),status:'confirmed',cancel_hash,created_at:new Date().toISOString()};s.appointments.push(item);return item;
 });return {...appointment,cancel_token:raw};}
 const result=await rpc('create_slotflow_booking',{p_service_id:args.service_id,p_customer_name:args.customer_name,p_customer_email:args.customer_email,p_starts_at:args.starts_at,p_cancel_hash:cancel_hash});
 if(!result?.[0])throw new Error('Randevu oluşturulamadı.');return {...result[0],cancel_token:raw};
}
export async function joinWaitlist(args:{service_id:string;customer_name:string;customer_email:string;preferred_date:string;time_from:string;time_to:string}):Promise<WaitEntry>{
 if(!validDate(args.preferred_date)||clockMinutes(args.time_to)<clockMinutes(args.time_from))throw new Error('Bekleme listesi saat aralığı geçersiz.');
 if(Date.parse(`${args.preferred_date}T23:59:59+03:00`)<Date.now()||Date.parse(`${args.preferred_date}T00:00:00+03:00`)>Date.now()+31*86400000)throw new Error('Bekleme listesi için önümüzdeki 31 günden birini seçin.');
 if(isDemo)return transaction(s=>{if(!s.services.some(x=>x.id===args.service_id))throw new Error('Hizmet bulunamadı.');const item:WaitEntry={...args,id:randomUUID(),status:'waiting',created_at:new Date().toISOString()};s.waitlist.push(item);return item;});
 const arr=await supa('waitlist',{method:'POST',body:JSON.stringify({...args,status:'waiting'})});return arr[0];
}
export async function cancelBooking(id:string,cancelRaw:string):Promise<Appointment>{
 if(isDemo)return transaction(s=>{const item=s.appointments.find(x=>x.id===id);if(!item||item.status!=='confirmed'||!same(item.cancel_hash,hash(cancelRaw)))throw new Error('İptal bağlantısı geçersiz veya randevu iptal edilmiş.');item.status='cancelled';return {...item};});
 const r=await rpc('cancel_slotflow_booking',{p_appointment_id:id,p_cancel_hash:hash(cancelRaw)});if(!r?.[0])throw new Error('Randevu iptal edilemedi.');return r[0];
}
export async function proposeOffer(booking:Appointment):Promise<{offer:Offer;waiter:WaitEntry}|null>{
 if(isDemo)return transaction(s=>{
  const w=s.waitlist.filter(x=>eligibleWaiter(x,booking)).sort((a,b)=>a.created_at.localeCompare(b.created_at))[0];if(!w)return null;
  const offer:Offer={id:randomUUID(),waitlist_id:w.id,appointment_id:booking.id,service_id:booking.service_id,starts_at:booking.starts_at,ends_at:booking.ends_at,token:token(),expires_at:new Date(Date.now()+15*60000).toISOString(),status:'pending',created_at:new Date().toISOString()};s.offers.push(offer);return {offer,waiter:w};});
 const list:WaitEntry[]=await supa(`waitlist?select=*&service_id=eq.${encodeURIComponent(booking.service_id)}&preferred_date=eq.${localDate(booking.starts_at)}&status=eq.waiting&order=created_at.asc&limit=100`);
 const w=list.find(x=>eligibleWaiter(x,booking));if(!w)return null;
 const arr:Offer[]=await supa('offers',{method:'POST',body:JSON.stringify({waitlist_id:w.id,appointment_id:booking.id,service_id:booking.service_id,starts_at:booking.starts_at,ends_at:booking.ends_at,token:token(),expires_at:new Date(Date.now()+15*60000).toISOString(),status:'pending'})});return {offer:arr[0],waiter:w};
}
export async function readOffer(id:string,offerToken:string):Promise<Offer|null>{
 const offer:Offer|undefined=isDemo?(await readDemo()).offers.find(x=>x.id===id):(await supa(`offers?select=*&id=eq.${encodeURIComponent(id)}&limit=1`))[0];
 if(!offer||!same(offer.token,offerToken))return null;return offer;
}
export async function acceptOffer(id:string,offerToken:string){
 const cancelRaw=token();
 if(isDemo)return transaction(s=>{
  const offer=s.offers.find(x=>x.id===id);if(!offer||!same(offer.token,offerToken)||offer.status!=='pending'||Date.parse(offer.expires_at)<=Date.now())throw new Error('Teklifin süresi dolmuş veya bağlantı geçersiz.');
  const waiter=s.waitlist.find(x=>x.id===offer.waitlist_id);if(!waiter||waiter.status!=='waiting')throw new Error('Bekleme listesi kaydı artık uygun değil.');
  if(s.appointments.some(a=>a.status==='confirmed'&&overlapping(a.starts_at,a.ends_at,offer.starts_at,offer.ends_at)))throw new Error('Bu saat başka bir müşteri tarafından alındı.');
  const item:Appointment={id:randomUUID(),service_id:offer.service_id,customer_name:waiter.customer_name,customer_email:waiter.customer_email,starts_at:offer.starts_at,ends_at:offer.ends_at,status:'confirmed',cancel_hash:hash(cancelRaw),created_at:new Date().toISOString()};
  s.appointments.push(item);offer.status='accepted';waiter.status='matched';return {...item,cancel_token:cancelRaw};
 });
 const r=await rpc('accept_slotflow_offer',{p_offer_id:id,p_token:offerToken,p_cancel_hash:hash(cancelRaw)});if(!r?.[0])throw new Error('Teklif kabul edilemedi.');return {...r[0],cancel_token:cancelRaw};
}
export async function adminState(){
 if(isDemo){const s=await readDemo();return {...s,appointments:s.appointments.map(({cancel_hash,...x})=>x)};}
 const [services,settings,appointments,waitlist,offers]=await Promise.all([supa('services?select=*&order=name.asc'),getSettings(),supa('appointments?select=id,service_id,customer_name,customer_email,starts_at,ends_at,status,created_at&order=starts_at.desc&limit=150'),supa('waitlist?select=*&order=created_at.desc&limit=150'),supa('offers?select=*&order=created_at.desc&limit=150')]);
 return {services,settings,appointments,waitlist,offers};
}
export async function updateSettings(input:Settings){
 if(clockMinutes(input.closing_time)-clockMinutes(input.opening_time)<60)throw new Error('Çalışma saatleri arasında en az 1 saat olmalı.');
 if(isDemo)return transaction(s=>{s.settings=input;return s.settings;});
 const r=await supa('settings?id=eq.1',{method:'PATCH',body:JSON.stringify(input)});return r?.[0];
}
export async function updateService(input:Partial<Service>&{id:string}){
 if(isDemo)return transaction(s=>{const item=s.services.find(x=>x.id===input.id);if(!item)throw new Error('Hizmet bulunamadı.');Object.assign(item,input);return item;});
 const {id,...body}=input;const r=await supa(`services?id=eq.${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify(body)});return r?.[0];
}
export function mode(){return isDemo?'local-demo':'supabase';}
