import { useMemo, useState } from 'react'
import { useAccounting } from '../../accounting/AccountingContext'
import { loadWorkspace } from '../../accounting/journalStore'
import { useOrg } from '../../auth/OrgContext'
import { useDataBackend } from '../../persistence/DataBackendContext'
import {
  hashWorkspacePayload,
  previewWorkspaceCounts,
} from '../../persistence/workspaceHash'

type Step = 'idle' | 'preview' | 'done'

const COUNT_LABELS: Record<string, string> = {
  journalEntries: 'Buchungen',
  customers: 'Kunden',
  products: 'Produkte',
  salesInvoices: 'Ausgangsrechnungen',
  salesPayments: 'Zahlungseingänge',
  suppliers: 'Lieferanten',
  purchaseOrders: 'Bestellungen',
  goodsReceipts: 'Wareneingänge',
  vendorInvoices: 'Eingangsrechnungen',
  vendorPayments: 'Zahlungsausgänge',
  stockMovements: 'Bestandsbewegungen',
  learningProgress: 'Lernfortschritt',
}

export function WorkspaceImportWizard() {
  const { reloadFromBackend, isLocalDemoMode } = useAccounting()
  const { refresh } = useOrg()
  const { mode, repository, capabilities } = useDataBackend()
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState<string | undefined>()
  const [info, setInfo] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [contentHash, setContentHash] = useState<string | undefined>()
  const [counts, setCounts] = useState<ReturnType<typeof previewWorkspaceCounts> | null>(
    null,
  )
  const [confirmed, setConfirmed] = useState(false)

  const available = mode === 'supabase' && capabilities.workspaceImport && repository

  const localPreview = useMemo(() => {
    if (typeof window === 'undefined') return null
    try {
      return loadWorkspace(window.localStorage)
    } catch {
      return null
    }
  }, [step])

  if (isLocalDemoMode || !available) {
    return (
      <div className="panel">
        <h2 className="panel-title">Übungsstand übernehmen</h2>
        <p className="panel-meta">
          Online und als Inhaber kannst du einen lokalen Übungsstand in deine Klasse
          übernehmen.
        </p>
      </div>
    )
  }

  const onPreview = async () => {
    setError(undefined)
    setInfo(undefined)
    setConfirmed(false)
    if (!localPreview) {
      setError('Kein lokaler Übungsstand gefunden.')
      return
    }
    const payload = {
      entries: localPreview.entries,
      sales: localPreview.sales,
      purchase: localPreview.purchase,
      learning: localPreview.learning,
    }
    const hash = await hashWorkspacePayload(payload)
    setContentHash(hash)
    setCounts(previewWorkspaceCounts(payload))
    setStep('preview')
  }

  const onConfirm = async () => {
    if (!repository?.importWorkspace || !contentHash || !localPreview || !confirmed) {
      setError('Bitte Vorschau bestätigen.')
      return
    }
    setBusy(true)
    setError(undefined)
    const result = await repository.importWorkspace({
      contentHash,
      sourceLabel: 'browser-localStorage-v5',
      workspace: {
        entries: localPreview.entries,
        sales: localPreview.sales,
        purchase: localPreview.purchase,
        learning: localPreview.learning,
        vatEnabled: localPreview.vatEnabled,
      },
    })
    setBusy(false)
    if (!result.ok) {
      setError(result.message)
      setStep('preview')
      return
    }
    if (result.alreadyImported) {
      setInfo('Dieser Stand wurde bereits übernommen — kein Doppelimport.')
    } else {
      setInfo('Import erfolgreich.')
    }
    await refresh()
    await reloadFromBackend()
    setStep('done')
  }

  return (
    <div className="panel import-wizard">
      <h2 className="panel-title">Lokalen Übungsstand übernehmen</h2>
      <p className="panel-meta">
        Zuerst Vorschau, dann Bestätigung. Der lokale Stand bleibt im Browser erhalten.
      </p>

      {step === 'idle' || step === 'done' ? (
        <button type="button" className="btn btn-primary" onClick={() => void onPreview()}>
          Vorschau laden
        </button>
      ) : null}

      {step === 'preview' && counts && contentHash ? (
        <div className="import-preview">
          <ul className="import-counts">
            {Object.entries(counts).map(([key, value]) => (
              <li key={key}>
                <strong>{COUNT_LABELS[key] ?? key}</strong>: {value}
              </li>
            ))}
          </ul>
          <label className="import-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            Ich bestätige den Import in die aktive Klasse (Inhaber).
          </label>
          <div className="auth-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!confirmed || busy}
              onClick={() => void onConfirm()}
            >
              {busy ? 'Import läuft…' : 'Import bestätigen'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => setStep('idle')}
            >
              Abbrechen
            </button>
          </div>
        </div>
      ) : null}

      {error ? <p className="auth-error">{error}</p> : null}
      {info ? <p className="auth-info">{info}</p> : null}
    </div>
  )
}
