-- Stripe payments (one row per invoice), shown in the admin panel.
create table if not exists public.payments (
  id text primary key,                         -- Stripe invoice id (in_...)
  workspace_id uuid references public.workspaces on delete set null,
  customer_id text,
  subscription_id text,
  customer_email text,
  plan text,
  amount int not null default 0,               -- smallest currency unit (cents)
  currency text not null default 'usd',
  status text not null,                        -- paid | failed | open | void | uncollectible | draft
  invoice_number text,
  invoice_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_created_idx on public.payments(created_at desc);
create index if not exists payments_workspace_idx on public.payments(workspace_id);
alter table public.payments enable row level security;
drop policy if exists member_read on public.payments;
create policy member_read on public.payments for select to authenticated using (public.is_member(workspace_id));
