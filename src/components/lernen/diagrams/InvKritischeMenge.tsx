import { DiagramFrame, diagramFont } from './DiagramFrame'

const ORIGIN_X = 72
const ORIGIN_Y = 292
const PLOT_W = 500
const PLOT_H = 230
const X_MAX = 1000
const Y_MAX = 50000

function xPos(menge: number) {
  return ORIGIN_X + (menge / X_MAX) * PLOT_W
}

function yPos(euro: number) {
  return ORIGIN_Y - (euro / Y_MAX) * PLOT_H
}

const KF_A = 8000
const KV_A = 36
const KF_B = 20000
const KV_B = 16
const X_STAR = (KF_B - KF_A) / (KV_A - KV_B)
const Y_STAR = KF_A + KV_A * X_STAR

export function InvKritischeMenge() {
  const starX = xPos(X_STAR)
  const starY = yPos(Y_STAR)

  return (
    <DiagramFrame
      id="inv-kritische-menge"
      title="Kostenvergleich zweier Anlagen mit kritischer Menge"
      desc="Anlage A hat niedrigere Fixkosten und höhere variable Stückkosten, Anlage B umgekehrt. Die Kostenlinien schneiden sich bei der kritischen Menge x Stern. Links ist A vorteilhaft, rechts B."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="24" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Kritische Menge im Kostenvergleich
      </text>
      <text x="24" y="42" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        x* = (KfB − KfA) / (kvA − kvB) = 12.000 / 20 = 600 Stück
      </text>

      <rect x={ORIGIN_X} y={ORIGIN_Y - PLOT_H} width={starX - ORIGIN_X} height={PLOT_H} fill="var(--soll-soft)" opacity="0.55" />
      <rect x={starX} y={ORIGIN_Y - PLOT_H} width={ORIGIN_X + PLOT_W - starX} height={PLOT_H} fill="var(--accent-soft)" opacity="0.7" />

      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X + PLOT_W + 12} y2={ORIGIN_Y} stroke="var(--border-strong)" strokeWidth="1.5" />
      <line x1={ORIGIN_X} y1={ORIGIN_Y} x2={ORIGIN_X} y2={ORIGIN_Y - PLOT_H - 8} stroke="var(--border-strong)" strokeWidth="1.5" />

      <line
        x1={xPos(0)}
        y1={yPos(KF_A)}
        x2={xPos(X_MAX)}
        y2={yPos(KF_A + KV_A * X_MAX)}
        stroke="var(--soll)"
        strokeWidth="2.4"
      />
      <line
        x1={xPos(0)}
        y1={yPos(KF_B)}
        x2={xPos(X_MAX)}
        y2={yPos(KF_B + KV_B * X_MAX)}
        stroke="var(--accent)"
        strokeWidth="2.4"
      />

      <line x1={starX} y1={ORIGIN_Y} x2={starX} y2={starY} stroke="var(--text)" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx={starX} cy={starY} r="5.5" fill="var(--bg-elevated)" stroke="var(--text)" strokeWidth="2.2" />

      <text x={xPos(860)} y={yPos(KF_A + KV_A * 860) - 10} fill="var(--soll)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
        Anlage A
      </text>
      <text x={xPos(860)} y={yPos(KF_B + KV_B * 860) + 18} fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
        Anlage B
      </text>
      <text x={starX + 10} y={starY - 14} fill="var(--text)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        x* = 600
      </text>
      <text x={xPos(180)} y={yPos(46000)} fill="var(--soll)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        A vorteilhaft
      </text>
      <text x={xPos(700)} y={yPos(46000)} fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        B vorteilhaft
      </text>
      <text x={xPos(8)} y={yPos(KF_A) - 8} fill="var(--soll)" fontFamily={diagramFont} fontSize="11">
        KfA
      </text>
      <text x={xPos(8)} y={yPos(KF_B) - 8} fill="var(--accent)" fontFamily={diagramFont} fontSize="11">
        KfB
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
        Kosten
      </text>
      <text x={starX} y={ORIGIN_Y + 16} fill="var(--text)" fontFamily={diagramFont} fontSize="11" textAnchor="middle">
        600
      </text>
    </DiagramFrame>
  )
}
