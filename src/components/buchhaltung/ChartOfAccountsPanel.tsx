import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { useAccounting } from '../../accounting/AccountingContext'
import { formatCents } from '../../accounting/money'
import {
  ACCOUNT_CLASS_FILTERS,
  ACCOUNT_TYPE_SHORT_LABELS,
  filterAccounts,
  groupAccountsByType,
  type AccountClassFilter,
} from '../../data/accountSearch'
import { LEARNING_CHART_NOTICE, chartOfAccounts } from '../../data/chart-of-accounts'
import type { JournalEntry } from '../../types/accounting'

function accountActivity(entries: JournalEntry[], accountNumber: string) {
  let debitCents = 0
  let creditCents = 0
  for (const entry of entries) {
    for (const line of entry.lines) {
      if (line.accountNumber !== accountNumber) continue
      debitCents += line.debitCents
      creditCents += line.creditCents
    }
  }
  return {
    debitCents,
    creditCents,
    balanceCents: debitCents - creditCents,
  }
}

function formatSaldo(balanceCents: number): string {
  if (balanceCents === 0) return 'Saldo 0,00 €'
  const side = balanceCents > 0 ? 'Soll' : 'Haben'
  return `Saldo ${formatCents(Math.abs(balanceCents))} ${side}`
}

export function ChartOfAccountsPanel() {
  const { entries } = useAccounting()
  const [query, setQuery] = useState('')
  const [accountClass, setAccountClass] = useState<AccountClassFilter>('alle')

  const visible = useMemo(
    () => filterAccounts(query, { type: accountClass, accounts: chartOfAccounts }),
    [query, accountClass],
  )
  const groups = useMemo(() => groupAccountsByType(visible), [visible])

  return (
    <>
      <div className="demo-banner" role="note">
        <span>{LEARNING_CHART_NOTICE}</span>
      </div>

      <section className="konten-toolbar" aria-label="Konten filtern">
        <label className="konten-search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Kontonummer oder Name suchen"
            aria-label="Kontonummer oder Name suchen"
          />
        </label>
        <div className="filter-chips" role="group" aria-label="Kontenklasse">
          {ACCOUNT_CLASS_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className={`chip-button${accountClass === filter.id ? ' active' : ''}`}
              aria-pressed={accountClass === filter.id}
              onClick={() => setAccountClass(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </section>

      {groups.length === 0 ? (
        <p className="empty-state">Keine Konten für diese Suche.</p>
      ) : (
        <div className="konten-groups">
          {groups.map((group) => (
            <section key={group.type} className="konten-group">
              <header className="konten-group-header">
                <h2 className="konten-group-title">{group.label}</h2>
                <span className="panel-badge">{group.accounts.length} Konten</span>
              </header>
              <div className="konten-card-grid">
                {group.accounts.map((account) => {
                  const activity = accountActivity(entries, account.number)
                  return (
                    <article key={account.number} className="konten-card">
                      <div className="konten-card-top">
                        <span className="account-number-pill">{account.number}</span>
                        <span className={`konten-type-badge is-${account.type}`}>
                          {ACCOUNT_TYPE_SHORT_LABELS[account.type]}
                        </span>
                      </div>
                      <h3 className="konten-card-name">{account.name}</h3>
                      <p className="konten-card-group">{account.group}</p>
                      <dl className="konten-card-balances">
                        <div>
                          <dt>Soll</dt>
                          <dd>{formatCents(activity.debitCents)}</dd>
                        </div>
                        <div>
                          <dt>Haben</dt>
                          <dd>{formatCents(activity.creditCents)}</dd>
                        </div>
                        <div className="konten-card-saldo">
                          <dt>
                            {account.type === 'aufwand' || account.type === 'ertrag'
                              ? 'Saldo'
                              : 'Bestand'}
                          </dt>
                          <dd>{formatSaldo(activity.balanceCents)}</dd>
                        </div>
                      </dl>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
