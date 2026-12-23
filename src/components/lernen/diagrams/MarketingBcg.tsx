import { DiagramFrame, diagramFont } from './DiagramFrame'

/** BW-WGW / Lehrplan: X niedrig links → hoch rechts, Y niedrig unten → hoch oben. */
export const BCG_X_AXIS = {
  label: 'Relativer Marktanteil',
  left: 'niedrig',
  right: 'hoch',
} as const

export const BCG_Y_AXIS = {
  label: 'Marktwachstum',
  bottom: 'niedrig',
  top: 'hoch',
} as const

export const BCG_FIELDS = [
  {
    x: 168,
    y: 78,
    quadrant: 'top-left',
    title: 'Question Mark',
    share: 'niedriger rel. Marktanteil',
    growth: 'hohes Wachstum',
    strategy: 'Selektion',
    fill: 'var(--soll-soft)',
    stroke: 'var(--soll)',
  },
  {
    x: 392,
    y: 78,
    quadrant: 'top-right',
    title: 'Star',
    share: 'hoher rel. Marktanteil',
    growth: 'hohes Wachstum',
    strategy: 'Investition',
    fill: 'var(--accent-soft)',
    stroke: 'var(--accent)',
  },
  {
    x: 168,
    y: 214,
    quadrant: 'bottom-left',
    title: 'Poor Dog',
    share: 'niedriger rel. Marktanteil',
    growth: 'niedriges Wachstum',
    strategy: 'Desinvestition',
    fill: 'var(--haben-soft)',
    stroke: 'var(--haben)',
  },
  {
    x: 392,
    y: 214,
    quadrant: 'bottom-right',
    title: 'Cash Cow',
    share: 'hoher rel. Marktanteil',
    growth: 'niedriges Wachstum',
    strategy: 'Abschöpfen',
    fill: 'var(--success-soft)',
    stroke: 'var(--success)',
  },
] as const

export function MarketingBcg() {
  return (
    <DiagramFrame
      id="marketing-bcg"
      title="BCG-Matrix nach Marktwachstum und relativem Marktanteil"
      desc="Vier Felder: Question Mark oben links mit Selektion, Star oben rechts mit Investition, Poor Dog unten links mit Desinvestition und Cash Cow unten rechts mit Abschöpfung. Die senkrechte Achse zeigt das Marktwachstum von niedrig unten nach hoch oben. Die waagerechte Achse zeigt den relativen Marktanteil von niedrig links nach hoch rechts."
      viewBox="0 0 640 380"
    >
      <defs>
        <marker
          id="bcg-arrow-end"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="var(--text-muted)" />
        </marker>
      </defs>
      <rect x="0" y="0" width="640" height="380" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        BCG-Matrix
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Marktwachstum × relativer Marktanteil · Normstrategien
      </text>

      <line
        x1="62"
        y1="328"
        x2="62"
        y2="78"
        stroke="var(--text-muted)"
        strokeWidth="1.4"
        markerEnd="url(#bcg-arrow-end)"
      />
      <text
        x="36"
        y="214"
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="12"
        transform="rotate(-90 36 214)"
        textAnchor="middle"
      >
        {BCG_Y_AXIS.label}
      </text>
      <text x="78" y="92" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        {BCG_Y_AXIS.top}
      </text>
      <text x="70" y="330" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        {BCG_Y_AXIS.bottom}
      </text>

      {BCG_FIELDS.map((field) => (
        <g key={field.title} data-quadrant={field.quadrant} data-x={field.x} data-y={field.y}>
          <rect
            x={field.x}
            y={field.y}
            width="208"
            height="120"
            rx="10"
            fill={field.fill}
            stroke={field.stroke}
            strokeWidth="1.6"
          />
          <text
            x={field.x + 16}
            y={field.y + 32}
            fill="var(--text)"
            fontFamily={diagramFont}
            fontSize="16"
            fontWeight="750"
          >
            {field.title}
          </text>
          <text
            x={field.x + 16}
            y={field.y + 56}
            fill="var(--text-secondary)"
            fontFamily={diagramFont}
            fontSize="12"
          >
            {field.growth}
          </text>
          <text
            x={field.x + 16}
            y={field.y + 74}
            fill="var(--text-secondary)"
            fontFamily={diagramFont}
            fontSize="12"
          >
            {field.share}
          </text>
          <text
            x={field.x + 16}
            y={field.y + 100}
            fill={field.stroke}
            fontFamily={diagramFont}
            fontSize="13"
            fontWeight="700"
          >
            {field.strategy}
          </text>
        </g>
      ))}

      <line
        x1="168"
        y1="348"
        x2="592"
        y2="348"
        stroke="var(--text-muted)"
        strokeWidth="1.4"
        markerEnd="url(#bcg-arrow-end)"
      />
      <text x="168" y="368" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        {BCG_X_AXIS.left}
      </text>
      <text
        x="380"
        y="368"
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="12"
        textAnchor="middle"
      >
        {BCG_X_AXIS.label}
      </text>
      <text
        x="600"
        y="368"
        fill="var(--text-muted)"
        fontFamily={diagramFont}
        fontSize="11"
        textAnchor="end"
      >
        {BCG_X_AXIS.right}
      </text>
    </DiagramFrame>
  )
}
