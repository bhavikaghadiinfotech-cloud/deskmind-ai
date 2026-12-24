import { z } from 'zod';
import { api, context, check, json } from '@/lib/server';
const schema=z.object({name:z.string().trim().min(1).max(80),welcome:z.string().min(1).max(500),tone:z.enum(['friendly','formal']),color:z.string().regex(/^#[0-9a-f]{6}$/i),logo_url:z.union([z.literal(''),z.url().startsWith('https://')]),instructions:z.string().max(2000),provider:z.enum(['openai','claude','gemini']),allowed_domains:z.array(z.string().regex(/^https?:\/\/[^/]+$/)).max(20)});
export const PATCH=api(async(req)=>{const {db,workspaceId}=await context(); const values=schema.parse(await json(req)); check((await db.from('agents').update(values).eq('workspace_id',workspaceId)).error); return Response.json({ok:true});});
