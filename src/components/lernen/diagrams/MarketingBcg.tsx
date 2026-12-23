import { DiagramFrame, diagramFont } from './DiagramFrame'

const FIELDS = [
  {
    x: 168,
    y: 78,
    title: 'Star',
    share: 'hoher rel. Marktanteil',
    growth: 'hohes Wachstum',
    strategy: 'Investition',
    fill: 'var(--accent-soft)',
    stroke: 'var(--accent)',
  },
  {
    x: 392,
    y: 78,
    title: 'Question Mark',
    share: 'niedriger rel. Marktanteil',
    growth: 'hohes Wachstum',
    strategy: 'Selektion',
    fill: 'var(--soll-soft)',
    stroke: 'var(--soll)',
  },
  {
    x: 168,
    y: 214,
    title: 'Cash Cow',
    share: 'hoher rel. Marktanteil',
    growth: 'niedriges Wachstum',
    strategy: 'Abschöpfen',
    fill: 'var(--success-soft)',
    stroke: 'var(--success)',
  },
  {
    x: 392,
    y: 214,
    title: 'Poor Dog',
    share: 'niedriger rel. Marktanteil',
    growth: 'niedriges Wachstum',
    strategy: 'Desinvestition',
    fill: 'var(--haben-soft)',
    stroke: 'var(--haben)',
  },
] as const

export function MarketingBcg() {
  return (
    <DiagramFrame
      id="marketing-bcg"
      title="BCG-Matrix nach Marktwachstum und relativem Marktanteil"
      desc="Vier Felder: Star mit Investitionsstrategie, Question Mark mit Selektion, Cash Cow mit Abschöpfung und Poor Dog mit Desinvestition. Die senkrechte Achse zeigt das Marktwachstum, die waagerechte den relativen Marktanteil von hoch nach niedrig."
      viewBox="0 0 640 380"
    >
      <rect x="0" y="0" width="640" height="380" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        BCG-Matrix
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Marktwachstum × relativer Marktanteil · Normstrategien
      </text>

      <text
        x="36"
        y="214"
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="12"
        transform="rotate(-90 36 214)"
        textAnchor="middle"
      >
        Marktwachstum
      </text>
      <text x="78" y="92" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        hoch
      </text>
      <text x="70" y="330" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        niedrig
      </text>

      {FIELDS.map((field) => (
        <g key={field.title}>
          <rect x={field.x} y={field.y} width="208" height="120" rx="10" fill={field.fill} stroke={field.stroke} strokeWidth="1.6" />
          <text x={field.x + 16} y={field.y + 32} fill="var(--text)" fontFamily={diagramFont} fontSize="16" fontWeight="750">
            {field.title}
          </text>
          <text x={field.x + 16} y={field.y + 56} fill="var(--text-secondary)" fontFamily={diagramFont} fontSize="12">
            {field.growth}
          </text>
          <text x={field.x + 16} y={field.y + 74} fill="var(--text-secondary)" fontFamily={diagramFont} fontSize="12">
            {field.share}
          </text>
          <text x={field.x + 16} y={field.y + 100} fill={field.stroke} fontFamily={diagramFont} fontSize="13" fontWeight="700">
            {field.strategy}
          </text>
        </g>
      ))}

      <text x="280" y="362" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="12" textAnchor="middle">
        relativer Marktanteil · hoch ← → niedrig
      </text>
    </DiagramFrame>
  )
}
