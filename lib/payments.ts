import 'server-only';
import type Stripe from 'stripe';
import { adminDb, check } from './server';

function planFor(price: string | undefined) {
  if (price && price === process.env.STRIPE_PRO_PRICE_ID) return 'pro';
  if (price && price === process.env.STRIPE_STARTER_PRICE_ID) return 'starter';
  return null;
}

/** Save or update one Stripe invoice as a row in public.payments. */
export async function recordInvoice(invoice: Stripe.Invoice, opts: { failed?: boolean; workspaceId?: string } = {}) {
  if (!invoice.id) return;
  const db = adminDb();
  const customer = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || null;
  const details = invoice.parent?.subscription_details;
  const sub = details?.subscription;
  const subscriptionId = typeof sub === 'string' ? sub : sub?.id || null;
  let workspaceId = opts.workspaceId || details?.metadata?.workspace_id || null;
  if (!workspaceId && customer) {
    const { data } = await db.from('subscriptions').select('workspace_id').eq('customer_id', customer).maybeSingle();
    workspaceId = data?.workspace_id || null;
  }
  const price = invoice.lines?.data?.[0]?.pricing?.price_details?.price;
  const priceId = typeof price === 'string' ? price : price?.id;
  const paidAt = invoice.status_transitions?.paid_at;
  const status = invoice.status === 'paid' ? 'paid'
    : opts.failed || (invoice.status === 'open' && invoice.attempt_count > 0) ? 'failed'
    : invoice.status || 'open';
  const { error } = await db.from('payments').upsert({
    id: invoice.id,
    workspace_id: workspaceId,
    customer_id: customer,
    subscription_id: subscriptionId,
    customer_email: invoice.customer_email,
    plan: planFor(priceId),
    amount: invoice.status === 'paid' ? invoice.amount_paid : invoice.amount_due,
    currency: invoice.currency,
    status,
    invoice_number: invoice.number,
    invoice_url: invoice.hosted_invoice_url || null,
    paid_at: paidAt ? new Date(paidAt * 1000).toISOString() : null,
    created_at: new Date(invoice.created * 1000).toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  check(error);
}
