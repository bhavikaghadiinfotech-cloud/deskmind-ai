import { api, context, check, HttpError } from '@/lib/server';
import { stripe } from '@/lib/billing';
import { recordInvoice } from '@/lib/payments';

async function requireAdmin() {
  const ctx = await context();
  const { data: profile } = await ctx.db.from('profiles').select('is_admin').eq('id', ctx.user.id).single();
  if (!profile?.is_admin) throw new HttpError(403, 'Administrator access is required.');
  return ctx;
}

export const GET = api(async () => {
  const { db } = await requireAdmin();
  const { data, error } = await db.from('workspaces').select('id,name,plan,workspace_members(user_id,profiles(email)),usage_months(month,messages,documents),conversations(count)').order('created_at', { ascending: false }).limit(500);
  check(error);
  const { data: payments, error: paymentsError } = await db.from('payments').select('id,workspace_id,customer_email,plan,amount,currency,status,invoice_number,invoice_url,paid_at,created_at,workspaces(name)').order('created_at', { ascending: false }).limit(500);
  check(paymentsError);
  return Response.json({ workspaces: data, payments });
});

// POST { action: "sync" } pulls existing invoices from Stripe for every DeskMind customer.
export const POST = api(async () => {
  const { db } = await requireAdmin();
  const { data: subs, error } = await db.from('subscriptions').select('workspace_id,customer_id').not('customer_id', 'is', null);
  check(error);
  const client = stripe();
  let synced = 0;
  for (const sub of subs || []) {
    for await (const invoice of client.invoices.list({ customer: sub.customer_id!, limit: 100 })) {
      if (invoice.status === 'draft') continue;
      await recordInvoice(invoice, { workspaceId: sub.workspace_id });
      synced++;
    }
  }
  return Response.json({ synced });
});
