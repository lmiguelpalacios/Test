import { DiagramFrame, diagramFont } from './DiagramFrame'

export function AgOrganigramm() {
  return (
    <DiagramFrame
      id="ag-organigramm"
      title="Organigramm der Aktiengesellschaft mit Hauptversammlung, Aufsichtsrat und Vorstand"
      desc="Die Hauptversammlung wählt die Anteilseignervertreter im Aufsichtsrat (§ 101 AktG). Der Aufsichtsrat bestellt den Vorstand (§ 84 AktG) und überwacht ihn (§ 111 AktG). Der Vorstand leitet die Gesellschaft eigenverantwortlich (§ 76 AktG)."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Organe der Aktiengesellschaft
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Wahl, Bestellung und Leitung nach AktG
      </text>

      <rect x="170" y="64" width="300" height="64" rx="10" fill="var(--soll-soft)" stroke="var(--soll)" strokeWidth="1.6" />
      <text x="320" y="90" fill="var(--soll)" fontFamily={diagramFont} fontSize="16" fontWeight="750" textAnchor="middle">
        Hauptversammlung
      </text>
      <text x="320" y="112" fill="var(--text)" fontFamily={diagramFont} fontSize="12" textAnchor="middle">
        wählt Aufsichtsrat · § 101 AktG
      </text>

      <line x1="320" y1="128" x2="320" y2="156" stroke="var(--text-muted)" strokeWidth="1.6" />
      <polygon points="320,164 314,154 326,154" fill="var(--text-muted)" />
      <text x="332" y="150" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        wählt
      </text>

      <rect x="170" y="168" width="300" height="64" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.6" />
      <text x="320" y="194" fill="var(--accent)" fontFamily={diagramFont} fontSize="16" fontWeight="750" textAnchor="middle">
        Aufsichtsrat
      </text>
      <text x="320" y="216" fill="var(--text)" fontFamily={diagramFont} fontSize="12" textAnchor="middle">
        Überwachung · § 111 AktG
      </text>

      <line x1="320" y1="232" x2="320" y2="260" stroke="var(--text-muted)" strokeWidth="1.6" />
      <polygon points="320,268 314,258 326,258" fill="var(--text-muted)" />
      <text x="332" y="254" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        bestellt · § 84 AktG
      </text>

      <rect x="170" y="272" width="300" height="64" rx="10" fill="var(--bg-muted)" stroke="var(--border-strong)" strokeWidth="1.6" />
      <text x="320" y="298" fill="var(--text)" fontFamily={diagramFont} fontSize="16" fontWeight="750" textAnchor="middle">
        Vorstand
      </text>
      <text x="320" y="320" fill="var(--text)" fontFamily={diagramFont} fontSize="12" textAnchor="middle">
        Leitung · § 76 AktG
      </text>
    </DiagramFrame>
  )
}
