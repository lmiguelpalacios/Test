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
| `VITE_SUPABASE_URL` | Production; **and** Stripe Checkout Preview Online branch | `https://kicwytgtrdadrhhlfrnn.supabase.co` (handels only) |
| `VITE_SUPABASE_ANON_KEY` | same | handels **anon / publishable** only |
| `VITE_DATA_BACKEND` | optional | `supabase` when Online; omit/local for Demo |
| `VITE_STRIPE_PUBLISHABLE_KEY` | optional | `pk_test_…`; Checkout redirect works without it |

**Do not** set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` as `VITE_*`.

### Preview Online exception (Option B — this PR only)

Code allowlist in `src/build/previewDemoBuild.ts`: branch **`cursor/stripe-checkout-573c`** only.

- On Cloudflare Pages Git builds for that branch: Vite does **not** strip Supabase for the SPA (unlike other Preview branches).
- Build **requires** a public handels pair (host enforced). Resolution order:
  1. `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (same names as Production), or
  2. Preview Function secrets `SUPABASE_URL` + `SUPABASE_ANON_KEY` (anon only — never `SUPABASE_SERVICE_ROLE_KEY`).
- Vite **bakes** the resolved pair into `import.meta.env.VITE_*` so Online UI works even when Preview only has Function-named secrets.
- **Scope:** Production `VITE_*` does **not** apply to Preview builds — set Preview vars, or rely on Preview `SUPABASE_*`.
- All other Preview branches stay Demo. Production `main` unchanged.
- Local `npm run build:preview` (`NORDLICHT_PREVIEW_BUILD=1`) stays Demo.

#### Cloudflare Pages → Preview (names only) for this branch

| Name | Notes |
|------|--------|
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Preferred; mirror Production (handels host + anon) |
| or `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Already used by Functions — accepted as Online bake fallback |
| `VITE_DATA_BACKEND` | optional `supabase` |
| Never bake | `SUPABASE_SERVICE_ROLE_KEY`, Stripe secrets |

#### Supabase Auth redirects Miguel must add (handels project only)

In Supabase Dashboard → **nordlicht-handels** → Authentication → URL configuration:

| Setting | Exact value |
|---------|-------------|
| Additional Redirect URL | `https://cursor-stripe-checkout-573c.nordlicht-preview.pages.dev/**` |
| Additional Redirect URL (optional commit alias) | `https://*.nordlicht-preview.pages.dev/**` only if Miguel wants all commit Previews; prefer the branch URL above for least privilege |
| Site URL | keep Production `https://fibuflow.cloud` (do not switch Site URL to Preview) |

Also ensure Auth email redirects / `emailRedirectTo` from the app (`${origin}/`) work against that allowlist.

Never add TrueFuel or `nordlicht-security-review` URLs.

### Cursor App Secrets (optional bind for published apps)

Same names as the Functions secrets above. Legacy unbound Lite/Standard/Premium/Enterprise price names are **not** used — prefer `STRIPE_PRICE_FLOW` / `STRIPE_PRICE_ULTRA`.

## Behaviour

| Event / action | Entitlement effect |
|----------------|-------------------|
| Flow Checkout paid | Grant `flow`, `ends_at` null (lifetime), `source=stripe` |
| Ultra Checkout / subscription active | Grant/renew `ultra` with `ends_at` = period end |
| Ultra cancel (`cancel_at_period_end`, `canceled_at` while still `active`) or `customer.subscription.deleted` | **Revoke Ultra immediately**; Flow grants untouched |
| `invoice.payment_failed` | Revoke Ultra (test-mode clear signal) |
| `charge.refunded` | Revoke matching `source_ref` (Flow payment_intent / Ultra sub); also revoke+block referral Ultra tied to that purchase |
| Failed / expired checkout | No grant |
| First Flow grant / first Ultra grant (not renew) | If purchaser has a pending referral attribution → grant referrer 1 month Ultra (`source=referral`) |
| Ultra `renew` / portal cancel / `subscription.deleted` / `invoice.payment_failed` | Never triggers referral reward; cancel does not revoke an already granted referral Ultra |

Idempotency: `stripe_webhook_events.event_id` unique. Claim as `processing`; mark `processed` only after apply. Duplicate **processed** deliveries → no-op. Failed apply → `failed` + non-2xx so Stripe retries (reclaim). Grants also skip when `source_ref` already active (unique partial index). Invalid / conflicting user metadata → no grant. Unpaid checkout → no grant.

## Demo / Preview degrade

- Other Preview branches / local `build:preview`: SPA Demo; Checkout CTAs need Online login → blocked with clear copy.
- Without Function secrets: `GET /api/stripe/config` → `{ available: false }`; **no crash**.
- Stripe Checkout Preview Online branch: SPA can be Online when Preview `VITE_SUPABASE_*` set; Checkout still needs JWT; Functions keep JWT + test Stripe keys.

### Verification (Stripe Checkout Preview)

1. Preview SPA shows Online after login (not Demo banner for local-only).
2. `GET /api/stripe/config` → `available: true`.
3. `/plaene` → Flow/Ultra CTAs enabled when signed in.
4. Stripe test card Checkout completes; webhook hits Preview `/api/stripe/webhook`.

## DB (repo only — blocked on handels until Freigabe)

**Root cause of “payment ok, plan unchanged” (2026-12-18):** nordlicht-handels has **neither** PR2 nor PR3 Stripe tables (`user_entitlements`, `stripe_customers`, `stripe_webhook_events` all missing). Checkout + webhook mapping work; grants cannot persist. Webhook returns **503 `schema_missing`** until migrations are applied (Stripe retries; no false 200 ack).

Apply **in order** on handels only after Miguel OK:

1. `supabase/migrations/20261218120000_entitlements_v1.sql` — `user_entitlements`, Free opens, `get_effective_plan`
2. `supabase/migrations/20261218130000_stripe_entitlements.sql` — `stripe_customers`, `stripe_webhook_events`, `service_role` GRANTs on entitlements + Stripe tables

Order is mandatory: **A then B**. B grants `service_role` SELECT/INSERT/UPDATE on `user_entitlements` (created by A). Do not apply B first.

Then resend recent `checkout.session.completed` from Stripe Dashboard (Workbench → webhook `we_1Unyx1…`) or wait for automatic retries.

Findings: store `internal/pr3-webhook-entitlements.md`.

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
