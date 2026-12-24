import Stripe from 'stripe';
import { stripe } from '@/lib/billing';
import { adminDb, check, env } from '@/lib/server';
import { recordInvoice } from '@/lib/payments';
export async function POST(req:Request) {
  const client=stripe(); let event:Stripe.Event;
  try { event=client.webhooks.constructEvent(await req.text(),req.headers.get('stripe-signature')||'',env('STRIPE_WEBHOOK_SECRET')); } catch { return Response.json({error:'Invalid webhook signature.'},{status:400}); }
  if(event.livemode) return Response.json({error:'Test mode only.'},{status:400});
  try {
    let subscriptionId:string|undefined; let kind='';
    if(event.type.startsWith('customer.subscription.')) subscriptionId=(event.data.object as Stripe.Subscription).id;
    if(event.type==='checkout.session.completed') { const session=event.data.object as Stripe.Checkout.Session; subscriptionId=typeof session.subscription==='string'?session.subscription:session.subscription?.id; }
    if(event.type==='invoice.payment_failed'||event.type==='invoice.paid') { const invoice=event.data.object as Stripe.Invoice; const sub=invoice.parent?.subscription_details?.subscription; subscriptionId=typeof sub==='string'?sub:sub?.id; kind=event.type==='invoice.paid'?'payment.succeeded':'payment.failed'; }
    if(!subscriptionId) return Response.json({received:true});
    // Retrieve current state so an older delivery cannot blindly restore an obsolete plan.
    const sub=await client.subscriptions.retrieve(subscriptionId); const wid=sub.metadata.workspace_id;
    if(!wid) return Response.json({error:'Subscription is missing workspace metadata.'},{status:400});
    const price=sub.items.data[0]?.price.id; const plan=price===process.env.STRIPE_PRO_PRICE_ID?'pro':price===process.env.STRIPE_STARTER_PRICE_ID?'starter':'free';
    const customer=typeof sub.customer==='string'?sub.customer:sub.customer.id;
    const {error}=await adminDb().rpc('apply_subscription',{p_event:event.id,p_workspace:wid,p_customer:customer,p_subscription:sub.id,p_status:sub.status,p_plan:plan,p_cancel:sub.cancel_at_period_end,p_kind:kind,p_payload:{workspace_id:wid,customer_id:customer,subscription_id:sub.id,event_id:event.id}}); check(error);
    if(event.type==='invoice.paid'||event.type==='invoice.payment_failed') await recordInvoice(event.data.object as Stripe.Invoice,{failed:event.type==='invoice.payment_failed',workspaceId:wid});
    return Response.json({received:true});
  } catch { return Response.json({error:'Webhook processing failed; retry required.'},{status:500}); }
}
