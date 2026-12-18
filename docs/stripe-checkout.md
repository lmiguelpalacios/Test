# FiBuFlow — Stripe Checkout + Webhook (Test mode)

**Stand:** 2026-12-18 (Europe/Berlin)  
**Scope:** PR3 — Checkout (Flow one-time / Ultra subscription), Customer Portal, webhook → entitlements.  
**Account:** `acct_1UfQVHBOEVsCfpd5` (Test only).  
**Never:** live keys · secrets in git · `VITE_*` for secret/webhook/service_role · TrueFuel · handels apply without Miguel OK.

## Endpoints (Pages Functions)

Served next to the Vite SPA (`functions/api/stripe/*`):

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/api/stripe/config` | none | Availability probe (safe in demo) |
| `POST` | `/api/stripe/checkout` | Bearer Supabase JWT | Create Checkout Session → redirect URL |
| `POST` | `/api/stripe/portal` | Bearer Supabase JWT | Stripe Customer Portal session |
| `POST` | `/api/stripe/webhook` | Stripe-Signature | Verify + idempotent entitlement writes |

### Webhook URL (for Miguel / Stripe Dashboard)

After Preview or Production is live:

```text
https://<host>/api/stripe/webhook
```

Examples (replace with the real Preview/Production host):

- Preview branch: `https://cursor-stripe-checkout-573c.nordlicht-preview.pages.dev/api/stripe/webhook`
- Production domain (when Miguel allows): `https://fibuflow.cloud/api/stripe/webhook`

**Stripe Test → Developers → Webhooks → Add endpoint**

Events to send:

- `checkout.session.completed`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_failed`
- `charge.refunded`
- `checkout.session.expired`
- `payment_intent.payment_failed`

Copy the signing secret into `STRIPE_WEBHOOK_SECRET` (Pages secret / Worker secret — **not** `VITE_*`).

## Env vars (names only)

### Pages / Functions secrets (runtime — never `VITE_`)

| Name | Required | Purpose |
|------|----------|---------|
| `STRIPE_SECRET_KEY` | yes | Stripe **test** secret (`sk_test_…`). Live keys are rejected. |
| `STRIPE_WEBHOOK_SECRET` | yes | Webhook signing secret (`whsec_…`) |
| `SUPABASE_URL` | yes | `https://kicwytgtrdadrhhlfrnn.supabase.co` (handels) |
| `SUPABASE_ANON_KEY` | yes | JWT verify for Checkout/Portal |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Webhook writes to entitlements (server only) |
| `STRIPE_PUBLISHABLE_KEY` | optional | Exposed via `/api/stripe/config` |
| `STRIPE_PRICE_FLOW` | optional | Default `price_1UnqgYBOEVsCfpd5awpLMmhY` |
| `STRIPE_PRICE_ULTRA` | optional | Default `price_1UnqgsBOEVsCfpd5uILO3QGJ` |
| `APP_ORIGIN` | optional | Override success/cancel/return URLs |

### Vite / Pages build (client only)

| Name | Required | Purpose |
|------|----------|---------|
| `VITE_STRIPE_PUBLISHABLE_KEY` | optional | `pk_test_…` if client needs publishable; Checkout redirect works without it |

**Do not** set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` as `VITE_*`.

### Cursor App Secrets (optional bind for published apps)

Same names as the Functions secrets above. Legacy unbound Lite/Standard/Premium/Enterprise price names are **not** used — prefer `STRIPE_PRICE_FLOW` / `STRIPE_PRICE_ULTRA`.

## Behaviour

| Event / action | Entitlement effect |
|----------------|-------------------|
| Flow Checkout paid | Grant `flow`, `ends_at` null (lifetime), `source=stripe` |
| Ultra Checkout / subscription active | Grant/renew `ultra` with `ends_at` = period end |
| Ultra cancel / `customer.subscription.deleted` | **Revoke Ultra immediately**; Flow grants untouched |
| `invoice.payment_failed` | Revoke Ultra (test-mode clear signal) |
| `charge.refunded` | Revoke matching `source_ref` (Flow payment_intent / Ultra sub); also revoke+block referral Ultra tied to that purchase |
| Failed / expired checkout | No grant |
| First Flow grant / first Ultra grant (not renew) | If purchaser has a pending referral attribution → grant referrer 1 month Ultra (`source=referral`) |
| Ultra `renew` | Never triggers referral reward |

Idempotency: `stripe_webhook_events.event_id` unique insert (migration repo-only). Duplicate Stripe deliveries → no-op. Grants also skip when `source_ref` already active.

## Demo / Preview degrade

- Without secrets: `GET /api/stripe/config` → `{ available: false }`; Pläne CTAs stay disabled / Demo labels; **no crash**.
- If Functions are unreachable: client treats Checkout as unavailable.
- Local demo (`VITE_SUPABASE_*` unset): Checkout requires online auth → blocked with clear copy.

## DB (repo only)

Migration: `supabase/migrations/20261218130000_stripe_entitlements.sql`

- `stripe_customers` — user ↔ Stripe Customer
- `stripe_webhook_events` — event idempotency

Depends on PR2 `user_entitlements`. **Do not apply to handels without Miguel OK.**

## Wrangler / Pages note

`wrangler.json` is a **Pages** config (`pages_build_output_dir`). It must **not** include Workers-only keys like `assets` or `previews` — those fail the Pages CI validation step. Price IDs live in `vars` (non-secret) and/or code defaults.

## Local check

```bash
npm run typecheck
npm test
npm run build
npm run build:preview
# Optional API locally after build:
npx wrangler pages dev dist
```

## Products (reuse — do not duplicate)

See store doc `docs/fibuflow-stripe-test-products.md`:

- Flow: `price_1UnqgYBOEVsCfpd5awpLMmhY` / `prod_VpVhmFvWwR73zj`
- Ultra: `price_1UnqgsBOEVsCfpd5uILO3QGJ` / `prod_VpVi86kGf9QdzT`
