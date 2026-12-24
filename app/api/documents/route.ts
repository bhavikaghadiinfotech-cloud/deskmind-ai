import { after } from 'next/server';
import { z } from 'zod';
import { api, context, check, HttpError, json } from '@/lib/server';
import { ingest } from '@/lib/ingestion';
export const maxDuration=120;
export const POST=api(async(req)=>{
  const {db,workspaceId}=await context(); let file:File|null=null; let url:string|null=null;
  if(req.headers.get('content-type')?.includes('multipart/form-data')) {
    if(Number(req.headers.get('content-length')||0)>11_000_000) throw new HttpError(413,'Maximum file size is 10 MB.');
    const form=await req.formData(); const value=form.get('file'); if(!(value instanceof File)) throw new HttpError(400,'Select a file.'); file=value;
    if(file.size>10_485_760 || !file.size) throw new HttpError(400,'Upload a nonempty file up to 10 MB.');
    if(!/\.(pdf|docx|txt)$/i.test(file.name)) throw new HttpError(400,'Use PDF, DOCX or TXT.');
  } else { url=z.object({url:z.url().startsWith('https://')}).parse(await json(req)).url; }
  const {data:allowed,error}=await db.rpc('reserve_usage',{p_workspace:workspaceId,p_kind:'documents'}); check(error); if(!allowed) throw new HttpError(402,'Document limit reached. Upgrade your plan to add more.');
  const id=crypto.randomUUID(); const path=file?`${workspaceId}/${id}.${file.name.split('.').pop()?.toLowerCase()}`:null;
  if(file&&path) check((await db.storage.from('knowledge').upload(path,file,{contentType:file.type||'application/octet-stream'})).error);
  check((await db.from('documents').insert({id,workspace_id:workspaceId,name:file?.name.slice(0,180)||new URL(url!).hostname,storage_path:path,source_url:url})).error);
  check((await db.from('ingestion_jobs').insert({document_id:id,workspace_id:workspaceId})).error);
  after(()=>ingest(id)); return Response.json({id,status:'pending'},{status:202});
});
export const PATCH=api(async(req)=>{const {db,workspaceId}=await context(); const {id}=z.object({id:z.uuid()}).parse(await json(req)); const {data,error}=await db.from('documents').select('id').eq('id',id).eq('workspace_id',workspaceId).single(); check(error); if(!data) throw new HttpError(404,'Document not found.'); after(()=>ingest(id)); return Response.json({ok:true});});
export const DELETE=api(async(req)=>{const {db,workspaceId}=await context(); const {id}=z.object({id:z.uuid()}).parse(await json(req)); const {data,error}=await db.from('documents').select('storage_path,status').eq('id',id).eq('workspace_id',workspaceId).single(); check(error); if(!data) throw new HttpError(404,'Document not found.'); if(['pending','processing'].includes(data.status)) throw new HttpError(409,'Wait for processing to finish before deleting.'); if(data.storage_path) check((await db.storage.from('knowledge').remove([data.storage_path])).error); check((await db.from('documents').delete().eq('id',id).eq('workspace_id',workspaceId)).error); return Response.json({ok:true});});
