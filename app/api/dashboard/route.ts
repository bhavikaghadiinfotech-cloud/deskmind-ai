import { api, context, check } from '@/lib/server';
export const GET=api(async()=>{
  const {db,workspaceId,user}=await context();
  const month=new Date().toISOString().slice(0,7)+'-01';
  const results=await Promise.all([
    db.from('workspaces').select('*').eq('id',workspaceId).single(), db.from('agents').select('*').eq('workspace_id',workspaceId).single(),
    db.from('documents').select('id,name,status,source_url,created_at,error,chunk_count').eq('workspace_id',workspaceId).order('created_at',{ascending:false}),
    db.from('conversations').select('id,title,created_at,messages(role,content,sources,created_at)').eq('workspace_id',workspaceId).order('created_at',{ascending:false}).limit(200),
    db.from('leads').select('id,name,email,phone,created_at').eq('workspace_id',workspaceId).order('created_at',{ascending:false}).limit(1000),
    db.from('usage_months').select('messages,documents').eq('workspace_id',workspaceId).eq('month',month).maybeSingle(),
    db.from('subscriptions').select('status,cancel_at_period_end').eq('workspace_id',workspaceId).maybeSingle(),
    db.from('profiles').select('is_admin').eq('id',user.id).single(),
  ]); results.forEach(r=>check(r.error));
  const [workspace,agent,documents,conversations,leads,usage,subscription,profile]=results.map(r=>r.data);
  return Response.json({workspace,agent,documents,conversations,leads,usage:usage||{messages:0,documents:0},subscription,admin:(profile as {is_admin:boolean})?.is_admin});
});
