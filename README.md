# DeskMind AI

A business signs up, uploads its documents, and gets an AI agent that answers customer questions from those documents. The agent is embedded on any website with one script tag.

Stack: Next.js 16 (App Router) + Tailwind 4 · Supabase (Postgres, Auth, Storage, pgvector) · OpenAI / Claude / Gemini · Stripe (test mode) · n8n (self-hosted).

---

## 1. Prerequisites

- Node.js 20+ and npm
- A Supabase account (free tier is fine)
- API keys: OpenAI (required — it is also used for embeddings), Anthropic and Gemini (optional, for model choice)
- A Stripe account in **test mode**
- n8n running on your VPS (for automations)

```bash
npm install
cp .env.example .env.local   # then fill in the values (section 3)
```

---

## 2. Create the database (Supabase)

1. Create a new project at supabase.com. Note the **Project URL**, **publishable (anon) key** and **service_role key** (Project Settings → API).
2. Apply the migration `supabase/migrations/202612210001_deskmind.sql`. Either:
   - **CLI (recommended):**
     ```bash
     npx supabase login
     npx supabase link --project-ref <your-project-ref>
     npx supabase db push
     ```
   - **Or** open SQL Editor in the Supabase dashboard, paste the whole file and run it.

The migration creates everything in one go:

| Table | Purpose |
|---|---|
| `profiles` | One row per user; `is_admin` flag for the admin panel |
| `workspaces`, `workspace_members` | Each business is a workspace; every record belongs to one |
| `agents` | Agent settings: name, welcome, tone, colour, logo, instructions, model, allowed domains |
| `documents`, `document_chunks` | Uploaded files/URLs and their text chunks with 1536-dim embeddings (pgvector) |
| `ingestion_jobs` | Retryable processing queue for uploads |
| `conversations`, `messages` | Chat history |
| `leads` | Name / email / phone captured in chat |
| `plans`, `subscriptions`, `usage_months` | Free / Starter / Pro limits, Stripe state, monthly counters |
| `webhook_events`, `automation_outbox` | Stripe idempotency and the n8n event queue |
| `rate_limits` | Per-minute widget rate limiting |

It also creates:
- a trigger that, on every signup, creates the profile, workspace, agent and subscription rows and queues a `user.signup` event for n8n;
- functions `reserve_usage`, `match_chunks` (vector search), `take_rate_limit`, `apply_subscription`;
- row-level security on every table, and a private `knowledge` storage bucket.

Plan limits (edit the `insert into public.plans` line to change): Free 100 messages / 5 docs, Starter 2,000 / 50, Pro 10,000 / 200.

### Auth settings (Supabase → Authentication)
- **URL Configuration:** Site URL = your app URL (`http://localhost:3000` locally, `https://ai.akramwebdev.com` on staging). Add `<app-url>/auth/callback` and `<app-url>/reset-password` to Redirect URLs.
- **Providers → Google:** enable it, paste the Client ID/Secret from Google Cloud Console (OAuth client, type "Web application"). In Google Cloud, the authorised redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.

---

## 3. Environment variables (`.env.local`)

