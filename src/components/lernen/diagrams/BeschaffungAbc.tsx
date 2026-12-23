import { DiagramFrame, diagramFont } from './DiagramFrame'

const ORIGIN_X = 72
const ORIGIN_Y = 292
const PLOT = 240

function xPos(share: number) {
  return ORIGIN_X + share * PLOT
}

function yPos(share: number) {
  return ORIGIN_Y - share * PLOT
}

export function BeschaffungAbc() {
  const aX = xPos(0.2)
  const aY = yPos(0.8)
  const bX = xPos(0.5)
  const bY = yPos(0.95)

  return (
    <DiagramFrame
      id="beschaffung-abc"
      title="ABC-Analyse mit Lorenzkurve"
      desc="Lorenzkurve der kumulierten Wertanteile über den kumulierten Mengenanteilen. A-Güter: etwa 20 Prozent der Menge und 80 Prozent des Werts. B-Güter: weitere 30 Prozent der Menge und 15 Prozent des Werts. C-Güter: 50 Prozent der Menge und 5 Prozent des Werts."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="24" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        ABC-Analyse / Lorenzkurve
      </text>
      <text x="24" y="42" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Kumulierter Wertanteil über kumuliertem Mengenanteil
      </text>

      <rect x={ORIGIN_X} y={yPos(1)} width={aX - ORIGIN_X} height={PLOT} fill="var(--accent-soft)" opacity="0.7" />
      <rect x={aX} y={yPos(1)} width={bX - aX} height={PLOT} fill="var(--soll-soft)" opacity="0.7" />
      <rect x={bX} y={yPos(1)} width={xPos(1) - bX} height={PLOT} fill="var(--bg-muted)" opacity="0.85" />

      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X + PLOT + 10} y2={ORIGIN_Y} stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X} y2={ORIGIN_Y - PLOT - 10} stroke="var(--border-strong)" strokeWidth="1.5" />
      <line
        x1={xPos(0)}
        y1={yPos(0)}
        x2={xPos(1)}
        y2={yPos(1)}
        stroke="var(--text-muted)"
        strokeWidth="1.3"
        strokeDasharray="5 4"
      />
      <polyline
        points={`${xPos(0)},${yPos(0)} ${aX},${aY} ${bX},${bY} ${xPos(1)},${yPos(1)}`}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.6"
      />
      <circle cx={aX} cy={aY} r="4" fill="var(--accent)" />
      <circle cx={bX} cy={bY} r="4" fill="var(--soll)" />

      <text x={xPos(0.08)} y={yPos(0.42)} fill="var(--accent)" fontFamily={diagramFont} fontSize="13" fontWeight="750">
        A
      </text>
      <text x={xPos(0.32)} y={yPos(0.42)} fill="var(--soll)" fontFamily={diagramFont} fontSize="13" fontWeight="750">
        B
      </text>
      <text x={xPos(0.72)} y={yPos(0.42)} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="13" fontWeight="750">
        C
      </text>

      <text x={ORIGIN_X + PLOT / 2} y={ORIGIN_Y + 28} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11" textAnchor="middle">
        kumulierte Menge
      </text>
      <text
        x="22"
        y={ORIGIN_Y - PLOT / 2}
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="11"
        transform={`rotate(-90 22 ${ORIGIN_Y - PLOT / 2})`}
        textAnchor="middle"
      >
        kumulierter Wert
      </text>
      <text x={aX} y={ORIGIN_Y + 16} fill="var(--text)" fontFamily={diagramFont} fontSize="10" textAnchor="middle">
        20 %
      </text>
      <text x={bX} y={ORIGIN_Y + 16} fill="var(--text)" fontFamily={diagramFont} fontSize="10" textAnchor="middle">
        50 %
      </text>
      <text x={ORIGIN_X - 8} y={aY + 4} fill="var(--text)" fontFamily={diagramFont} fontSize="10" textAnchor="end">
        80 %
      </text>
      <text x={ORIGIN_X - 8} y={bY + 4} fill="var(--text)" fontFamily={diagramFont} fontSize="10" textAnchor="end">
        95 %
      </text>

      <rect x="360" y="78" width="250" height="168" rx="10" fill="var(--bg-muted)" />
      <text x="376" y="104" fill="var(--text)" fontFamily={diagramFont} fontSize="13" fontWeight="700">
        Typische Zonen
      </text>
      <text x="376" y="130" fill="var(--accent)" fontFamily={diagramFont} fontSize="12">
        A: 20 % Menge · 80 % Wert
      </text>
      <text x="376" y="154" fill="var(--soll)" fontFamily={diagramFont} fontSize="12">
        B: 30 % Menge · 15 % Wert
      </text>
      <text x="376" y="178" fill="var(--text-secondary)" fontFamily={diagramFont} fontSize="12">
        C: 50 % Menge · 5 % Wert
      </text>
      <text x="376" y="210" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Gestrichelt: Gleichverteilung
      </text>
      <text x="376" y="228" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Kurve: tatsächliche Konzentration
      </text>
    </DiagramFrame>
  )
}
