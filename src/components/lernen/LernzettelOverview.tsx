import { Link } from 'react-router-dom'
import { LERNZETTEL, lernzettelPath } from '../../learning/lernzettel'

export function LernzettelOverview() {
  return (
    <section className="lernzettel-grid" aria-label="Lernzettel-Sammlung">
      {LERNZETTEL.map((sheet, index) => (
        <Link
          key={sheet.id}
          to={lernzettelPath(sheet.id)}
          className="topic-tile lernzettel-tile"
          style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
        >
          <div className="topic-tile-top">
            <span className="topic-index" aria-hidden>
              {String(index + 1).padStart(2, '0')}
            </span>
            <span className="topic-count">{sheet.kicker}</span>
          </div>
          <h2 className="topic-tile-title">{sheet.title}</h2>
          <p className="topic-tile-meta">{sheet.merksatz}</p>
          {sheet.upcoming ? (
            <p className="topic-tile-meta">Überblick · Übungen folgen</p>
          ) : (
            <p className="topic-tile-meta">Merksatz, Schema, Beispiel, Stolperfallen</p>
          )}
        </Link>
      ))}
    </section>
  )
}
