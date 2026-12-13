import { getServices,getSettings,mode } from '@/lib/storage';import {fail,ok} from '@/lib/http';
export const runtime='nodejs';export async function GET(){try{return ok({services:await getServices(),settings:await getSettings(),mode:mode()});}catch(e){return fail(e,503);}}
