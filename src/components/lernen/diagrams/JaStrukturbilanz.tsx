import { DiagramFrame, diagramFont } from './DiagramFrame'

export function JaStrukturbilanz() {
  return (
    <DiagramFrame
      id="ja-strukturbilanz"
      title="Strukturbilanz mit Goldener Bilanzregel und Anlagendeckungsgrad"
      desc="Aktiva mit Anlagevermögen und Umlaufvermögen, Passiva mit Eigenkapital, langfristigem und kurzfristigem Fremdkapital. Klammern zeigen Anlagendeckungsgrad I über das Eigenkapital und Anlagendeckungsgrad II sowie die Goldene Bilanzregel über Eigenkapital plus langfristiges Fremdkapital."
      viewBox="0 0 680 380"
    >
      <rect x="0" y="0" width="680" height="380" fill="var(--bg-elevated)" />
      <text x="24" y="26" fill="var(--text)" fontFamily={diagramFont} fontSize="15" fontWeight="700">
        Strukturbilanz
      </text>
      <text x="24" y="44" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="11">
        Goldene Bilanzregel · Anlagendeckungsgrad I und II
      </text>

      <text x="150" y="70" fill="var(--soll)" fontFamily={diagramFont} fontSize="13" fontWeight="750" textAnchor="middle">
        Aktiva
      </text>
      <text x="400" y="70" fill="var(--haben)" fontFamily={diagramFont} fontSize="13" fontWeight="750" textAnchor="middle">
        Passiva
      </text>

      <rect x="70" y="82" width="160" height="150" fill="var(--soll-soft)" stroke="var(--soll)" />
      <text x="150" y="160" fill="var(--soll)" fontFamily={diagramFont} fontSize="13" fontWeight="700" textAnchor="middle">
        Anlagevermögen
      </text>
      <rect x="70" y="232" width="160" height="90" fill="var(--bg-muted)" stroke="var(--soll)" />
      <text x="150" y="282" fill="var(--text)" fontFamily={diagramFont} fontSize="13" fontWeight="700" textAnchor="middle">
        Umlaufvermögen
      </text>

      <rect x="320" y="82" width="160" height="78" fill="var(--accent-soft)" stroke="var(--accent)" />
      <text x="400" y="126" fill="var(--accent)" fontFamily={diagramFont} fontSize="13" fontWeight="700" textAnchor="middle">
        Eigenkapital
      </text>
      <rect x="320" y="160" width="160" height="72" fill="var(--haben-soft)" stroke="var(--haben)" />
      <text x="400" y="192" fill="var(--haben)" fontFamily={diagramFont} fontSize="12" fontWeight="700" textAnchor="middle">
        langfr. Fremdkapital
      </text>
      <rect x="320" y="232" width="160" height="90" fill="var(--bg-muted)" stroke="var(--border-strong)" />
      <text x="400" y="282" fill="var(--text)" fontFamily={diagramFont} fontSize="12" fontWeight="700" textAnchor="middle">
        kurzfr. Fremdkapital
      </text>

      <path d="M52 82 H64 V232 H52" fill="none" stroke="var(--soll)" strokeWidth="2" />
      <text x="8" y="148" fill="var(--soll)" fontFamily={diagramFont} fontSize="10" fontWeight="700">
        AV
      </text>

      <path d="M500 82 H512 V160 H500" fill="none" stroke="var(--accent)" strokeWidth="2" />
      <text x="520" y="118" fill="var(--accent)" fontFamily={diagramFont} fontSize="11" fontWeight="700">
        Grad I
      </text>
      <text x="520" y="134" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="10">
        EK / AV
      </text>

      <path d="M500 82 H528 V232 H500" fill="none" stroke="var(--soll)" strokeWidth="2" />
      <text x="536" y="188" fill="var(--soll)" fontFamily={diagramFont} fontSize="11" fontWeight="700">
        Grad II
      </text>
      <text x="536" y="204" fill="var(--text-muted)" fontFamily={diagramFont} fontSize="10">
        EK + lfr. FK
      </text>

      <text x="70" y="352" fill="var(--text)" fontFamily={diagramFont} fontSize="12">
        Goldene Bilanzregel: Anlagevermögen ≤ Eigenkapital + langfristiges Fremdkapital
      </text>
    </DiagramFrame>
  )
}
