export async function notify(event:'booking'|'offer',payload:Record<string,unknown>):Promise<boolean>{
 const url=process.env[event==='booking'?'N8N_BOOKING_WEBHOOK_URL':'N8N_OFFER_WEBHOOK_URL'];if(!url)return false;
 try{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),5000);try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(process.env.N8N_WEBHOOK_SECRET?{'x-slotflow-secret':process.env.N8N_WEBHOOK_SECRET}:{})},body:JSON.stringify({event,...payload}),signal:controller.signal});if(!r.ok)throw new Error('HTTP '+r.status);return true;}finally{clearTimeout(timer);}}
 catch(e){console.error('n8n notification failed',e);return false;}
}
