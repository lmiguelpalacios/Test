import { useState } from 'react'
import { DiagramFrame, diagramFont } from './DiagramFrame'

type LoanKind = 'annuitaet' | 'abzahlung' | 'faelligkeit'

const K0 = 10000
const I = 0.1
const N = 4

function annuityPayment() {
  const factor = (1 + I) ** N
  return (K0 * I * factor) / (factor - 1)
}

function schedule(kind: LoanKind) {
  const rows: { year: number; zins: number; tilgung: number }[] = []
  let rest = K0
  const annuity = annuityPayment()

  for (let year = 1; year <= N; year += 1) {
    const zins = rest * I
    let tilgung = 0
    if (kind === 'annuitaet') {
      tilgung = year === N ? rest : annuity - zins
    } else if (kind === 'abzahlung') {
      tilgung = K0 / N
    } else {
      tilgung = year === N ? K0 : 0
    }
    rows.push({ year, zins, tilgung })
    rest -= tilgung
  }

  return rows
}

const LABELS: Record<LoanKind, string> = {
  annuitaet: 'Annuitätendarlehen',
  abzahlung: 'Abzahlungsdarlehen',
  faelligkeit: 'Fälligkeitsdarlehen',
}

const NOTES: Record<LoanKind, string> = {
  annuitaet: 'Konstante Annuität, steigende Tilgung, fallender Zins.',
  abzahlung: 'Konstante Tilgung, fallende Annuität und fallender Zins.',
  faelligkeit: 'Nur Zinsen während der Laufzeit, Tilgung am Ende.',
}

function euro(value: number) {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 0 })
}

export function FinDarlehensarten() {
  const [kind, setKind] = useState<LoanKind>('annuitaet')
  const rows = schedule(kind)
  const maxPay = Math.max(...rows.map((row) => row.zins + row.tilgung), 1)
  const plotBottom = 268
  const plotHeight = 168

  return (
    <div className="lernzettel-diagram-loan">
      <div className="lernzettel-diagram-toggle" role="group" aria-label="Darlehensart wählen">
        {(Object.keys(LABELS) as LoanKind[]).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={kind === option}
            onClick={() => setKind(option)}
          >
            {LABELS[option]}
          </button>
        ))}
      </div>
      <DiagramFrame
        id="fin-darlehensarten"
        title={`Vergleich der Darlehensart ${LABELS[kind]} über vier Jahre`}
        desc={`${LABELS[kind]} über 10.000 € zu 10 % für vier Jahre. Gestapelte Balken zeigen Zins und Tilgung je Jahr. ${NOTES[kind]}`}
        viewBox="0 0 640 340"
      >
        <rect x="0" y="0" width="640" height="340" fill="var(--bg-elevated)" />
        <text x="24" y="24" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
          {LABELS[kind]}
        </text>
        <text x="24" y="42" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
          10.000 € · 10 % · 4 Jahre · {NOTES[kind]}
        </text>

        <line x1="64" y1={plotBottom} x2="600" y2={plotBottom} stroke="var(--border-strong)" strokeWidth="1.5" />
        <line x1="64" y1={plotBottom} x2="64" y2={plotBottom - plotHeight - 8} stroke="var(--border-strong)" strokeWidth="1.5" />

        {rows.map((row, index) => {
          const x = 108 + index * 120
          const zinsH = (row.zins / maxPay) * plotHeight
          const tilgungH = (row.tilgung / maxPay) * plotHeight
          const zinsY = plotBottom - zinsH
          const tilgungY = zinsY - tilgungH
          return (
            <g key={row.year}>
              <rect x={x} y={zinsY} width="56" height={Math.max(zinsH, 0)} fill="var(--haben)" rx="3" />
              {tilgungH > 0 ? (
                <rect x={x} y={tilgungY} width="56" height={tilgungH} fill="var(--accent)" rx="3" />
              ) : null}
              <text x={x + 28} y={plotBottom + 18} fill="var(--text)" fontFamily={diagramFont} fontSize="12" textAnchor="middle">
                Jahr {row.year}
              </text>
              <text x={x + 28} y={tilgungY - 8} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="10" textAnchor="middle">
                {euro(row.zins + row.tilgung)} €
              </text>
            </g>
          )
        })}

        <rect x="64" y="308" width="12" height="12" rx="2" fill="var(--haben)" />
        <text x="82" y="318" fill="var(--text)" fontFamily={diagramFont} fontSize="12">
          Zins
        </text>
        <rect x="128" y="308" width="12" height="12" rx="2" fill="var(--accent)" />
        <text x="146" y="318" fill="var(--text)" fontFamily={diagramFont} fontSize="12">
          Tilgung
        </text>
        <text x="230" y="318" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
          Annuität Jahr 1: {euro(rows[0].zins + rows[0].tilgung)} €
        </text>
      </DiagramFrame>
    </div>
  )
}
