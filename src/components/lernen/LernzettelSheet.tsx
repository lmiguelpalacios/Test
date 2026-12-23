import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import {
  accountShortLabel,
  formatEuroFromCents,
  isBookingRule,
  isFormulaRule,
  type Lernzettel,
  type LernzettelBookingEntry,
  type LernzettelRule,
} from '../../learning/lernzettel'
import { DIAGRAM_CAPTIONS, DIAGRAMS } from './diagrams'

function RuleSchema({ rule }: { rule: LernzettelRule }) {
  if (isFormulaRule(rule)) {
    return (
      <div className="lernzettel-schema is-formula">
        <p>
          <span className="formula-tag numerator">Zähler</span>
          {rule.numerator}
        </p>
        <p>
          <span className="formula-tag denominator">Nenner</span>
          {rule.denominator}
        </p>
      </div>
    )
  }

  if (!isBookingRule(rule)) return null

  return (
    <div className="lernzettel-schema">
      <p>
        <span className="soll-haben-tag soll">Soll</span>
        {rule.soll}
      </p>
      <p>
        <span className="soll-haben-tag haben">Haben</span>
        {rule.haben}
      </p>
    </div>
  )
}

function BookingEntry({ entry }: { entry: LernzettelBookingEntry }) {
  const soll = entry.lines.filter((line) => line.side === 'soll')
  const haben = entry.lines.filter((line) => line.side === 'haben')

  return (
    <div className="lernzettel-entry">
      {entry.title ? <p className="lernzettel-entry-title">{entry.title}</p> : null}
      <div className="lernzettel-booking" role="table" aria-label={entry.title ?? 'Buchungssatz'}>
        <div className="lernzettel-booking-col">
          <p className="lernzettel-booking-side soll">Soll</p>
          {soll.map((line) => (
            <p key={`soll-${line.accountNumber}-${line.amountCents}`}>
              <span>{accountShortLabel(line.accountNumber)}</span>
              <span>{formatEuroFromCents(line.amountCents)} €</span>
            </p>
          ))}
        </div>
        <div className="lernzettel-booking-col">
          <p className="lernzettel-booking-side haben">Haben</p>
          {haben.map((line) => (
            <p key={`haben-${line.accountNumber}-${line.amountCents}`}>
              <span>{accountShortLabel(line.accountNumber)}</span>
              <span>{formatEuroFromCents(line.amountCents)} €</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  )
}

export function LernzettelSheet({
  sheet,
  showTitle = true,
}: {
  sheet: Lernzettel
  showTitle?: boolean
}) {
  const formulaOnly = sheet.rules.every(isFormulaRule)

  return (
    <article
      className="lernzettel"
      id={`lernzettel-${sheet.id}`}
      tabIndex={-1}
      aria-labelledby={`lernzettel-${sheet.id}-heading`}
    >
      <header className="lernzettel-head">
        <p className="lernzettel-kicker">{sheet.kicker}</p>
        {showTitle ? (
          <h2 id={`lernzettel-${sheet.id}-heading`} className="lernzettel-title">
            {sheet.title}
          </h2>
        ) : (
          <h2 id={`lernzettel-${sheet.id}-heading`} className="visually-hidden">
            {sheet.title}
          </h2>
        )}
        {sheet.upcoming ? (
          <p className="lernzettel-upcoming">Überblick · Übungen folgen im nächsten Schritt</p>
        ) : null}
      </header>

      <section
        className="lernzettel-block lernzettel-merksatz"
        id={`lernzettel-${sheet.id}-merksatz`}
        tabIndex={-1}
      >
        <h3>Kernaussage / Merksatz</h3>
        <p>{sheet.merksatz}</p>
      </section>

      {sheet.diagrams?.length ? (
        <section className="lernzettel-block lernzettel-diagrams">
          <h3>Schaubilder</h3>
          {sheet.diagrams.map((diagramId) => {
            const DiagramComponent = DIAGRAMS[diagramId]
            return (
              <figure
                key={diagramId}
                id={`diagram-${diagramId}`}
                className="lernzettel-diagram"
                tabIndex={-1}
              >
                <DiagramComponent />
                <figcaption>{DIAGRAM_CAPTIONS[diagramId]}</figcaption>
              </figure>
            )
          })}
        </section>
      ) : null}

      <section className="lernzettel-block">
        <h3>{formulaOnly ? 'Regeln und Formeln' : 'Regeln und Buchungsschema'}</h3>
        <ul className="lernzettel-rules">
          {sheet.rules.map((rule, index) => (
            <li key={rule.title} id={`rule-${sheet.id}-${index}`} tabIndex={-1}>
              <p className="lernzettel-rule-title">{rule.title}</p>
              <RuleSchema rule={rule} />
              {rule.note ? <p className="lernzettel-note">{rule.note}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="lernzettel-block" id={`lernzettel-${sheet.id}-beispiel`} tabIndex={-1}>
        <h3>Konkretes Beispiel</h3>
        <p className="lernzettel-example-prompt">{sheet.example.prompt}</p>
        <div className="lernzettel-entries">
          {sheet.example.entries.map((entry, index) => (
            <BookingEntry key={entry.title ?? `entry-${index}`} entry={entry} />
          ))}
        </div>
      </section>

      <section
        className="lernzettel-block lernzettel-pitfalls"
        id={`lernzettel-${sheet.id}-stolperfallen`}
        tabIndex={-1}
      >
        <h3>Typische Stolperfallen</h3>
        <ul>
          {sheet.pitfalls.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <div className="lernzettel-cta">
        <Link to={sheet.practicePath} className="btn btn-primary">
          <BookOpen size={16} aria-hidden />
          {sheet.practiceLabel}
          <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </article>
  )
}
