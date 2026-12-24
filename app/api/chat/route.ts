import { z } from 'zod';
import { api, adminDb, check, HttpError, json, rateLimit } from '@/lib/server';
import { embed, answer } from '@/lib/ai';
import type { Agent, Message } from '@/lib/types';
const schema=z.object({agentId:z.uuid(),question:z.string().trim().min(1).max(2000),conversationId:z.uuid().optional(),sessionToken:z.uuid().optional()});
export const maxDuration=60;
export const POST=api(async(req)=>{
  const input=schema.parse(await json(req)); const db=adminDb();
  // Use a trusted reverse proxy that replaces x-real-ip; never forward client-supplied values.
  const ip=req.headers.get('x-real-ip')||'shared';
  await rateLimit(`chat:${input.agentId}:${ip}`,20); await rateLimit(`agent:${input.agentId}`,100);
  const {data:agent,error}=await db.from('agents').select('*').eq('id',input.agentId).single(); if(error||!agent) throw new HttpError(404,'Assistant not found.');
  let conversationId=input.conversationId; let createdHere=false; let sessionToken=input.sessionToken; let history:Message[]=[];
  if(conversationId) {
    if(!sessionToken) throw new HttpError(403,'Invalid chat session.');
    const {data:conversation}=await db.from('conversations').select('id').eq('id',conversationId).eq('agent_id',input.agentId).eq('session_token',sessionToken).single();
    if(!conversation) throw new HttpError(403,'Invalid chat session.');
    const {data,error}=await db.from('messages').select('role,content').eq('conversation_id',conversationId).order('created_at',{ascending:false}).limit(10); check(error); history=(data||[]).reverse();
  }
  const {data:allowed,error:usageError}=await db.rpc('reserve_usage',{p_workspace:agent.workspace_id,p_kind:'messages'}); check(usageError);
  if(!allowed) throw new HttpError(402,'This assistant has reached its monthly message limit. The business needs to upgrade or wait for the next month.');
  try {
    if(!conversationId) { const {data,error}=await db.from('conversations').insert({workspace_id:agent.workspace_id,agent_id:agent.id,title:input.question.slice(0,100)}).select('id,session_token').single(); check(error); conversationId=data!.id; sessionToken=data!.session_token; createdHere=true; }
    const [vector]=await embed([input.question]);
    const {data:chunks,error:searchError}=await db.rpc('match_chunks',{p_workspace:agent.workspace_id,p_embedding:JSON.stringify(vector)}); check(searchError);
    if(!chunks?.length) console.warn(`No knowledge-base match for workspace ${agent.workspace_id}. Check that documents show "ready" and were embedded with the current EMBEDDING_PROVIDER.`);
    const result=await answer(agent as Agent,chunks||[],[...history,{role:'user',content:input.question}]);
    check((await db.from('messages').insert([{workspace_id:agent.workspace_id,conversation_id:conversationId,role:'user',content:input.question},{workspace_id:agent.workspace_id,conversation_id:conversationId,role:'assistant',content:result.answer,sources:result.sources,created_at:new Date(Date.now()+1).toISOString()}])).error);
    return Response.json({...result,conversationId,sessionToken});
  } catch(e) { console.error('Chat failed:', e instanceof Error ? e.message : e); await db.rpc('refund_message',{p_workspace:agent.workspace_id}); if(createdHere&&conversationId) await db.from('conversations').delete().eq('id',conversationId); throw e; }
});
