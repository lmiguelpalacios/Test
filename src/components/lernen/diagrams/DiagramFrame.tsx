import { useId, type ReactNode } from 'react'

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
  const reactId = useId()
  const titleId = `${id}-title-${reactId}`
  const descId = `${id}-desc-${reactId}`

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
