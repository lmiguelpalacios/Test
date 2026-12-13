# Übungsunternehmen — Nordlicht Handels GmbH

Professionelle Webanwendung für ein virtuelles Übungsunternehmen (kaufmännische Ausbildung).  
Aktueller Stand: Frontend-Grundgerüst mit Dashboard (Demo-Daten) und navigierbaren Platzhalter-Bereichen.

## Stack

- React + Vite + TypeScript
- Lucide React (Icons)
- React Router (Navigation)
- npm

## Start

```bash
npm install
npm run dev
```

Ohne `VITE_SUPABASE_*` startet die App im **lokalen Demo-Modus** (localStorage). Optionaler Online-Modus nur gegen `nordlicht-handels`: `.env.example` → URL + anon. Preview auf Cloudflare Pages bleibt Demo und darf weder handels noch ein anderes Backend erreichen. Details: `docs/supabase-integration-progress.md`, Hosting: `docs/supabase-hosting-cloudflare-pages.md`.

Produktion / Cloudflare Pages–tauglicher Build:

```bash
npm run build
npm run build:preview   # Demo-Build ohne VITE_SUPABASE_*
npm run preview
```

Typecheck / Tests:

```bash
npm run typecheck
npm test
```

### Buchhaltung, Verkauf, Einkauf, Berichte, Lernmodus & Persistenz

- Dual-Mode: lokal Workspace-`localStorage` v5 **oder** Supabase (Auth/Org/RPC) — kein stiller Hybrid
- Verkauf / Einkauf / Berichte; online: Buchung/Zahlung über DEFINER-RPCs
- Lernmodus: Bewertung lokal/online; Übungsjournal-Übernahme online noch gesperrt
- Expliziter Workspace-Import-Wizard unter Einstellungen (Supabase/Owner); setzt `organizations.vat_enabled`
- Dashboard: Journal-Kennzahlen; YTD-Grafik bleibt separate Demo
- Abschluss üben: `/berichte/abschluss` aus dem Journal der Organisation, Fortschritt nur lokal. Lernmodus endet mit „Alles auf einmal“. Details: `docs/abschluss-training.md`


## Struktur

```
src/
  abschluss/    # Abschluss-Übungen und geführtes Training
  accounting/   # Journal, Persistenz, AccountingProvider
  components/   # UI (…, Berichte, Lernmodus)
  data/         # Demo-Daten inkl. Lernaufgaben
  learning/     # Bewertung Lernantworten
  layout/       # Sidebar, Topbar, App-Layout
  purchase/     # Einkaufslogik
  reports/      # Auswertung aus Journal/Belegen
  sales/        # Verkaufslogik
  pages/        # Seiten je Bereich
  types/        # TypeScript-Typen
supabase/       # Stub — nicht angebunden
```

## Bereiche

| Bereich        | Status                                      |
|----------------|---------------------------------------------|
| Dashboard      | Demo-Kennzahlen, Grafik, Aktivitäten        |
| Buchhaltung    | Übersicht, Kontenplan, Buchungserfassung    |
| Verkauf        | Kunden, Produkte, Rechnungen, Zahlungen     |
| Einkauf        | Lieferanten, Bestellungen, WE, ER, Zahlungen|
| Berichte       | SuSa, Kontenblatt, GuV, Bilanz, Abschluss üben |
| Lernmodus      | Aufgaben, Bewertung, Fortschritt (lokal)    |
| Einstellungen  | Platzhalter                                 |

Alle Demo-Daten sind in der UI klar gekennzeichnet. Es gibt keine echte Buchhaltung und keine Datenbank.

## Hinweise

- Lokal ohne Backend lauffähig (fehlende Vite-Env → localStorage-Demo)
- Cloudflare Pages Preview: Demo-Build, kein Supabase
- Cloudflare Pages Production: `VITE_SUPABASE_URL` + anon nur für `nordlicht-handels`
- Keine Secrets / `service_role` im Repo
- Hosting-Details: `docs/supabase-hosting-cloudflare-pages.md`
