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
    persistWarning,
    resetToDemo,
    capabilities,
  } = useAccounting()

  function handleReset() {
    if (!capabilities.resetDemo) {
      window.alert('Zurücksetzen ist online nicht verfügbar.')
      return
    }
    const confirmed = window.confirm(
      'Übungsstand zurücksetzen?\n\nJournal, Verkauf, Einkauf und Lernfortschritt werden durch die Demo-Daten ersetzt.',
    )
    if (confirmed) {
      resetToDemo()
    }
  }

  return (
    <div className="page-stack">
      <DemoBanner detail={persistWarning} />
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
          <span className="panel-badge">Unternehmensjournal</span>
        </header>
        {entries.length === 0 ? (
          <p className="empty-state">
            Noch keine Buchungen im Journal. Hier erscheinen manuelle Buchungen
            sowie gebuchte Belege aus Verkauf und Einkauf — gelöste Übungen unter
            „Üben“ schreiben nicht automatisch ins Journal.
          </p>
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
