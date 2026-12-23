import type { ReactNode } from 'react'

export function DiagramFrame({
  id,
  title,
  desc,
  viewBox,
  children,
}: {
  id: string
  title: string
  desc: string
  viewBox: string
  children: ReactNode
}) {
  const titleId = `${id}-title`
  const descId = `${id}-desc`

  return (
    <svg
      className="lernzettel-diagram-svg"
      viewBox={viewBox}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-labelledby={titleId}
      aria-describedby={descId}
    >
      <title id={titleId}>{title}</title>
      <desc id={descId}>{desc}</desc>
      {children}
    </svg>
  )
}

export const diagramFont = 'var(--font)'
