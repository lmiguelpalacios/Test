import { DiagramFrame, diagramFont } from './DiagramFrame'

const ORIGIN_X = 72
const ORIGIN_Y = 292
const PLOT_W = 500
const PLOT_H = 236
const X_MAX = 2400
const Y_MAX = 96000

function xPos(menge: number) {
  return ORIGIN_X + (menge / X_MAX) * PLOT_W
}

function yPos(euro: number) {
  return ORIGIN_Y - (euro / Y_MAX) * PLOT_H
}

const KF = 24000
const P = 40
const KV = 25
const XBEP = KF / (P - KV)
const YBEP = P * XBEP

export function KlrBreakEven() {
  const bepX = xPos(XBEP)
  const bepY = yPos(YBEP)
  const erloesEnd = yPos(P * X_MAX)
  const kostenEnd = yPos(KF + KV * X_MAX)
  const fixY = yPos(KF)

  return (
    <DiagramFrame
      id="klr-break-even"
      title="Break-even-Diagramm mit Erlösgerade, Fixkosten und Gesamtkosten"
      desc="Erlösgerade E(x) = 40x, Fixkosten 24.000 € und Gesamtkosten K(x) = 24.000 + 25x. Der Break-even-Point liegt bei 1.600 Stück und 64.000 €. Links davon Verlustzone, rechts Gewinnzone."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="24" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Break-even-Analyse
      </text>
      <text x="24" y="42" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Kf 24.000 € · p 40 € · kv 25 € · xBEP = 1.600 Stück
      </text>

      <polygon
        points={`${xPos(0)},${yPos(0)} ${bepX},${bepY} ${xPos(0)},${fixY}`}
        fill="var(--haben-soft)"
        opacity="0.9"
      />
      <polygon
        points={`${bepX},${bepY} ${xPos(X_MAX)},${erloesEnd} ${xPos(X_MAX)},${kostenEnd}`}
        fill="var(--success-soft)"
        opacity="0.95"
      />

      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X + PLOT_W + 12} y2={ORIGIN_Y} stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X} y2={ORIGIN_Y - PLOT_H - 8} stroke="var(--border-strong)" strokeWidth="1.5" />

      <line
        x1={xPos(0)}
        y1={fixY}
        x2={xPos(X_MAX)}
        y2={fixY}
        stroke="var(--text-muted)"
        strokeWidth="1.6"
        strokeDasharray="5 4"
      />
      <line
        x1={xPos(0)}
        y1={fixY}
        x2={xPos(X_MAX)}
        y2={kostenEnd}
        stroke="var(--soll)"
        strokeWidth="2.4"
      />
      <line
        x1={xPos(0)}
        y1={yPos(0)}
        x2={xPos(X_MAX)}
        y2={erloesEnd}
        stroke="var(--accent)"
        strokeWidth="2.4"
      />

      <line x1={bepX} y1={ORIGIN_Y} x2={bepX} y2={bepY} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="3 3" />
      <line x1={ORIGIN_X} y1={bepY} x2={bepX} y2={bepY} stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx={bepX} cy={bepY} r="5.5" fill="var(--bg-elevated)" stroke="var(--accent)" strokeWidth="2.4" />

      <text x={bepX - 12} y={bepY - 14} fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="700" textAnchor="end">
        Break-even-Point
      </text>
      <text x={xPos(2060)} y={yPos(P * 2060) + 18} fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
        Erlös E(x)
      </text>
      <text x={xPos(1760)} y={yPos(KF + KV * 1760) + 20} fill="var(--soll)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
        Gesamtkosten K(x)
      </text>
      <text x={xPos(80)} y={fixY - 8} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Fixkosten Kf
      </text>
      <text x={xPos(280)} y={yPos(12000)} fill="var(--haben)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Verlustzone
      </text>
      <text x={xPos(1680)} y={yPos(90000)} fill="var(--success)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Gewinnzone
      </text>

      <text x={ORIGIN_X + PLOT_W + 8} y={ORIGIN_Y + 18} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Menge x
      </text>
      <text
        x="18"
        y={ORIGIN_Y - PLOT_H / 2}
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="11"
        transform={`rotate(-90 18 ${ORIGIN_Y - PLOT_H / 2})`}
        textAnchor="middle"
      >
        Euro
      </text>
      <text x={bepX} y={ORIGIN_Y + 16} fill="var(--text)" fontFamily={diagramFont} fontSize="11" textAnchor="middle">
        1.600
      </text>
      <text x={ORIGIN_X - 8} y={bepY + 4} fill="var(--text)" fontFamily={diagramFont} fontSize="11" textAnchor="end">
        64.000
      </text>
      <text x={ORIGIN_X - 8} y={ORIGIN_Y + 4} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11" textAnchor="end">
        0
      </text>
    </DiagramFrame>
  )
}
