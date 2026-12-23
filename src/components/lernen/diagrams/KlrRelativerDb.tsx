import { DiagramFrame, diagramFont } from './DiagramFrame'

const PRODUCTS = [
  { id: 'A', stueckDb: 18, hours: 3, relDb: 6, rangStueck: 2, rangRel: 2 },
  { id: 'B', stueckDb: 12, hours: 1, relDb: 12, rangStueck: 3, rangRel: 1 },
  { id: 'C', stueckDb: 20, hours: 5, relDb: 4, rangStueck: 1, rangRel: 3 },
] as const

export function KlrRelativerDb() {
  return (
    <DiagramFrame
      id="klr-relativer-db"
      title="Stückdeckungsbeitrag und relativer Deckungsbeitrag je Engpassstunde"
      desc="Drei Produkte im Vergleich. Nach Stück-DB führt C vor A und B. Nach relativem DB je Engpassstunde führt B vor A und C, weil B nur eine Engpassstunde bindet."
      viewBox="0 0 640 360"
    >
      <rect x="0" y="0" width="640" height="360" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Engpass: Stück-DB vs. relativer DB
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Relativer DB = Stück-DB / Engpassstunden. Am Engpass zählt die Rangfolge nach relativem DB.
      </text>

      <text x="48" y="78" fill="var(--soll)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Stück-DB in €
      </text>
      <text x="352" y="78" fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="700">
        Relativer DB in € / Engpassstunde
      </text>

      {PRODUCTS.map((product, index) => {
        const y = 98 + index * 72
        const stueckW = product.stueckDb * 9
        const relW = product.relDb * 14
        return (
          <g key={product.id}>
            <text x="24" y={y + 22} fill="var(--text)" fontFamily={diagramFont} fontSize="13" fontWeight="700">
              {product.id}
            </text>
            <rect x="48" y={y} width={stueckW} height="28" rx="4" fill="var(--soll-soft)" stroke="var(--soll)" />
            <text x={56 + stueckW} y={y + 19} fill="var(--soll)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
              {product.stueckDb} € · Rang {product.rangStueck}
            </text>
            <rect x="352" y={y} width={relW} height="28" rx="4" fill="var(--accent-soft)" stroke="var(--accent)" />
            <text x={360 + relW} y={y + 19} fill="var(--accent)" fontFamily={diagramFont} fontSize="12" fontWeight="650">
              {product.relDb} €/h · Rang {product.rangRel}
            </text>
            <text x="48" y={y + 44} fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
              {product.hours} Engpassstunde{product.hours === 1 ? '' : 'n'}
            </text>
          </g>
        )
      })}

      <rect x="24" y="318" width="592" height="28" rx="6" fill="var(--bg-muted)" />
      <text x="36" y="336" fill="var(--text)" fontFamily={diagramFont} fontSize="12">
        Rangfolge Stück-DB: C → A → B · Rangfolge relativer DB: B → A → C
      </text>
    </DiagramFrame>
  )
}
