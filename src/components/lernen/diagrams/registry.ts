import type { ComponentType } from 'react'
import type { LernzettelDiagramId } from '../../../learning/lernzettel'
import { AgOrganigramm } from './AgOrganigramm'
import { BeschaffungAbc } from './BeschaffungAbc'
import { FinDarlehensarten } from './FinDarlehensarten'
import { FinLeasingKorridor } from './FinLeasingKorridor'
import { InvKritischeMenge } from './InvKritischeMenge'
import { JaStrukturbilanz } from './JaStrukturbilanz'
import { KlrBreakEven } from './KlrBreakEven'
import { KlrRelativerDb } from './KlrRelativerDb'
import { MarketingBcg } from './MarketingBcg'
import { MarketingPlz } from './MarketingPlz'

export const LERNZETTEL_DIAGRAM_IDS = [
  'klr-break-even',
  'klr-relativer-db',
  'inv-kritische-menge',
  'marketing-plz',
  'marketing-bcg',
  'fin-darlehensarten',
  'fin-leasing-korridor',
  'ag-organigramm',
  'ja-strukturbilanz',
  'beschaffung-abc',
] as const satisfies readonly LernzettelDiagramId[]

export const DIAGRAMS: Record<LernzettelDiagramId, ComponentType> = {
  'klr-break-even': KlrBreakEven,
  'klr-relativer-db': KlrRelativerDb,
  'inv-kritische-menge': InvKritischeMenge,
  'marketing-plz': MarketingPlz,
  'marketing-bcg': MarketingBcg,
  'fin-darlehensarten': FinDarlehensarten,
  'fin-leasing-korridor': FinLeasingKorridor,
  'ag-organigramm': AgOrganigramm,
  'ja-strukturbilanz': JaStrukturbilanz,
  'beschaffung-abc': BeschaffungAbc,
}

export const DIAGRAM_TITLES: Record<LernzettelDiagramId, string> = {
  'klr-break-even': 'Break-even-Diagramm mit Erlösgerade, Fixkosten und Gesamtkosten',
  'klr-relativer-db': 'Stückdeckungsbeitrag und relativer Deckungsbeitrag je Engpassstunde',
  'inv-kritische-menge': 'Kostenvergleich zweier Anlagen mit kritischer Menge',
  'marketing-plz': 'Produktlebenszyklus mit Umsatz- und Gewinnkurve',
  'marketing-bcg': 'BCG-Matrix nach Marktwachstum und relativem Marktanteil',
  'fin-darlehensarten': 'Annuitäten-, Abzahlungs- und Fälligkeitsdarlehen',
  'fin-leasing-korridor': 'Leasing-Korridor 40 bis 90 Prozent der Nutzungsdauer',
  'ag-organigramm': 'Organigramm der Aktiengesellschaft mit Hauptversammlung, Aufsichtsrat und Vorstand',
  'ja-strukturbilanz': 'Strukturbilanz mit Goldener Bilanzregel und Anlagendeckungsgrad',
  'beschaffung-abc': 'ABC-Analyse mit Lorenzkurve',
}

export const DIAGRAM_CAPTIONS: Record<LernzettelDiagramId, string> = {
  'klr-break-even':
    'Break-even-Point: Erlösgerade schneidet die Gesamtkosten. Links Verlustzone, rechts Gewinnzone.',
  'klr-relativer-db':
    'Am Engpass entscheidet der relative Deckungsbeitrag je Engpassstunde, nicht der Stückdeckungsbeitrag allein.',
  'inv-kritische-menge':
    'Kritische Menge x*: darunter ist die Anlage mit niedrigeren Fixkosten günstiger, darüber die mit niedrigeren variablen Kosten.',
  'marketing-plz':
    'Produktlebenszyklus: Umsatz und Gewinn über Einführung, Wachstum, Reife, Sättigung und Degeneration.',
  'marketing-bcg':
    'BCG-Matrix: relativer Marktanteil von niedrig links nach hoch rechts, Marktwachstum von niedrig unten nach hoch oben. Question Marks selektieren, Stars investieren, Poor Dogs desinvestieren, Cash Cows abschöpfen.',
  'fin-darlehensarten':
    'Annuitäten-, Abzahlungs- und Fälligkeitsdarlehen im Jahresvergleich: gestapelte Zins- und Tilgungsanteile.',
  'fin-leasing-korridor':
    '40-%–90-%-Korridor: im Band typischerweise Zurechnung beim Leasinggeber, außerhalb beim Leasingnehmer.',
  'ag-organigramm':
    'HV wählt den Aufsichtsrat (§ 101 AktG); der Aufsichtsrat bestellt (§ 84 AktG) und überwacht (§ 111 AktG) den Vorstand, der die Gesellschaft leitet (§ 76 AktG).',
  'ja-strukturbilanz':
    'Strukturbilanz: Anlagendeckungsgrad I über Eigenkapital, Grad II und Goldene Bilanzregel über EK plus langfristiges FK.',
  'beschaffung-abc':
    'ABC-Analyse als Lorenzkurve: wenige A-Güter binden den Großteil des Verbrauchswerts.',
}
