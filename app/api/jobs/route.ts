import { createHmac, timingSafeEqual } from 'node:crypto';
import { api, adminDb, check, env, HttpError } from '@/lib/server';
import { ingest } from '@/lib/ingestion';
export const maxDuration=120;
export const GET=api(async(req)=>{
  const expected=Buffer.from('Bearer '+env('CRON_SECRET')); const actual=Buffer.from(req.headers.get('authorization')||''); if(expected.length!==actual.length||!timingSafeEqual(expected,actual)) throw new HttpError(401,'Unauthorized.');
  const db=adminDb(); const stale=new Date(Date.now()-600000).toISOString();
  const {data:jobs,error}=await db.from('ingestion_jobs').select('document_id').or(`status.in.(pending,failed),and(status.eq.processing,locked_at.lt.${stale})`).lt('attempts',5).limit(3); check(error);
  for(const job of jobs||[]) await ingest(job.document_id);
  const {data:events,error:outboxError}=await db.from('automation_outbox').select('*').is('delivered_at',null).lte('next_attempt_at',new Date().toISOString()).lt('attempts',12).limit(20); check(outboxError);
  let delivered=0;
  for(const item of events||[]) {
    try {
      const timestamp=String(Date.now()); const body=JSON.stringify({id:item.event_key,type:item.kind,data:item.payload});
      const signature=createHmac('sha256',env('N8N_WEBHOOK_SECRET')).update(timestamp+'.'+body).digest('hex');
      const response=await fetch(env('N8N_WEBHOOK_URL'),{method:'POST',headers:{'Content-Type':'application/json','X-DeskMind-Timestamp':timestamp,'X-DeskMind-Signature':signature,'X-DeskMind-Key':env('N8N_WEBHOOK_SECRET'),'Idempotency-Key':item.event_key},body,signal:AbortSignal.timeout(10000)});
      if(!response.ok) throw new Error('Automation rejected');
      check((await db.from('automation_outbox').update({delivered_at:new Date().toISOString(),attempts:item.attempts+1}).eq('id',item.id)).error); delivered++;
    } catch { check((await db.from('automation_outbox').update({attempts:item.attempts+1,next_attempt_at:new Date(Date.now()+Math.min(86400,60*2**item.attempts)*1000).toISOString()}).eq('id',item.id)).error); }
  }
  await db.from('rate_limits').delete().lt('window_start',new Date(Date.now()-86400000).toISOString());
  return Response.json({processed:jobs?.length||0,delivered});
});
