# Nordlicht Schema v1 (lokal, gehärtet, nicht deployt)

**Stand:** 2026-10-12 · Branch `cursor/uebungsunternehmen-frontend-6a56` / PR #1  
**Status:** SQL nur im Repo. **Kein** Remote-Deploy. App unverändert (localStorage).  
**Security:** siehe `docs/supabase-security-audit.md` + `docs/supabase-security-remediation.md`

---

## Dateien

| Pfad | Inhalt |
|------|--------|
| `migrations/20261012120000_nordlicht_schema_v1.sql` | Schema, composite FKs, Triggers, Seeds, `create_organization` / `seed_organization_accounts` |
| `migrations/20261012120100_nordlicht_rls_v1.sql` | Helpers + RLS (Teacher least privilege) |
| `migrations/20261013140000_nordlicht_grants_v1.sql` | Least-privilege GRANTs (anon revoke; authenticated draft/master paths) |
| `migrations/20261013140100_nordlicht_booking_rpcs_v1.sql` | Echte Booking-RPCs + Revoke direkter Journal/Payment-Writes |
| `migrations/20261218120000_entitlements_v1.sql` | Migration A, **one-shot** (no IF NOT EXISTS): plans `free`\|`flow`\|`ultra`; `user_entitlements`, `free_catalog_opens`; RLS SELECT-own; `get_effective_plan` / `claim_free_catalog_task` — **repo only; no handels apply without Miguel OK** |
| `migrations/20261218130000_stripe_entitlements.sql` | Stripe bridge: `stripe_customers`, `stripe_webhook_events` (idempotency). Writes via service_role from Pages Function webhook — **repo only; no handels apply without Miguel OK** |
| `migrations/20261218140000_test_groups.sql` | Test cohorts: `test_groups`, `test_group_members`; RPCs create/assign/unassign/activate; activate grants Ultra 3 months via `user_entitlements` `source=test_group` (not Stripe). Re-assign after revoke un-revokes the same row. Flow lifetime independent — **repo only; no handels apply without Miguel OK** |
| `migrations/20261218150000_private_referral.sql` | Private referral: `referral_codes`, `referral_attributions`, `referral_audit_log`; 1 month Ultra (`source=referral`) on first Flow purchase or Ultra subscribe; no self-ref; no renew reward; refund revokes+blocks — **repo only; no handels apply without Miguel OK** |
| `sql/local_review/50_test_groups_grant_reassign.sql` | Local-only: assign → activate → remove → re-assign leaves exactly one active `test_group` Ultra grant; Stripe rows untouched |
| `tests/60_private_referral.sql` | Local-only: attribution, no self-referral, duplicate attribution idempotency, `source=referral` reward isolation, refund revoke + re-reward block, RLS/permission checks — **never handels** |
| `migrations/20261221020000_topic_suggestions.sql` | Paket 5: `topic_suggestions` + `submit_topic_suggestion` / admin list+triage RPCs; RLS own-read; **repo only; no handels apply without Miguel OK** |
| `tests/96_topic_suggestions.sql` | Local-only: anon/authenticated/admin privilege matrix, rate limits, RLS isolation — **never handels** |
| `migrations/20261223160000_admin_ultra_unlock.sql` | Individual Ultra (`source=admin_grant`) plus per-member `grant_ultra` on test groups. Existing members backfilled true. Old assign overloads dropped. **repo only; no handels apply without Miguel OK** |
| `tests/97_admin_ultra_unlock.sql` | Local-only: individual grant/revoke/re-grant, mixed group Ultra choice, backfill, source independence — **never handels** |
| `migrations/20261224120000_ultra_grant_notice.sql` | Ultra grant in-app notice seen-state + one-mail-per-unlock claim for `test_group` / `admin_grant`. Existing rows marked `skipped_legacy`. **repo only; no handels apply without Miguel OK** |
| `tests/98_ultra_grant_notice.sql` | Local-only: notice once/seen, own-grants-only mark, atomic mail claim, legacy skip, migration re-run — **never handels** |
| `sql/rpc_booking_stubs.sql` | Rest-Stubs (goods/learning/import); Kern-RPCs in Migration |
| `sql/security_checks.sql` | Prüfabfragen für isolierte Review-DB |
| Store-Spiegel | `/cursor/stores/self/docs/supabase-schema-v1.md` |
| Report | `docs/supabase-rpc-implementation-report.md` |

**Migrations-Entscheidung:** In-place gehärtet, weil v1 **nie** auf nordlicht-handels / TrueFuel / Prod angewendet wurde.

---

## Bootstrap & Rollen

- Org-Anlage **nur** über `create_organization(name, slug)` (atomar: Org + Owner + Seed).  
- Kein RLS-`NOT EXISTS`-Bootstrap mehr.  
- `can_write_org` = **owner | student** (Teacher schreibt keine Buchhaltung).  
- Teacher: Org lesen, Lernfortschritt Klasse lesen, Member `student|viewer` anlegen — **kein** Owner-Grant.  
- Viewer: read-only.

---

## Mandantentrennung

Composite FKs `(organization_id, …_id)` → `unique (organization_id, id)` auf Parents (Kunden, Produkte, Belege, Journal, …).

---

## Buchungsintegrität (DB)

| Regel | Mechanismus |
|-------|-------------|
| `gross = net + tax` | CHECK auf `journal_entries` |
| Soll = Haben | Deferred constraint trigger auf `journal_lines` |
| Doppelbuchung AR/ER | Unique partial index auf `document_journal_links`; `booked_at` nur via künftiger DEFINER-RPC (Client-UPDATE verlangt `booked_at is null`) |
| Gebuchte Lines | RLS + BEFORE-Trigger |
| Zahlung nur gebucht / kein Overpay | BEFORE-Trigger auf Payments |
| Sequenzen | Kein Client-UPDATE-Policy; RPC `next_document_number` (Stub) |

**Korrektur gebuchter Belege:** nicht vorgesehen in v1 — später explizite Storno-/Korrektur-RPC (dokumentiert in Remediation).

---

## Lager

Negativbestand **erlaubt** (wie Client heute). Kein Summen-Constraint vor erstem Write-Path. Entscheidung in Remediation festhalten; bei Bedarf später RPC `record_goods_receipt` / Verkauf.

---

## RPC-Plan (Stubs)

Authz in Stubs vorhanden; Bodies werfen `STUB`. Echte Implementierung = spätere Migration — nicht unüberlegt Stubs „fertig“ melden.

---

## Vor Review-DB (nicht Prod)

1. Nur isolierte DB / nordlicht-handels **ohne** echte Schülerdaten  
2. Migrationen manuell  
3. `sql/security_checks.sql` + Szenarien 2a–2l  
4. **Kein** automatisches Freigabe-Deploy aus diesem Schritt  
