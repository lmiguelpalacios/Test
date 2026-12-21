import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen } from 'lucide-react'
import {
  accountShortLabel,
  formatEuroFromCents,
  type Lernzettel,
} from '../../learning/lernzettel'

export function LernzettelSheet({
  sheet,
  showTitle = true,
}: {
  sheet: Lernzettel
  showTitle?: boolean
}) {
  const soll = sheet.example.lines.filter((line) => line.side === 'soll')
  const haben = sheet.example.lines.filter((line) => line.side === 'haben')

  return (
    <article className="lernzettel" aria-labelledby={`lernzettel-${sheet.id}`}>
      <header className="lernzettel-head">
        <p className="lernzettel-kicker">{sheet.kicker}</p>
        {showTitle ? (
          <h2 id={`lernzettel-${sheet.id}`} className="lernzettel-title">
            {sheet.title}
          </h2>
        ) : (
          <h2 id={`lernzettel-${sheet.id}`} className="visually-hidden">
            {sheet.title}
          </h2>
        )}
        {sheet.upcoming ? (
          <p className="lernzettel-upcoming">Überblick · Übungen folgen im nächsten Schritt</p>
        ) : null}
      </header>

      <section className="lernzettel-block lernzettel-merksatz">
        <h3>Kernaussage / Merksatz</h3>
        <p>{sheet.merksatz}</p>
      </section>

      <section className="lernzettel-block">
        <h3>Regeln und Buchungsschema</h3>
        <ul className="lernzettel-rules">
          {sheet.rules.map((rule) => (
            <li key={rule.title}>
              <p className="lernzettel-rule-title">{rule.title}</p>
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
              {rule.note ? <p className="lernzettel-note">{rule.note}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="lernzettel-block">
        <h3>Konkretes Beispiel</h3>
        <p className="lernzettel-example-prompt">{sheet.example.prompt}</p>
        <div className="lernzettel-booking" role="table" aria-label="Buchungssatz">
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
      </section>

      <section className="lernzettel-block lernzettel-pitfalls">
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
