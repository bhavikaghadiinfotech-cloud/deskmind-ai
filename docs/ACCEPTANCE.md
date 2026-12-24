# Acceptance checklist

## Local automated coverage
Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:unit` and `npm run test:e2e`.

## Live staging gate
- Apply migration to a dedicated Supabase project; create two users and confirm workspace data cannot cross tenant boundaries via both API and direct Supabase reads.
- Email signup, confirmation, login, logout, password recovery and Google OAuth complete on the deployed domain.
- PDF, DOCX and TXT upload, public HTTPS import, failure retry, scanned-PDF fallback, deletion and empty-knowledge behavior work.
- Each model produces sourced dental answers; unsupported questions produce no invented policy. Evaluate retrieved sources manually, including prompt injection in both document text and visitor messages.
- Reject oversized messages/uploads, private-network URLs, redirects, invalid sessions and malformed inputs. Check rate limiting behind the deployment's trusted reverse proxy.
- Run concurrent requests at quota boundaries; verify plan/message/document limits and UTC reset behavior.
- Lead consent, history search and CSV formula neutralization work. Test more than 200 conversations and 1,000 leads if replacing the demo's bounded dashboard query with pagination.
- Deliver n8n signup → Google Sheets/Slack, lead → Slack/email, failed payment → Slack, payment success → email. Re-deliver an event and verify receiver idempotency.
- Stripe test Checkout, portal cancellation, duplicate/out-of-order webhooks, failed payment and restoration after recovery update billing correctly.
- Embed on plain HTML and actual WordPress, including 390px viewport, keyboard navigation, logo and domain restrictions.
- Admin-only visibility and no service/API secrets in browser bundles.
- Run demo seed with private credentials; never use real patient information.

Deployment, real provider calls and third-party delivery are not established by a passing local build or by the public demo. Record evidence here as each staging check is completed.
