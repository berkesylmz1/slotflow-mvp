import {cancelBooking,proposeOffer,getServices} from '@/lib/storage';import {notify} from '@/lib/notify';import {appOrigin} from '@/lib/url';import {body,fail,ok} from '@/lib/http';import {requiredString,validateId} from '@/lib/validation';
export const runtime='nodejs';export async function POST(req:Request){try{const x=await body(req);const a=await cancelBooking(validateId(x.id),requiredString(x.token,100));const matched=await proposeOffer(a);
 if(matched){const services=await getServices();const offer_url=`${appOrigin(req)}/offer?id=${encodeURIComponent(matched.offer.id)}&token=${encodeURIComponent(matched.offer.token)}`;
 await notify('offer',{customer_name:matched.waiter.customer_name,customer_email:matched.waiter.customer_email,service:services.find(s=>s.id===a.service_id)?.name,starts_at:a.starts_at,offer_url,expires_at:matched.offer.expires_at});}
 return ok({message:'Randevu iptal edildi.',waitlist_match:!!matched});}catch(e){return fail(e);}}
