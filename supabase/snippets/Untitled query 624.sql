drop table if exists public.rate_limits, public.automation_outbox, public.webhook_events,
  public.usage_months, public.subscriptions, public.leads, public.messages,
  public.conversations, public.ingestion_jobs, public.document_chunks, public.documents,
  public.agents, public.workspace_members, public.workspaces, public.plans,
  public.profiles cascade;

drop extension if exists vector cascade;
create extension vector with schema extensions;