import { Link } from 'react-router-dom'
import { Plus, RotateCcw } from 'lucide-react'
import { useAccounting } from '../accounting/AccountingContext'
import { formatCents } from '../accounting/money'
import { DemoBanner } from '../components/DemoBanner'
import { PageHeader } from '../components/PageHeader'
import { JournalEntryCard } from '../components/buchhaltung/JournalEntryCard'

export function JournalPage() {
  const {
    entries,
    totals,
    periodLabel,
    persistSource,
    persistWarning,
    resetToDemo,
    isLocalDemoMode,
    capabilities,
  } = useAccounting()

  const persistLabel =
    persistSource === 'storage'
      ? 'aus Browser-Speicher'
      : persistSource === 'supabase'
        ? 'aus Supabase-Organisation'
        : persistSource === 'recovered-demo'
          ? 'Demo nach Wiederherstellung'
          : persistSource === 'empty'
            ? 'noch keine Org-Daten'
            : 'Demo-Daten'

  function handleReset() {
    if (!capabilities.resetDemo) {
      window.alert('Demo-Reset ist im Supabase-Modus deaktiviert.')
      return
    }
    const confirmed = window.confirm(
      'Übungsstand zurücksetzen?\n\nAlle im Browser gespeicherten Journal-, Verkaufs-, Einkaufs- und Lernfortschrittsdaten werden durch die ursprünglichen Demo-Daten ersetzt.',
    )
    if (confirmed) {
      resetToDemo()
    }
  }

  return (
    <div className="page-stack">
      <DemoBanner
        detail={
          persistWarning ??
          (isLocalDemoMode
            ? `Journal ${persistLabel} · Änderungen werden lokal im Browser gespeichert.`
            : `Journal ${persistLabel} · Buchungen/Zahlungen nur über freigeschaltete RPCs.`)
        }
      />
      <PageHeader
        title="Journal"
        subtitle={`${periodLabel} · ${totals.entryCount} Buchungen · Soll ${formatCents(totals.totalDebitCents)} · Haben ${formatCents(totals.totalCreditCents)}`}
        actions={
          <div className="page-actions-row">
            {capabilities.manualJournal ? (
              <Link to="/buchhaltung/neu" className="btn btn-primary">
                <Plus size={16} aria-hidden />
                Neue Buchung
              </Link>
            ) : null}
            <Link to="/konten" className="btn btn-secondary">
              Kontenplan
            </Link>
            {capabilities.resetDemo ? (
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} aria-hidden />
                Demo zurücksetzen
              </button>
            ) : null}
          </div>
        }
      />

      <section className="surface-block">
        <header className="surface-header">
          <h2 className="surface-title">Buchungssätze</h2>
          <span className="panel-badge">gemeinsame Datenquelle</span>
        </header>
        {entries.length === 0 ? (
          <p className="empty-state">Noch keine Buchungen im Journal.</p>
        ) : (
          <div className="journal-list">
            {entries.map((entry) => (
              <JournalEntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
