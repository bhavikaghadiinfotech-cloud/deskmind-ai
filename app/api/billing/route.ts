import { z } from 'zod';
import { stripe, priceId } from '@/lib/billing';
import { api, context, check, env, HttpError, json } from '@/lib/server';
export const POST=api(async(req)=>{
  const {db,workspaceId,user}=await context(); const {action,plan}=z.object({action:z.enum(['checkout','portal']),plan:z.enum(['starter','pro']).optional()}).parse(await json(req));
  const client=stripe(); const origin=env('NEXT_PUBLIC_APP_URL');
  const checkoutPrice=action==='checkout'?priceId(plan||''):undefined;
  const {data:sub,error}=await db.from('subscriptions').select('*').eq('workspace_id',workspaceId).single(); check(error);
  let customer=sub?.customer_id;
  if(!customer) { const created=await client.customers.create({email:user.email,metadata:{workspace_id:workspaceId}},{idempotencyKey:`customer:${workspaceId}`}); customer=created.id; check((await db.from('subscriptions').update({customer_id:customer}).eq('workspace_id',workspaceId)).error); }
  if(action==='portal') { const session=await client.billingPortal.sessions.create({customer,return_url:origin+'/dashboard/billing'}); return Response.json({url:session.url}); }
  if(sub?.subscription_id && ['active','trialing','past_due'].includes(sub.status)) throw new HttpError(409,'Manage your existing subscription through the billing portal.');
  const session=await client.checkout.sessions.create({mode:'subscription',customer,line_items:[{price:checkoutPrice!,quantity:1}],client_reference_id:workspaceId,metadata:{workspace_id:workspaceId},subscription_data:{metadata:{workspace_id:workspaceId}},success_url:origin+'/dashboard/billing?checkout=success',cancel_url:origin+'/dashboard/billing?checkout=canceled'});
  return Response.json({url:session.url});
});
