# FiBuFlow — Domain handoff (`fibuflow.cloud`)

**Product brand:** FiBuFlow  
**Purchased domain:** `fibuflow.cloud`  
**Hosting:** Cloudflare Pages project `nordlicht-preview` → current production https://nordlicht-preview.pages.dev  
**Backend (unchanged):** Supabase `nordlicht-handels` (`kicwytgtrdadrhhlfrnn`)

Agents do **not** change Cloudflare dashboard DNS/custom domains, Supabase Auth URLs, or deploy. Miguel completes the steps below.

---

## 1. Cloudflare Pages — custom domain

1. Open Cloudflare Dashboard → **Workers & Pages** → project **`nordlicht-preview`**.
2. Open **Custom domains**.
3. Add **`fibuflow.cloud`**.
4. Optionally add **`www.fibuflow.cloud`** if you want the www host as well.
5. Follow the on-screen verification / DNS instructions Cloudflare shows for this Pages project.

## 2. DNS (registrar or Cloudflare DNS)

Use exactly what Pages shows for the custom domain (it can differ for apex vs www):

- Often a **CNAME** of the hostname to **`nordlicht-preview.pages.dev`**, or
- Cloudflare-proxied records (orange cloud) as Pages instructs for apex.

Do not invent alternate targets; copy the values from the Pages custom-domain UI after step 1.

## 3. Supabase Auth (`nordlicht-handels`)

Project: **handels** ref `kicwytgtrdadrhhlfrnn`.

1. Supabase Dashboard → Authentication → URL configuration.
2. Set / keep **Site URL** appropriate for production (recommended once live: `https://fibuflow.cloud`).
3. Add **Redirect URLs** (allowlist):
   - `https://fibuflow.cloud/**`
   - `https://www.fibuflow.cloud/**` (only if www is used)
   - Keep existing `https://nordlicht-preview.pages.dev/**` until you retire the pages.dev entry point.
4. Do **not** add the Preview alias (`preview.nordlicht-preview.pages.dev`) to handels Auth — Preview stays demo.

## 4. Vite / public URL env (if present)

Vite bakes `VITE_*` at **build** time.

- Check Cloudflare Pages → `nordlicht-preview` → **Settings → Environment variables** (Production).
- If any public app URL / origin variable exists (e.g. site URL, `VITE_PUBLIC_*`, callback base), set it to `https://fibuflow.cloud`.
- Known optional label: `VITE_APP_LABEL` (app does not read it today) — cosmetic only.
- After changing Production env that affects the bundle, **rebuild/redeploy Production**.
- Leave Preview without `VITE_SUPABASE_*` (demo-only).

## Optional (cosmetic)

- Rename the Pages project from `nordlicht-preview` to something like `fibuflow` later. Not required for the domain to work; `*.pages.dev` hostname would change and Auth redirects would need a follow-up update.
- Supabase project id / ref **`nordlicht-handels` / `kicwytgtrdadrhhlfrnn` stay as-is** — product name FiBuFlow ≠ DB rename.

## Checklist

- [ ] Pages custom domain `fibuflow.cloud` (and www if wanted)
- [ ] DNS CNAME/apex as Pages shows → `nordlicht-preview.pages.dev` / CF proxy
- [ ] Supabase Auth Site URL + Redirect URLs for `https://fibuflow.cloud/**` (+ www)
- [ ] Any VITE/public URL Production env updated + Production rebuilt
- [ ] Optional later: rename Pages project
