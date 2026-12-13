import {createBooking,getServices} from '@/lib/storage';import {notify} from '@/lib/notify';import {body,fail,ok} from '@/lib/http';import {appOrigin} from '@/lib/url';import {requiredString,validateEmail,validateId} from '@/lib/validation';
export const runtime='nodejs';export async function POST(req:Request){try{
 const x=await body(req);if(x.website)throw new Error('Geçersiz istek.');const service_id=validateId(x.service_id),customer_name=requiredString(x.customer_name,75),customer_email=validateEmail(x.customer_email),starts_at=requiredString(x.starts_at,40);
 if(Number.isNaN(Date.parse(starts_at)))throw new Error('Geçersiz randevu saati.');
 const a=await createBooking({service_id,customer_name,customer_email,starts_at});const svc=(await getServices()).find(s=>s.id===service_id);
 const cancel_url=`${appOrigin(req)}/cancel?id=${encodeURIComponent(a.id)}&token=${encodeURIComponent(a.cancel_token)}`;
 const email_sent=await notify('booking',{customer_name,customer_email,service:svc?.name,starts_at:a.starts_at,ends_at:a.ends_at,cancel_url,remind_at:new Date(Date.parse(a.starts_at)-86400000).toISOString()});
 return ok({id:a.id,starts_at:a.starts_at,ends_at:a.ends_at,cancel_url,notification_queued:email_sent},201);
 }catch(e){return fail(e);}}
