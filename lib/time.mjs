export const TZ = 'Europe/Istanbul';
export const FALLBACK_SETTINGS={business_name:'SlotFlow Demo Studio',opening_time:'10:00',closing_time:'19:00',closed_weekdays:[0]};
const isoRe=/^\d{4}-\d{2}-\d{2}$/;
export function validDate(s) {if(typeof s!=='string'||!isoRe.test(s))return false;const [y,m,d]=s.split('-').map(Number);const date=new Date(Date.UTC(y,m-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d;}
export function localIso(date,time){if(!validDate(date)||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Geçersiz tarih veya saat.');return new Date(`${date}T${time}:00+03:00`).toISOString()}
export function clockMinutes(s){const [h,m]=s.split(':').map(Number);return h*60+m;}
export function localDate(iso){return new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso))}
export function localTime(iso){return new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso))}
export function isoWeekday(date){return new Date(`${date}T12:00:00+03:00`).getUTCDay();}
export function overlapping(a,b,c,d){return new Date(a)<new Date(d)&&new Date(b)>new Date(c)}
export function slotsForDate(service,settings,date,bookings,now=new Date()){
 if(!validDate(date)||settings.closed_weekdays.includes(isoWeekday(date)))return [];
 const min=clockMinutes(settings.opening_time),max=clockMinutes(settings.closing_time),dur=service.duration_minutes;
 const result=[];
 for(let cur=min;cur+dur<=max;cur+=30){
   const hh=String(Math.floor(cur/60)).padStart(2,'0'),mm=String(cur%60).padStart(2,'0');
   const start=localIso(date,`${hh}:${mm}`),end=new Date(Date.parse(start)+dur*60000).toISOString();
   if(Date.parse(start)<now.getTime()+30*60000||Date.parse(start)>now.getTime()+31*86400000) continue;
   if(bookings.some(x=>x.status==='confirmed'&&overlapping(x.starts_at,x.ends_at,start,end)))continue;
   result.push({start,end,time:`${hh}:${mm}`});
 }
 return result;
}
export function eligibleWaiter(w,appointment){
 if(w.status!=='waiting'||w.service_id!==appointment.service_id||w.preferred_date!==localDate(appointment.starts_at))return false;
 const t=clockMinutes(localTime(appointment.starts_at));return t>=clockMinutes(w.time_from)&&t<=clockMinutes(w.time_to);
}
