import { z } from 'zod';
import { api, adminDb, check, HttpError, json, rateLimit, event, context } from '@/lib/server';
import { csv } from '@/lib/utils';
export const POST=api(async(req)=>{
  const input=z.object({conversationId:z.uuid(),sessionToken:z.uuid(),name:z.string().trim().min(1).max(100),email:z.email().max(254),phone:z.string().max(30),consent:z.literal(true)}).parse(await json(req));
  await rateLimit(`lead:${input.conversationId}`,3); const db=adminDb();
  const {data:chat}=await db.from('conversations').select('id,workspace_id').eq('id',input.conversationId).eq('session_token',input.sessionToken).single(); if(!chat) throw new HttpError(403,'Invalid chat session.');
  const {data:lead,error}=await db.from('leads').upsert({workspace_id:chat.workspace_id,conversation_id:chat.id,name:input.name,email:input.email,phone:input.phone},{onConflict:'conversation_id,email'}).select('id,name,email,phone,workspace_id').single(); check(error);
  await event('lead.created',lead!,`lead:${lead!.id}`); return Response.json({ok:true});
});
export const GET=api(async()=>{const {db,workspaceId}=await context(); const {data,error}=await db.from('leads').select('name,email,phone,created_at').eq('workspace_id',workspaceId).order('created_at',{ascending:false}); check(error); return new Response(csv(['name','email','phone','created_at'],data||[]),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="deskmind-leads.csv"','Cache-Control':'no-store'}});});
