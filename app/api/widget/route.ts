import { z } from 'zod';
import { api, adminDb, HttpError } from '@/lib/server';
export const GET=api(async(req)=>{const id=z.uuid().parse(new URL(req.url).searchParams.get('id')); const {data}=await adminDb().from('agents').select('id,name,welcome,color,logo_url,allowed_domains').eq('id',id).single(); if(!data) throw new HttpError(404,'Assistant not found.'); return Response.json(data);});
