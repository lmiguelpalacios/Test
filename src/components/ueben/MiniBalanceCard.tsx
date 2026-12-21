import { formatEuroFromCents } from '../../learning/practiceNumbers'
import {
  accountLabel,
  type MiniBalanceSheet,
  type MiniIncomeStatement,
} from '../../learning/kennzahlenExercises'

function Lines({
  title,
  lines,
}: {
  title: string
  lines: { accountNumber: string; amountCents: number }[]
}) {
  const sum = lines.reduce((total, item) => total + item.amountCents, 0)
  return (
    <div className="mini-statement-col">
      <p className="mini-statement-side">{title}</p>
      {lines.map((item) => (
        <p key={`${title}-${item.accountNumber}`}>
          <span>{accountLabel(item.accountNumber)}</span>
          <span>{formatEuroFromCents(item.amountCents)} €</span>
        </p>
      ))}
      <p className="mini-statement-sum">
        <span>Summe</span>
        <span>{formatEuroFromCents(sum)} €</span>
      </p>
    </div>
  )
}

export function MiniBalanceCard({
  bilanz,
  guv,
}: {
  bilanz: MiniBalanceSheet
  guv?: MiniIncomeStatement
}) {
  return (
    <section className="mini-statement" aria-label="Mini-Bilanz und GuV">
      <div className="mini-statement-grid">
        <Lines title="Aktiva" lines={bilanz.aktiva} />
        <Lines title="Passiva" lines={bilanz.passiva} />
      </div>
      {guv ? (
        <div className="mini-statement-grid">
          <Lines title="Erträge" lines={guv.ertraege} />
          <Lines title="Aufwendungen" lines={guv.aufwendungen} />
        </div>
      ) : null}
      {guv ? (
        <p className="panel-note">
          Jahresüberschuss {formatEuroFromCents(guv.jahresueberschussCents)} € ·
          Umsatzerlöse {formatEuroFromCents(guv.umsatzCents)} € · Zinsaufwand{' '}
          {formatEuroFromCents(guv.zinsaufwandCents)} €
        </p>
      ) : null}
    </section>
  )
}
