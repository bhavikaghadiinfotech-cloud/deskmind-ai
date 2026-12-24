create extension if not exists vector with schema extensions;
create table public.profiles (id uuid primary key references auth.users on delete cascade, email text, is_admin boolean not null default false);
create table public.plans (id text primary key, message_limit int not null, document_limit int not null);
insert into public.plans values ('free',100,5),('starter',2000,50),('pro',10000,200);
create table public.workspaces (id uuid primary key default gen_random_uuid(), name text not null default 'My workspace', plan text not null default 'free' references public.plans, created_at timestamptz default now());
create table public.workspace_members (workspace_id uuid references public.workspaces on delete cascade, user_id uuid references auth.users on delete cascade, primary key(workspace_id,user_id));
alter table public.workspace_members add constraint member_profile foreign key(user_id) references public.profiles(id) on delete cascade;
create table public.agents (id uuid primary key default gen_random_uuid(), workspace_id uuid unique not null references public.workspaces on delete cascade, name text not null default 'My assistant', welcome text not null default 'Hello! How can I help you today?', tone text not null default 'friendly' check(tone in ('friendly','formal')), color text not null default '#635bff', logo_url text not null default '', instructions text not null default '', provider text not null default 'openai' check(provider in ('openai','claude','gemini')), allowed_domains text[] not null default '{}');
create table public.documents (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, name text not null, storage_path text, source_url text, status text not null default 'pending', error text, chunk_count int not null default 0, created_at timestamptz default now());
create table public.document_chunks (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, document_id uuid not null references public.documents on delete cascade, content text not null, embedding extensions.vector(1536) not null);
create index on public.document_chunks(workspace_id);
create table public.ingestion_jobs (id uuid primary key default gen_random_uuid(), document_id uuid unique not null references public.documents on delete cascade, workspace_id uuid not null references public.workspaces on delete cascade, status text not null default 'pending', attempts int not null default 0, locked_at timestamptz, created_at timestamptz default now());
create table public.conversations (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, agent_id uuid not null references public.agents on delete cascade, session_token uuid not null default gen_random_uuid(), title text not null, created_at timestamptz default now());
create table public.messages (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, conversation_id uuid not null references public.conversations on delete cascade, role text not null check(role in ('user','assistant')), content text not null, sources text[] default '{}', created_at timestamptz default now());
create index on public.messages(conversation_id,created_at);
create table public.leads (id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces on delete cascade, conversation_id uuid not null references public.conversations on delete cascade, name text not null, email text not null, phone text not null default '', consent_at timestamptz not null default now(), created_at timestamptz default now(), unique(conversation_id,email));
create table public.subscriptions (workspace_id uuid primary key references public.workspaces on delete cascade, customer_id text unique, subscription_id text unique, status text not null default 'none', cancel_at_period_end boolean not null default false);
create table public.usage_months (workspace_id uuid references public.workspaces on delete cascade, month date not null, messages int not null default 0, documents int not null default 0, primary key(workspace_id,month));
create table public.webhook_events (id text primary key, created_at timestamptz default now());
create table public.automation_outbox (id uuid primary key default gen_random_uuid(), event_key text unique not null, kind text not null, payload jsonb not null, attempts int not null default 0, delivered_at timestamptz, next_attempt_at timestamptz default now(), created_at timestamptz default now());
create table public.rate_limits (key text primary key, window_start timestamptz not null, count int not null);

create function public.is_member(wid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from workspace_members where workspace_id=wid and user_id=auth.uid()) $$;
create function public.provision_user() returns trigger language plpgsql security definer set search_path=public as $$
declare wid uuid;
begin
 insert into profiles(id,email) values(new.id,new.email);
 insert into workspaces(name) values(coalesce(nullif(left(new.raw_user_meta_data->>'business_name',100),''),'My workspace')) returning id into wid;
 insert into workspace_members values(wid,new.id);
 insert into agents(workspace_id) values(wid);
 insert into subscriptions(workspace_id) values(wid);
 insert into automation_outbox(event_key,kind,payload) values('signup:'||new.id,'user.signup',jsonb_build_object('user_id',new.id,'email',new.email,'workspace_id',wid));
 return new;
end $$;
create trigger on_user_created after insert on auth.users for each row execute function public.provision_user();

