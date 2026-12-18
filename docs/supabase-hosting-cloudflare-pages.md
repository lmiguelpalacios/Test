# Hosting — Cloudflare Pages

**Stand:** 2026-12-17  
**Product:** FiBuFlow (user-facing brand).  
**Scope:** Vite SPA on Cloudflare Pages project `nordlicht-preview`. Production uses **nordlicht-handels** only. Preview and local default stay **demo** (no Supabase). Custom domain handoff: `docs/fibuflow-domain.md`.

The retired Supabase project `nordlicht-security-review` (ref `tbxdoapspjhabcsxgllx`) must not be used. Do not point Preview, Production, local online mode, or any script at it. Miguel deletes that project himself later; agents must not pause, restore, or delete it.

TrueFuel (`ipblsxncnwyizdxudtrc`) is never a FiBuFlow / handels target.

---

## Projects

| Surface | URL | Backend |
|---------|-----|---------|
| Production | https://nordlicht-preview.pages.dev | `nordlicht-handels` (`kicwytgtrdadrhhlfrnn`) URL + **anon** baked at build |
| Custom domain (planned) | https://fibuflow.cloud | same Production build / handels Auth redirects — see `docs/fibuflow-domain.md` |
| Preview alias | https://preview.nordlicht-preview.pages.dev | **Demo** — no `VITE_SUPABASE_*`. Must not connect to handels or the retired review project |
| Local `npm run dev` | http://localhost:5173 | Missing Vite env → localStorage demo |

Vite inlines `VITE_*` at **build** time. Changing Pages env vars does nothing until the matching environment is rebuilt.

---

## Build

| Setting | Production | Preview |
|---------|------------|---------|
| Framework preset | Vite | Vite |
| Build command | `npm run build` | `npm run build:preview` if uploading by hand. Git/Pages preview builds may keep `npm run build`; the Vite config strips Supabase env when `CF_PAGES=1` and `CF_PAGES_BRANCH` is not `main` |
| Output directory | `dist` | `dist` |
| Node | 20+ | 20+ |
| SPA | `public/_redirects`: `/*    /index.html   200` | same |

`npm run build` with handels URL + anon is the production-style build. It refuses a `VITE_SUPABASE_URL` whose host is not `kicwytgtrdadrhhlfrnn.supabase.co`.

`npm run build:preview` always omits Supabase URL/anon and forces `VITE_DATA_BACKEND=local`.

Pages production branch is currently `main`. Direct uploads have used `--branch main` for Production and `--branch preview` for the Preview alias.

---

## Stripe Functions secrets (Pages — runtime)

Checkout / Portal / webhook live under `/api/stripe/*` (see `docs/stripe-checkout.md`). Bind as **Pages secrets** (Production; Preview only if Miguel wants test charges on Preview):

`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, optional `STRIPE_PUBLISHABLE_KEY`, `STRIPE_PRICE_FLOW`, `STRIPE_PRICE_ULTRA`, `APP_ORIGIN`.

Never put those on `VITE_*`. Preview without them must stay demo-safe (config → `available: false`).

## Environment variables (Pages)

**Never** set `service_role` as a `VITE_*` build var. `SUPABASE_SERVICE_ROLE_KEY` is allowed only as a **Pages Function / Worker secret** for the Stripe webhook.

### Production (keep)

| Name | Value |
|------|--------|
| `VITE_SUPABASE_URL` | `https://kicwytgtrdadrhhlfrnn.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | handels **anon / publishable** only |
| `VITE_DATA_BACKEND` | `supabase` |
| `VITE_APP_LABEL` | optional label; the app does not read it |

### Preview (default: demo)

**Default:** all Preview branches stay Demo. Vite strips `VITE_SUPABASE_*` when `CF_PAGES=1` and branch ≠ `main` — **except** the allowlisted Stripe Checkout Preview branch `cursor/stripe-checkout-573c` (see `src/build/previewDemoBuild.ts` + `docs/stripe-checkout.md`).

For **all other** Preview branches / the `preview` alias: must **not** rely on handels or retired-review credentials for the SPA. Prefer clearing leftover wrong Preview `VITE_*` so non-allowlisted builds stay demo-safe.

### Preview Online exception (Stripe Checkout branch only)

Allowlisted branch `cursor/stripe-checkout-573c` bakes handels public config into the SPA. Prefer Preview `VITE_SUPABASE_*`; if those are absent, Vite falls back to Preview Function secrets `SUPABASE_URL` + `SUPABASE_ANON_KEY` (anon only). Production `VITE_*` does not apply to Preview builds.

For Git Preview deployments of **`cursor/stripe-checkout-573c` only**, Miguel sets Preview **build** vars (names only):

- `VITE_SUPABASE_URL` = handels (`kicwytgtrdadrhhlfrnn.supabase.co`)
- `VITE_SUPABASE_ANON_KEY` = handels anon (never `service_role`)
- optional `VITE_DATA_BACKEND=supabase`

Production env unchanged. Auth redirect allowlist: see `docs/stripe-checkout.md`.

---

## Manual dashboard steps (Miguel)

Agents in this change do **not** edit Cloudflare dashboard settings and do **not** deploy Production or Preview.

### Cloudflare Pages → `nordlicht-preview`

1. Open the Pages project **nordlicht-preview**.
2. **Settings → Environment variables → Preview**.
3. Delete `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Delete `VITE_DATA_BACKEND`, or set it to `local`.
5. Delete or rename `VITE_APP_LABEL` if it still mentions Review Backend.
6. Leave **Production** variables unchanged: handels URL + handels anon + `VITE_DATA_BACKEND=supabase`.
7. Rebuild Preview only, with no Supabase env:
   - Direct upload: `npm run build:preview`, then upload `dist` to the `preview` branch/alias.
   - Git builds: trigger a new Preview deployment after the Preview env vars are gone.
8. Confirm https://preview.nordlicht-preview.pages.dev JS contains neither handels nor the retired review ref, and shows local demo (no AuthGate).
9. Confirm Production https://nordlicht-preview.pages.dev still bakes handels only.

Do not change Production dashboard env while doing the Preview cleanup.

### Supabase

1. Treat `nordlicht-handels` (`kicwytgtrdadrhhlfrnn`, org `iwolvmzjskpgzuiddewn`) as the only FiBuFlow backend project (DB/project ids stay `nordlicht-*`).
2. Auth Site URL / Redirect URLs for handels: keep `https://nordlicht-preview.pages.dev`, and add `https://fibuflow.cloud` (and www if used) when the custom domain goes live — see `docs/fibuflow-domain.md`. Do **not** add the Preview alias to handels Auth redirects; Preview is demo and must not talk to handels.
3. Do not configure, migrate, pause, restore, or deploy anything on the retired review project.
4. When ready, Miguel deletes the retired review project himself in the Supabase dashboard.

---

## Local runbook

```bash
# Demo (default): do not create .env.local, or leave VITE_SUPABASE_* empty
npm install
npm run dev                  # http://localhost:5173
npm test
npm run typecheck
npm run build                # production-style; set handels env only if baking online mode
npm run build:preview        # preview-style demo build
npm run preview
```

Optional local online mode: copy `.env.example` to `.env.local` and fill **handels** URL + anon only.

### Mode matrix

| Env | Behavior |
|-----|----------|
| No `VITE_SUPABASE_*` | Local/Preview demo; Workspace localStorage; no AuthGate |
| Handels URL + anon | Production / local online mode; AuthGate → org → RPC/table adapter |
| `VITE_DATA_BACKEND=local` with keys present | Force local demo (no hybrid writes) |
| Preview build | Always demo, even if Pages Preview env still has leftover keys |
