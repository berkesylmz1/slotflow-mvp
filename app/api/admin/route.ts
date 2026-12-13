import {adminState} from '@/lib/storage';import {isAdmin} from '@/lib/security';import {fail,ok} from '@/lib/http';
export const runtime='nodejs';export async function GET(){try{if(!await isAdmin())return ok({error:'Yetkisiz erişim.'},401);return ok(await adminState());}catch(e){return fail(e,503);}}
