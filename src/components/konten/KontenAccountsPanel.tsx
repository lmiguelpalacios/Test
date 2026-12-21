import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import {
  KONTEN_CLASS_FILTERS,
  accountCategoryLabel,
  accountIncreaseHint,
  accountNote,
  filterKontenAccounts,
  isClosingAccount,
  kontenResultLabel,
  type KontenClassFilter,
} from '../../data/accountSearch'
import { LEARNING_CHART_NOTICE, chartOfAccounts } from '../../data/chart-of-accounts'

export function KontenAccountsPanel() {
  const [query, setQuery] = useState('')
  const [accountClass, setAccountClass] = useState<KontenClassFilter>('alle')

  const visible = useMemo(
    () => filterKontenAccounts(query, accountClass, chartOfAccounts),
    [query, accountClass],
  )

  return (
    <>
      <div className="demo-banner" role="note">
        <span>{LEARNING_CHART_NOTICE}</span>
      </div>

      <section className="konten-toolbar konten-table-toolbar" aria-label="Konten filtern">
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
          {KONTEN_CLASS_FILTERS.map((filter) => (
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

      {visible.length === 0 ? (
        <p className="empty-state">Keine Konten für diese Suche.</p>
      ) : (
        <section className="konten-table-panel" aria-label="Kontenliste">
          <header className="konten-table-header">
            <h2 className="konten-table-title">Schulkontenrahmen</h2>
            <span className="panel-badge">{kontenResultLabel(visible.length)}</span>
          </header>
          <p className="konten-table-scroll-hint">
            Seitlich scrollen für Kategorie, Zugang und T-Konto.
          </p>
          <div className="konten-table-scroll">
            <table className="konten-table">
              <caption className="visually-hidden">
                Konten des Schulkontenrahmens mit Nummer, Bezeichnung, Kategorie und
                Zugangsseite
              </caption>
              <thead>
                <tr>
                  <th scope="col">Konto-Nr.</th>
                  <th scope="col">Kontobezeichnung</th>
                  <th scope="col">Kategorie</th>
                  <th scope="col">Zugang / Mehrung</th>
                  <th scope="col">Hinweis</th>
                  <th scope="col">T-Konto</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((account) => {
                  const category = accountCategoryLabel(account)
                  const increase = accountIncreaseHint(account)
                  const closing = isClosingAccount(account.number)
                  return (
                    <tr key={account.number}>
                      <td>
                        <span className="account-number-pill">{account.number}</span>
                      </td>
                      <td className="konten-table-name">
                        <Link
                          to={`/berichte/kontenblatt/${account.number}`}
                          className="konten-table-name-link"
                        >
                          {account.name}
                        </Link>
                      </td>
                      <td>
                        <span
                          className={`konten-category-pill${
                            closing ? ' is-abschluss' : ` is-${account.type}`
                          }`}
                        >
                          {category}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`konten-increase${
                            increase === 'Soll'
                              ? ' is-soll'
                              : increase === 'Haben'
                                ? ' is-haben'
                                : ' is-abschluss'
                          }`}
                        >
                          {increase}
                        </span>
                      </td>
                      <td className="konten-table-note">{accountNote(account)}</td>
                      <td className="konten-table-action">
                        <Link
                          to={`/berichte/kontenblatt/${account.number}`}
                          className="text-link"
                          aria-label={`T-Konto ${account.number} ${account.name}`}
                        >
                          T-Konto
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}
