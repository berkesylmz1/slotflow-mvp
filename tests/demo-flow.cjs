/* Integration check of the actual local-demo persistence code using isolated temporary files.
 * No actual customer data, secrets or external services are required. */
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
let ts;try{ts=require('typescript');}catch{ts=require('/opt/nvm/versions/node/v22.16.0/lib/node_modules/typescript');}
const src=path.resolve(__dirname,'../lib');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'slotflow-flow-'));
fs.mkdirSync(path.join(dir,'data'));
fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
for(const file of ['storage.ts','security.ts','time.mjs']){
 let code=fs.readFileSync(path.join(src,file),'utf8');
 if(file.endsWith('.ts'))code=ts.transpileModule(code,{fileName:file,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 code=code.replace("from './security';","from './security.mjs';")
 .replace("import { cookies } from 'next/headers';","const cookies=async()=>({get:()=>null});");
 fs.writeFileSync(path.join(dir,file.replace(/\.ts$/,'.mjs')),code);
}
fs.writeFileSync(path.join(dir,'check.mjs'),`
import assert from 'node:assert/strict';
import {getServices,available,createBooking,joinWaitlist,cancelBooking,proposeOffer,acceptOffer,adminState} from './storage.mjs';
const dateFmt=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
let date;for(let i=1;i<7;i++){const day=new Date(Date.now()+i*86400000);if(day.getUTCDay()!==0){date=dateFmt(day);break;}}
const services=await getServices();assert(services.length>0);
const service=services.find(s=>s.id==='manicure');const slots=await available(service,date);assert(slots.length>0);const start=slots[2].start;
const book=await createBooking({service_id:service.id,customer_name:'Demo Guest A',customer_email:'a@example.test',starts_at:start});assert(book.cancel_token);
await assert.rejects(()=>createBooking({service_id:service.id,customer_name:'Demo Guest C',customer_email:'c@example.test',starts_at:start}),/müsait değil/);
await joinWaitlist({service_id:service.id,customer_name:'Demo Guest B',customer_email:'b@example.test',preferred_date:date,time_from:'10:00',time_to:'18:00'});
const canceled=await cancelBooking(book.id,book.cancel_token);assert.equal(canceled.status,'cancelled');
const matched=await proposeOffer(canceled);assert(matched?.offer?.id);
const accepted=await acceptOffer(matched.offer.id,matched.offer.token);assert.equal(accepted.customer_name,'Demo Guest B');assert.equal(accepted.starts_at,start);
await assert.rejects(()=>acceptOffer(matched.offer.id,matched.offer.token),/geçersiz/);
await assert.rejects(()=>createBooking({service_id:service.id,customer_name:'Demo Guest C',customer_email:'c@example.test',starts_at:start}),/müsait değil/);
const state=await adminState();assert.equal(state.appointments.length,2);assert.equal(state.offers[0].status,'accepted');
console.log('PASS: booking → overlap rejected → waitlist → cancel → offer → accept → reuse rejected → dashboard');
`);
const r=spawnSync(process.execPath,[path.join(dir,'check.mjs')],{cwd:dir,encoding:'utf8',env:{...process.env,DEMO_MODE:'true',NODE_ENV:'development'}});
process.stdout.write(r.stdout);process.stderr.write(r.stderr);
fs.rmSync(dir,{recursive:true,force:true});
process.exit(r.status||0);
