import type { LernzettelDiagramId } from '../../../learning/lernzettel'
import { DIAGRAMS } from './registry'

export {
  DIAGRAM_CAPTIONS,
  DIAGRAMS,
  LERNZETTEL_DIAGRAM_IDS,
} from './registry'

export function LernzettelDiagram({ id }: { id: LernzettelDiagramId }) {
  const Diagram = DIAGRAMS[id]
  return <Diagram />
}

export { AgOrganigramm } from './AgOrganigramm'
export { BeschaffungAbc } from './BeschaffungAbc'
export { FinDarlehensarten } from './FinDarlehensarten'
export { FinLeasingKorridor } from './FinLeasingKorridor'
export { InvKritischeMenge } from './InvKritischeMenge'
export { JaStrukturbilanz } from './JaStrukturbilanz'
export { KlrBreakEven } from './KlrBreakEven'
export { KlrRelativerDb } from './KlrRelativerDb'
export { MarketingBcg } from './MarketingBcg'
export { MarketingPlz } from './MarketingPlz'
