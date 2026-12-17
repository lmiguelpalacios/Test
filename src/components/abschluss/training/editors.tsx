import { Plus, Trash2 } from 'lucide-react'
import { formatCents } from '../../../accounting/money'
import { chartOfAccounts, getAccountMap } from '../../../data/chart-of-accounts'
import type { JournalLine } from '../../../types/accounting'
import { CentsInput } from '../CentsInput'
import type { PhaseHints, TrainingLine } from '../../../abschluss/training/types'

const accounts = getAccountMap()

export function AccountField({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (value: string) => void
  label: string
}) {
  const name = accounts.get(value.trim())?.name
  return (
    <label className="form-field">
      <span>{label}</span>
      <input
        list="training-accounts"
        value={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
      />
      {name ? <span className="training-account-name">{name}</span> : null}
    </label>
  )
}

export function AccountList() {
  return (
    <datalist id="training-accounts">
      {chartOfAccounts.map((account) => (
        <option key={account.number} value={account.number}>
          {account.name}
        </option>
      ))}
    </datalist>
  )
}

function lineTotals(lines: TrainingLine[]) {
  let debit = 0
  let credit = 0
  for (const line of lines) {
    debit += line.debitCents
    credit += line.creditCents
  }
  return { debit, credit, balanced: debit > 0 && debit === credit }
}

export function LineEditor({
  lines,
  onChange,
}: {
  lines: TrainingLine[]
  onChange: (lines: TrainingLine[]) => void
}) {
  const update = (index: number, patch: Partial<TrainingLine>) => {
    onChange(lines.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)))
  }
  const totals = lineTotals(lines)

  return (
    <div className="booking-lines">
      <div className="booking-lines-scroll">
        <table className="booking-lines-table">
          <thead>
            <tr>
              <th scope="col" className="booking-lines-col-nr">
                Nr.
              </th>
              <th scope="col" className="booking-lines-col-account">
                Konto
              </th>
              <th scope="col" className="booking-lines-col-amount booking-lines-soll">
                Soll
              </th>
              <th scope="col" className="booking-lines-col-amount booking-lines-haben">
                Haben
              </th>
              <th scope="col" className="booking-lines-col-action">
                <span className="visually-hidden">Aktion</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const name = accounts.get(line.accountNumber.trim())?.name
              const side =
                line.debitCents > 0 ? 'soll' : line.creditCents > 0 ? 'haben' : null
              return (
                <tr
                  key={index}
                  className={
                    side === 'soll'
                      ? 'booking-line is-soll'
                      : side === 'haben'
                        ? 'booking-line is-haben'
                        : 'booking-line'
                  }
                >
                  <td className="booking-lines-col-nr">
                    <span className="booking-line-nr" aria-hidden>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </td>
                  <td className="booking-lines-col-account">
                    <div className="booking-account-cell">
                      <input
                        list="training-accounts"
                        className="booking-account-input"
                        value={line.accountNumber}
                        aria-label={`Konto Zeile ${index + 1}`}
                        placeholder="Nr."
                        onChange={(event) =>
                          update(index, { accountNumber: event.target.value })
                        }
                      />
                      <span className="booking-account-name" title={name}>
                        {name ?? 'Konto wählen'}
                      </span>
                    </div>
                  </td>
                  <td className="booking-lines-col-amount booking-lines-soll">
                    <CentsInput
                      aria-label={`Soll Zeile ${index + 1}`}
                      valueCents={line.debitCents}
                      allowNegative={false}
                      onChange={(debitCents) =>
                        update(index, {
                          debitCents,
                          creditCents: debitCents > 0 ? 0 : line.creditCents,
                        })
                      }
                    />
                  </td>
                  <td className="booking-lines-col-amount booking-lines-haben">
                    <CentsInput
                      aria-label={`Haben Zeile ${index + 1}`}
                      valueCents={line.creditCents}
                      allowNegative={false}
                      onChange={(creditCents) =>
                        update(index, {
                          creditCents,
                          debitCents: creditCents > 0 ? 0 : line.debitCents,
                        })
                      }
                    />
                  </td>
                  <td className="booking-lines-col-action">
                    <button
                      type="button"
                      className="booking-line-remove"
                      aria-label={`Zeile ${index + 1} entfernen`}
                      disabled={lines.length <= 2}
                      onClick={() =>
                        onChange(lines.filter((_, lineIndex) => lineIndex !== index))
                      }
                    >
                      <Trash2 size={16} aria-hidden />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="booking-lines-total-label">
                Summe
              </td>
              <td
                className={`booking-lines-col-amount booking-lines-soll booking-lines-total ${
                  totals.balanced ? 'is-balanced' : ''
                }`}
              >
                {formatCents(totals.debit)}
              </td>
              <td
                className={`booking-lines-col-amount booking-lines-haben booking-lines-total ${
                  totals.balanced ? 'is-balanced' : ''
                }`}
              >
                {formatCents(totals.credit)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="booking-lines-toolbar">
        <button
          type="button"
          className="btn btn-secondary booking-lines-add"
          onClick={() =>
            onChange([...lines, { accountNumber: '', debitCents: 0, creditCents: 0 }])
          }
        >
          <Plus size={16} aria-hidden />
          Zeile hinzufügen
        </button>
        <p
          className={`booking-lines-balance ${totals.balanced ? 'is-balanced' : ''}`}
          role="status"
        >
          {totals.debit === 0 && totals.credit === 0
            ? 'Noch keine Beträge'
            : totals.balanced
              ? 'Soll = Haben'
              : `Differenz ${formatCents(Math.abs(totals.debit - totals.credit))}`}
        </p>
      </div>
    </div>
  )
}

export function JournalLines({ lines }: { lines: JournalLine[] }) {
  return (
    <div className="booking-lines-scroll">
      <table className="booking-lines-table booking-lines-readonly">
        <thead>
          <tr>
            <th scope="col" className="booking-lines-col-nr">
              Nr.
            </th>
            <th scope="col" className="booking-lines-col-account">
              Konto
            </th>
            <th scope="col" className="booking-lines-col-amount booking-lines-soll">
              Soll
            </th>
            <th scope="col" className="booking-lines-col-amount booking-lines-haben">
              Haben
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr
              key={`${line.accountNumber}-${index}`}
              className={
                line.debitCents > 0
                  ? 'booking-line is-soll'
                  : line.creditCents > 0
                    ? 'booking-line is-haben'
                    : 'booking-line'
              }
            >
              <td className="booking-lines-col-nr">
                <span className="booking-line-nr">{String(index + 1).padStart(2, '0')}</span>
              </td>
              <td className="booking-lines-col-account">
                <div className="booking-account-cell is-readonly">
                  <span className="booking-account-number">{line.accountNumber}</span>
                  <span className="booking-account-name">
                    {accounts.get(line.accountNumber)?.name ?? ''}
                  </span>
                </div>
              </td>
              <td className="booking-lines-col-amount booking-lines-soll">
                {line.debitCents ? formatCents(line.debitCents) : '—'}
              </td>
              <td className="booking-lines-col-amount booking-lines-haben">
                {line.creditCents ? formatCents(line.creditCents) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HintBox({
  hints,
  stage,
  solution,
  onAdvance,
  onSolution,
  solutionAllowed,
}: {
  hints: PhaseHints
  stage: 0 | 1 | 2 | 3 | 4
  solution: string | null
  onAdvance: () => void
  onSolution: () => void
  solutionAllowed: boolean
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Hinweise</h2>
        <span className="panel-badge">Stufe {stage}/4</span>
      </div>
      {stage >= 1 ? <p>{hints.general}</p> : <p className="panel-note">Noch kein Hinweis. Die Musterlösung bleibt zu.</p>}
      {stage >= 2 ? <p>{hints.accountClass}</p> : null}
      {stage >= 3 ? <p>{hints.principle}</p> : null}
      {stage >= 4 && solution ? <p className="training-solution">{solution}</p> : null}
      <div className="page-actions-row">
        <button type="button" className="btn btn-secondary" onClick={onAdvance} disabled={stage >= 3}>
          Hinweis
        </button>
        <button type="button" className="btn btn-secondary" onClick={onSolution} disabled={!solutionAllowed && stage < 4}>
          Musterlösung
        </button>
      </div>
      {!solutionAllowed && stage < 4 ? (
        <p className="panel-note">
          Die Musterlösung öffnet nach einem Fehlversuch und dem Prinzip-Hinweis, oder wenn die Phase korrekt ist.
        </p>
      ) : null}
    </section>
  )
}
