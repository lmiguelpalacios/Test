import { DiagramFrame, diagramFont } from './DiagramFrame'

export function FinLeasingKorridor() {
  const left = 48
  const width = 544
  const y = 148
  const h = 46
  const x40 = left + width * 0.4
  const x90 = left + width * 0.9

  return (
    <DiagramFrame
      id="fin-leasing-korridor"
      title="Leasing-Korridor 40 bis 90 Prozent der Nutzungsdauer"
      desc="Zeitstrahl der Grundmietzeit von 0 bis 100 Prozent der betriebsgewöhnlichen Nutzungsdauer. Unter 40 Prozent und über 90 Prozent liegt das wirtschaftliche Eigentum typischerweise beim Leasingnehmer. Im Korridor von 40 bis 90 Prozent bleibt es typischerweise beim Leasinggeber."
      viewBox="0 0 640 320"
    >
      <rect x="0" y="0" width="640" height="320" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        40-%–90-%-Korridor beim Leasing
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Grundmietzeit im Verhältnis zur betriebsgewöhnlichen Nutzungsdauer
      </text>

      <rect x={left} y={y} width={x40 - left} height={h} fill="var(--haben-soft)" stroke="var(--haben)" />
      <rect x={x40} y={y} width={x90 - x40} height={h} fill="var(--accent-soft)" stroke="var(--accent)" />
      <rect x={x90} y={y} width={left + width - x90} height={h} fill="var(--haben-soft)" stroke="var(--haben)" />

      <text x={(left + x40) / 2} y={y + 28} fill="var(--haben)" fontFamily={diagramFont} fontSize="11" fontWeight="700" textAnchor="middle">
        {'< 40 %'}
      </text>
      <text x={(x40 + x90) / 2} y={y + 28} fill="var(--accent)" fontFamily={diagramFont} fontSize="13" fontWeight="750" textAnchor="middle">
        40 % – 90 %
      </text>
      <text x={(x90 + left + width) / 2} y={y + 28} fill="var(--haben)" fontFamily={diagramFont} fontSize="11" fontWeight="700" textAnchor="middle">
        {'> 90 %'}
      </text>

      {[0, 40, 90, 100].map((mark) => {
        const x = left + width * (mark / 100)
        return (
          <g key={mark}>
            <line x1={x} y1={y - 8} x2={x} y2={y + h + 8} stroke="var(--text)" strokeWidth="1.2" />
            <text
              x={mark === 90 ? x - 10 : mark === 100 ? x + 2 : x}
              y={y + h + 26}
              fill="var(--text)"
              fontFamily={diagramFont}
              fontSize="11"
              textAnchor={mark === 90 ? 'end' : mark === 100 ? 'start' : 'middle'}
            >
              {mark} %
            </text>
          </g>
        )
      })}

      <text x={left} y={y - 18} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        0 % ND
      </text>
      <text x={left + width} y={y - 18} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11" textAnchor="end">
        100 % ND
      </text>

      <rect x="48" y="236" width="250" height="58" rx="8" fill="var(--haben-soft)" stroke="var(--haben)" />
      <text x="64" y="258" fill="var(--haben)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Leasingnehmer
      </text>
      <text x="64" y="278" fill="var(--text)" fontFamily={diagramFont} fontSize="11">
        unter 40 % oder über 90 % ND
      </text>

      <rect x="342" y="236" width="250" height="58" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" />
      <text x="358" y="258" fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Leasinggeber
      </text>
      <text x="358" y="278" fill="var(--text)" fontFamily={diagramFont} fontSize="11">
        im Korridor 40 % bis 90 % ND
      </text>
    </DiagramFrame>
  )
}
