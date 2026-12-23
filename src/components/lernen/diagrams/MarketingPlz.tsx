import { DiagramFrame, diagramFont } from './DiagramFrame'

const PHASES = ['Einführung', 'Wachstum', 'Reife', 'Sättigung', 'Degeneration'] as const

export function MarketingPlz() {
  return (
    <DiagramFrame
      id="marketing-plz"
      title="Produktlebenszyklus mit Umsatz- und Gewinnkurve"
      desc="Fünf Phasen: Einführung, Wachstum, Reife, Sättigung und Degeneration. Der Umsatz steigt bis zur Sättigung und fällt danach. Der Gewinn wird erst in der Wachstumsphase positiv, erreicht in der Reife den Höhepunkt und sinkt danach."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="24" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Produktlebenszyklus
      </text>
      <text x="24" y="42" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Umsatz und Gewinn über fünf Marktphasen
      </text>

      {PHASES.map((phase, index) => {
        const x = 72 + index * 104
        return (
          <g key={phase}>
            <rect
              x={x}
              y="56"
              width="104"
              height="236"
              fill={index % 2 === 0 ? 'var(--bg-muted)' : 'var(--bg-elevated)'}
              opacity="0.7"
            />
            <text
              x={x + 52}
              y="312"
              fill="var(--text)"
              fontFamily={diagramFont}
              fontSize="11"
              fontWeight="650"
              textAnchor="middle"
            >
              {phase}
            </text>
          </g>
        )
      })}

      <line x1="72" y1="292" x2="600" y2="292" stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1="72" y1="292" x2="72" y2="56" stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1="72" y1="210" x2="592" y2="210" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
      <text x="76" y="204" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="10">
        Gewinnschwelle
      </text>

      <path
        d="M72 286 C 120 278, 150 230, 176 188 S 250 108, 280 96 S 360 78, 384 86 S 460 118, 488 150 S 560 230, 592 268"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.6"
      />
      <path
        d="M72 274 C 118 282, 150 248, 176 214 S 250 150, 280 128 S 360 118, 384 136 S 460 176, 488 214 S 555 262, 592 284"
        fill="none"
        stroke="var(--soll)"
        strokeWidth="2.4"
      />

      <rect x="430" y="62" width="12" height="4" fill="var(--accent)" />
      <text x="448" y="68" fill="var(--text)" fontFamily={diagramFont} fontSize="11">
        Umsatz
      </text>
      <rect x="500" y="62" width="12" height="4" fill="var(--soll)" />
      <text x="518" y="68" fill="var(--text)" fontFamily={diagramFont} fontSize="11">
        Gewinn
      </text>

      <text x="18" y="180" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11" transform="rotate(-90 18 180)" textAnchor="middle">
        Wert
      </text>
      <text x="336" y="342" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11" textAnchor="middle">
        Zeit
      </text>
    </DiagramFrame>
  )
}
