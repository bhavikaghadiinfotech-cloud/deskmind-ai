import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
export async function proxy(req: NextRequest) {
  let response=NextResponse.next();
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(req.nextUrl.pathname==='/widget') {
    const id=req.nextUrl.searchParams.get('agent');
    if(id&&id!=='demo'&&url&&process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
      const {data,error}=await db.from('agents').select('allowed_domains').eq('id',id).single();
      if(error||!data)return new NextResponse('Assistant unavailable',{status:404});
      const domains=(data.allowed_domains as string[]).filter(d=>/^https?:\/\/[a-z0-9.:-]+$/i.test(d));
      response.headers.set('Content-Security-Policy',`frame-ancestors 'self' ${domains.length?domains.join(' '):'*'}`);
    }
    return response;
  }
  if(!url||!key)return NextResponse.redirect(new URL('/login',req.url));
  const db=createServerClient(url,key,{cookies:{getAll:()=>req.cookies.getAll(),setAll:values=>{values.forEach(({name,value})=>req.cookies.set(name,value));response=NextResponse.next({request:req});values.forEach(({name,value,options})=>response.cookies.set(name,value,options));}}});
  const {data:{user}}=await db.auth.getUser();
  if(!user)return NextResponse.redirect(new URL('/login',req.url));
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config={matcher:['/dashboard/:path*','/widget']};