create function public.reserve_usage(p_workspace uuid,p_kind text) returns boolean language plpgsql security definer set search_path=public as $$
declare lim int; used int; current_month date := date_trunc('month',now() at time zone 'UTC')::date;
begin
 if p_kind not in ('messages','documents') then raise exception 'Invalid usage kind'; end if;
 perform 1 from workspaces where id=p_workspace for update;
 select case when p_kind='messages' then p.message_limit else p.document_limit end into lim from workspaces w join plans p on p.id=w.plan where w.id=p_workspace;
 if lim is null then return false; end if;
 insert into usage_months(workspace_id,month) values(p_workspace,current_month) on conflict do nothing;
 select case when p_kind='messages' then messages else documents end into used from usage_months where workspace_id=p_workspace and month=current_month;
 if used>=lim then return false; end if;
 if p_kind='documents' and (select count(*) from documents where workspace_id=p_workspace)>=lim then return false; end if;
 update usage_months set messages=messages+case when p_kind='messages' then 1 else 0 end,documents=documents+case when p_kind='documents' then 1 else 0 end where workspace_id=p_workspace and month=current_month;
 return true;
end $$;
create function public.refund_message(p_workspace uuid) returns void language sql security definer set search_path=public as $$ update usage_months set messages=greatest(0,messages-1) where workspace_id=p_workspace and month=date_trunc('month',now() at time zone 'UTC')::date $$;
create function public.take_rate_limit(p_key text,p_limit int) returns boolean language plpgsql security definer set search_path=public as $$
declare n int;
begin
 insert into rate_limits(key,window_start,count) values(p_key,date_trunc('minute',now()),1)
 on conflict(key) do update set count=case when rate_limits.window_start=date_trunc('minute',now()) then rate_limits.count+1 else 1 end,window_start=date_trunc('minute',now()) returning count into n;
 return n<=p_limit;
end $$;
create function public.match_chunks(p_workspace uuid,p_embedding extensions.vector(1536)) returns table(content text,document_name text,similarity double precision) language sql stable security definer set search_path=public,extensions as $$
 select c.content,d.name,1-(c.embedding <=> p_embedding) from document_chunks c join documents d on d.id=c.document_id where c.workspace_id=p_workspace and d.status='ready' and 1-(c.embedding <=> p_embedding)>0.25 order by c.embedding <=> p_embedding limit 6
$$;
create function public.claim_ingestion(p_document uuid) returns boolean language plpgsql security definer set search_path=public as $$
begin
 update ingestion_jobs set status='processing',locked_at=now(),attempts=attempts+1 where document_id=p_document and (status in ('pending','failed') or (status='processing' and locked_at<now()-interval '10 minutes')) and attempts<5;
 return found;
end $$;
create function public.apply_subscription(p_event text,p_workspace uuid,p_customer text,p_subscription text,p_status text,p_plan text,p_cancel boolean,p_kind text,p_payload jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
 insert into webhook_events(id) values(p_event) on conflict do nothing;
 if not found then return; end if;
 update workspaces set plan=case when p_status in ('active','trialing') then p_plan else 'free' end where id=p_workspace;
 insert into subscriptions(workspace_id,customer_id,subscription_id,status,cancel_at_period_end) values(p_workspace,p_customer,p_subscription,p_status,p_cancel) on conflict(workspace_id) do update set customer_id=excluded.customer_id,subscription_id=excluded.subscription_id,status=excluded.status,cancel_at_period_end=excluded.cancel_at_period_end;
 if p_kind<>'' then insert into automation_outbox(event_key,kind,payload) values(p_event,p_kind,p_payload) on conflict do nothing; end if;
end $$;

do $$ declare t text; begin
 foreach t in array array['profiles','plans','workspaces','workspace_members','agents','documents','document_chunks','ingestion_jobs','conversations','messages','leads','subscriptions','usage_months','webhook_events','automation_outbox','rate_limits'] loop
 execute format('alter table public.%I enable row level security',t);
 end loop;
 foreach t in array array['agents','documents','document_chunks','ingestion_jobs','conversations','messages','leads','subscriptions','usage_months'] loop
 execute format('create policy member_read on public.%I for select to authenticated using (public.is_member(workspace_id))',t);
 end loop;
end $$;
create policy profile_read on public.profiles for select to authenticated using(id=auth.uid());
create policy workspace_read on public.workspaces for select to authenticated using(public.is_member(id));
create policy membership_read on public.workspace_members for select to authenticated using(user_id=auth.uid());
create policy plan_read on public.plans for select to authenticated using(true);
revoke all on function public.provision_user() from public,anon,authenticated;
revoke all on function public.reserve_usage(uuid,text),public.refund_message(uuid),public.take_rate_limit(text,int),public.match_chunks(uuid,extensions.vector),public.claim_ingestion(uuid),public.apply_subscription(text,uuid,text,text,text,text,boolean,text,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_usage(uuid,text),public.refund_message(uuid),public.take_rate_limit(text,int),public.match_chunks(uuid,extensions.vector),public.claim_ingestion(uuid),public.apply_subscription(text,uuid,text,text,text,text,boolean,text,jsonb) to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('knowledge','knowledge',false,10485760) on conflict(id) do nothing;
-- Private originals are served only through authenticated server routes. No public Storage policy.