| Variable | Where it comes from |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` or your staging URL |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API (server only, never expose) |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` | Provider dashboards. `*_MODEL` vars are optional overrides |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys (test mode, `sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | From the webhook endpoint or `stripe listen` (section 6) |
| `STRIPE_STARTER_PRICE_ID`, `STRIPE_PRO_PRICE_ID` | Price IDs of the two products you create (section 6) |
| `N8N_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET` | Your n8n webhook URL and a random secret you choose |
| `CRON_SECRET` | Any long random string; protects `/api/jobs` |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Login for the dental demo account (password ≥ 12 chars) |

Only `NEXT_PUBLIC_*` values reach the browser. All provider keys stay on the server.

---

## 4. Run locally

```bash
npm run dev          # http://localhost:3000
npm run typecheck
npm run build
```

Sign up at `/signup`. The trigger creates your workspace automatically; you land on `/dashboard`.

---

## 5. Admin panel

The admin panel is at `/dashboard/admin` (users, plan, usage, chat count). It is hidden unless your profile is an admin. After signing up once, run this in the Supabase SQL Editor:

```sql
update public.profiles set is_admin = true where email = 'you@example.com';
```

Reload the dashboard and the **Admin panel** item appears. The API (`/api/admin`) re-checks `is_admin` on every request.

---

## 6. Stripe (test mode)

1. Create two products, **Starter** and **Pro**, each with a monthly recurring price. Put their price IDs in `STRIPE_STARTER_PRICE_ID` / `STRIPE_PRO_PRICE_ID`.
2. Webhook endpoint: `<app-url>/api/stripe/webhook`, with events
   `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.
3. Locally, forward events with the Stripe CLI and use the secret it prints:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
4. Turn on the Customer Portal (Settings → Billing → Customer portal) so users can cancel.
5. Test cards: `4242 4242 4242 4242` succeeds, `4000 0000 0000 0341` attaches then fails on payment.

---

## 7. Background jobs and n8n

Document processing retries and all automation events go through `GET /api/jobs`, which must be called on a schedule with the header `Authorization: Bearer <CRON_SECRET>`.

On the VPS (every minute):
```cron
* * * * * curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://ai.akramwebdev.com/api/jobs > /dev/null
```
(On Vercel you can use a Vercel Cron instead; Vercel sends the same header automatically when `CRON_SECRET` is set.)

Each event is POSTed to `N8N_WEBHOOK_URL` as `{ id, type, data }` with headers `X-DeskMind-Signature` (HMAC-SHA256 of `timestamp + "." + body`), `X-DeskMind-Timestamp` and `Idempotency-Key`.

In n8n build **one** Webhook workflow → **Switch** on `{{$json.body.type}}`:

| `type` | Actions |
|---|---|
| `user.signup` | Google Sheets "Append row" + Slack message |
| `lead.created` | Slack message + Send Email |
| `payment.failed` | Slack alert |
| `payment.succeeded` | Send Email (payment success) |

Failed deliveries are retried with back-off (up to 12 attempts).

---

## 8. Demo content

```bash
npm run seed
```
Creates the dental demo account (`DEMO_EMAIL` / `DEMO_PASSWORD`), uploads the six files in `demo-documents/`, and adds sample chats and leads. A no-login preview of the dashboard is also at `/demo`, and the fictional clinic site with the live widget is at `/demo/dental`.

---

## 9. Embed the widget

Dashboard → **Install** shows the snippet for your agent:

```html
<script src="https://ai.akramwebdev.com/widget.js" data-agent="YOUR_AGENT_ID" defer></script>
```

- **Plain HTML:** paste before `</body>`. A test page is at `/embed-test.html`.
- **WordPress:** use a "Header & Footer scripts" plugin (e.g. WPCode) and paste it in the footer.
- **Shopify:** Online Store → Themes → Edit code → `theme.liquid`, paste before `</body>`.

Set **Allowed domains** in agent settings to restrict which sites can embed the widget.

---

## 10. Deploy

**Vercel:** import the repo, add every variable from section 3, deploy, then point `ai.akramwebdev.com` at it. Update the Supabase Site URL, Google redirect, and Stripe webhook URL to the staging domain.

**VPS:** `npm ci && npm run build && npm start` behind Nginx (or PM2). Nginx must set `X-Real-IP` to the client address, because the widget rate limit uses it.

---

## Project structure

```
app/
  page.tsx                 landing page
  login, signup, forgot-password, reset-password, auth/callback
  dashboard/[[...section]] dashboard: overview, knowledge, agent, conversations, leads, billing, install, admin
  demo/                    public demo dashboard + /demo/dental clinic page
  widget/                  chat UI loaded inside the widget iframe
  api/
    chat        RAG answer (rate limit → usage check → embed → match_chunks → model)
    documents   upload / URL import / delete
    agent       save agent settings
    leads       capture lead, CSV export
    dashboard   dashboard data
    billing     Stripe checkout + portal
    stripe/webhook
    admin       admin data (is_admin only)
    jobs        cron: ingestion retries + n8n outbox
components/      dashboard.tsx, chat.tsx, auth-form.tsx, widget-page.tsx
lib/
  ai.ts         embeddings + OpenAI / Claude / Gemini adapters (add a model = add one entry in `providers`)
  ingestion.ts  PDF/DOCX/TXT/URL text extraction, chunking, embeddings
  server.ts     Supabase clients, auth context, rate limit, event queue
  billing.ts    Stripe client and plan mapping
public/widget.js the one-line embed script
supabase/migrations/ database schema
scripts/seed-demo.mjs dental demo seeder
docs/           acceptance checklist, demo walkthrough, design handoff
```
