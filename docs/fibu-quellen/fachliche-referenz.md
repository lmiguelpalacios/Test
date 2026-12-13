# Fachliche Referenz Finanzbuchführung

Quellenstand: die 13 Kurs-PDFs im Store, gelesen am 13. Dezember 2026. Abgleich mit `src/data/chart-of-accounts.ts` auf `cursor/supabase-app-integration-2188`, Commit `bda946ad0cfb6a66d8f4e3e0a16d8fffaf9945f2`. Diese Datei ändert den Kontenplan nicht. Keine Kontonummer und keine Buchungsregel stammt von außerhalb der PDFs. Wo zwei PDFs sich widersprechen, stehen beide Fassungen; es wird keine als richtig ausgewählt.

Seitenangaben sind PDF-Seiten, gezählt ab 1. In `Fibu neu_Tei 2.pdf` trägt die Fußzeile zusätzlich eine Foliennummer: PDF-Seite 1 ist Folie 43, PDF-Seite 36 ist Folie 78.

## 1. Gelesene Dateien

| Datei | Seiten | Textschicht | Gelesen |
| --- | --- | --- | --- |
| `Bewertung UV.pdf` | 1 | fast leer (ein eingebettetes Bild) | Seite gerendert und gelesen. Eine Tabelle, keine Buchung |
| `Fibu neu_Tei 2.pdf` | 36 | ja, drei Folien nur als Grafik | alle Seiten, Grafikseiten 4, 8 und 17 gerendert |
| `Finanzbuchfuehrung_Vorlesung_neu_Teil 1-2.pdf` | 42 | ja, mehrere Folien nur als Grafik oder leere Tabelle | alle Seiten, grafikarme Seiten gerendert |
| `KontenplanFibu-2.pdf` | 2 | keine (Scan) | beide Seiten gerendert und per OCR gelesen |
| `Lösungen Fibu 6_Übungen.pdf` | 4 | ja | Seiten 1–3; Seite 4 ist leer |
| `Lösungen Übungsaufgaben Teil 3.pdf` | 3 | ja | vollständig |
| `Musterklausur Finanzbuchhaltung neu.pdf` | 3 | ja | vollständig, ohne Lösung |
| `Übungsaufgaben Bestandsveränderungen.pdf` | 1 | ja | vollständig, ohne Lösung |
| `Übungsaufgaben Finanzbuchführung neue Vorlesung.pdf` | 4 | ja, plus zwei Belegbilder | vollständig, Belege gelesen |
| `Übungsaufgabe Buchung T-Konten Einführung.pdf` | 1 | ja | vollständig, ohne Lösung |
| `Übungsaufgabe Abschreibung.pdf` | 1 | ja | vollständig; Text ist Aufgabe 5 und 6 des Blatts „neue Vorlesung“ |
| `Uebungsaufgaben_Finanzbuchhaltung zu Teil 3-2.pdf` | 3 | ja | vollständig; Lösung steht in `Lösungen Übungsaufgaben Teil 3.pdf` |
| `Übungsaufgaben Zahllast und Preisnachlässe.pdf` | 1 | ja, mit zweitem unsichtbarem Text | sichtbare Seite gelesen |

Keine Datei war unlesbar. Zwei Dateien haben keine brauchbare Textschicht (`Bewertung UV.pdf`, `KontenplanFibu-2.pdf`); ihr Inhalt kommt aus dem gerenderten Bild.

`Übungsaufgaben Zahllast und Preisnachlässe.pdf` zeigt auf der Seite Aufgabe 1 (T-Konten 2600 und 4800) und Aufgabe 2 (Einkauf a bis g). Die Textschicht enthält zusätzlich einen nicht mitgedruckten Block mit Anfangsbeständen (Grundstücke und Bauten, Fuhrpark, Rohstoffe, Forderungen, Vorsteuer, Bank, Eigenkapital, Verbindlichkeiten) und Abschlussangaben, darunter die Zeichenfolge „Fuhrpark 12.00€“. Dieser Block liegt auf denselben Koordinaten wie der sichtbare Text und erscheint auf der Seite nicht. Er wird hier nicht als Aufgabe verwendet.

## 2. Ist der Kontenplan im Code der Kurs-IKR?

Ja, als der gedruckte Kontenplan des Kurses. Nein, als vierstellige Buchungsschreibweise und nein als die eine Klassenskizze auf der ersten IKR-Folie.

`KontenplanFibu-2.pdf` heißt auf dem Blatt **Schulkontenrahmen Industrie**, Fußzeile „Jan. 12 - Industrie“, Metadaten-Titel „Skript Technik der Finanzbuchführung“. Es ist der einzige vollständige numerierte Plan in den Unterlagen. 198 Konten, Klasse 9 ohne Nummern. Dieselben 198 Nummern stehen in `src/data/chart-of-accounts.ts`, keine zusätzliche, keine fehlende, keine doppelte Nummer.

Die Vorlesung nennt den Rahmen IKR und bucht anschließend vierstellig. Die vierstellige Nummer ist die Plannummer, auf vier Stellen mit Nullen aufgefüllt, wenn sie kürzer ist. Schon vierstellige Nummern bleiben: 2001, 2002, 2003, 2004, 3001, 3011, 5001, 5002, 5003, 5461, 6001, 6002, 6003, 6004, 6951, 6952, 6953, 6961. Beispiele: Plan 260 wird 2600, Plan 44 wird 4400, Plan 071 wird 0710, Plan 802 wird 8020, Plan 2001 bleibt 2001. Die Buchungen in Vorlesung und Lösungen folgen dieser Schreibweise und den Klassen des Schulkontenrahmens (Klasse 2 Umlaufvermögen, Klasse 3 Eigenkapital, Klasse 4 Verbindlichkeiten).

Eine Folie weicht davon ab. `Fibu neu_Tei 2.pdf`, PDF-Seite 1, Folie 43, schreibt zum IKR: „Struktur: 0–0999 (Anlagevermögen), 1–1999 (Umlaufvermögen), 2–2999 (Eigenkapital), etc.“ Der gedruckte Plan und alle späteren Buchungen derselben Vorlesung setzen Klasse 1 als Finanzanlagen, Klasse 2 als Umlaufvermögen (2000, 2400, 2600, 2800) und Klasse 3 als Eigenkapital (3000). Die Folie und der Plan widersprechen sich. Es wird hier keine Fassung verworfen. Festgehalten wird nur: der Code bildet den Plan ab, nicht diesen einen Satz.

SKR 03 und SKR 04 werden auf derselben Folie nur als DATEV-Alternativen genannt. Kein Konto daraus wird verwendet.

## 3. Abgleich mit `src/data/chart-of-accounts.ts`

Geprüft am genannten Commit. Die Datei wurde nicht geändert.

### Fehlende gedruckte Konten

Keine. Alle 198 Nummern des Scans stehen im Code.

### Falsche Nummern

Keine gegenüber dem Scan. Die vierstelligen Nummern der Buchungen sind eine andere Schreibweise derselben Konten, keine anderen Konten.

### Abweichende Bezeichnungen

Keine sachlich andere Bezeichnung. Zwei Darstellungen:

- Abkürzungen im Scan sind im Code ausgeschrieben. Beispiel Scan „500 Umsatzerl. f. Erzeugn. und Leist.“, Code „Umsatzerlöse für Erzeugnisse und Leistungen“. Ebenso „unfert.“ / „fert.“ bei 52 und „sonst.“ bei 543.
- Konto 300 steht im Plan dreimal: bei Einzelkaufleuten „Eigenkapital“, bei Personengesellschaften „Kapital A“, bei Kapitalgesellschaften „Gezeichnetes Kapital (Grundkapital/Stammkapital)“. Der Code fasst das in einer Zeile zusammen: „Eigenkapital / Kapital A / Gezeichnetes Kapital“. 3001 ist im Plan „Privat“ oder „Privat A“; der Code schreibt „Privat / Privat A“.

Die Asymmetrie Liefererskonti / Lieferskonti steht schon im Plan: 2003 „Liefererskonti“, 6003 „Lieferskonti“; 2004 „Liefererboni“, 6004 „Lieferboni“. Der Code übernimmt sie.

### Doppelte Bezeichnungen im Plan selbst

Dieselben Wörter stehen in Klasse 2 und Klasse 6, weil der Plan Bestands- und Verbrauchskonten nebeneinander führt. Das ist kein Fehler des Codes:

| Bestand | Aufwand | gemeinsame Bezeichnung |
| --- | --- | --- |
| 2001 | 6001 | Bezugskosten |
| 2002 | 6002 | Preisnachlässe und Rücksendungen |
| 2003 | 6003 | Liefererskonti / Lieferskonti |
| 2004 | 6004 | Liefererboni / Lieferboni |

Unter 202, 203, 204, 221 steht „Untergliederung wie 200“. Unter 602, 603, 604, 605, 608 steht „Untergliederung wie 600“. Unter 501 steht „Untergliederung wie 500“. Das sind Hinweise, keine eigenen Zeilen.

### Konten, die Lösungen benutzen und die der Plan nicht als Zeile druckt

| Nummer in der Lösung | Wo | Was der Plan dazu sagt |
| --- | --- | --- |
| 5012 | Vorlesung, PDF-Seite 12, als Beispiel „Kundenskonto“ neben 5002 | 501 „Untergliederung wie 500“; 5002 ist Kundenskonti. 5012 ist keine gedruckte Zeile |
| 6021 | `Lösungen Fibu 6_Übungen.pdf`, Seite 3, „Bezugskosten“ zu Hilfsstoffen | 602 „Untergliederung wie 600“; 6001 ist Bezugskosten. 6021 ist keine Zeile |
| 6032 | dieselbe Lösung, „Rücksendungen“ | Analog 6002, keine Zeile |
| 6034 | dieselbe Lösung, „Boni“ | Analog 6004, keine Zeile |
| 2008 | Vorlesung, PDF-Seite 6: „3001 Privat 1000€ an 2008 Bank“ | Bank ist im Plan 280 und sonst in derselben Vorlesung 2800. 2008 kommt nur hier vor |

Nicht hinzugedichtet werden Devisen-, Kurs- oder Währungskonten. Der Plan und die Vorlesung nennen keines.

### Konten, die der Kurs in Buchungssätzen wirklich verwendet

Vierstellige Schreibweise, wie in Vorlesung oder Lösung gedruckt. In Klammern die Plannummer, wenn sie kürzer ist.

Vorlesung `Fibu neu_Tei 2.pdf`: 2000 (200), 2001, 2003 als Hinweis, 2100 (21), 2200 (220), 2400 (240), 2410 (241), 2600 (260), 2690 (269), 2800 (280), 2820 (282), 2900 (290), 3000 (300), 3001, 3900 (39), 4400 (44), 4800 (480), 4890 (489), 4900 (49), 5000 (500), 5002, 5010 (501), 5012 nur benannt, 52.. ohne letzte Stelle, 5400 (540), 5450 (545), 5480 (548), 5710 (571), 6003, 6500 (650), 6700 (670), 6770 (677), 6900 (690), 6952, 6953, 6990 (699), 8010 (801), 8020 (802). Dazu der Tippfehler 2008.

`Lösungen Fibu 6_Übungen.pdf` zusätzlich oder abweichend benannt: 0840 (084), 0870 (087), 4200 (42, in der Lösung „Darlehen“), 4830 (483), 5001, 5220 (522), 6000 (600), 6001, 6020 (602), 6021, 6030 (603), 6032, 6034, 6080 (608), 6130 (613), 6150 (615), 6300 (in der Lösung „Gehälter“ und an anderer Stelle „Löhne“), 7030 (703). Einmal „260“ ohne vierte Stelle.

`Lösungen Übungsaufgaben Teil 3.pdf`: 0710 (071), 2100 und 5210 in den Zeilen für unfertige Erzeugnisse gegeneinander vertauscht (siehe unten), 2200, 5220, 6000, 6001, 6002, 6003, 6500.

Die Musterklausur nennt in der Aufgabe nur 2600 und 4800. Die übrigen Klausuraufgaben nennen keine Kontonummern.

Nicht in einem Buchungssatz der Unterlagen, obwohl im Plan vorhanden und für die Themen einschlägig: 089 und 654 (GWG), 361 (Wertberichtigungen zu Sachanlagen), 367 und 368 (EWB- und PWB-Bestand), 698 (Zuführung zu Rückstellungen für Gewährleistung), 291 (Disagio), 653.

## 4. Schulkontenrahmen, vollständig

Quelle: `KontenplanFibu-2.pdf`, Seiten 1 und 2. Klasse 9 ist der Hinweis „Vorgesehen für die buchhalterische Abwicklung der Kosten- und Leistungsrechnung“, ohne Nummer. „Untergliederung wie …“ ist kein eigenes Konto und steht deshalb nicht in der Tabelle.

Die Bezeichnungen folgen dem Plan. Abkürzungen des Scans sind ausgeschrieben. Konto 300 ist die Zusammenfassung der drei Rechtsformzeilen, keine vierte Bezeichnung.

### Klasse 0

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 00 | Ausstehende Einlagen |
| 01 | Aufwendungen für Ingangsetzung |
| 02 | Konzessionen, gewerbliche Schutzrechte und ähnliche Rechte und Werte sowie Lizenzen an solchen Rechten und Werten |
| 03 | Geschäfts- oder Firmenwert |
| 05 | Grundstücke, grundstücksgleiche Rechte und Bauten einschließlich der Bauten auf fremden Grundstücken |
| 07 | Technische Anlagen und Maschinen |
| 070 | Technische Anlagen |
| 071 | Maschinen |
| 08 | Andere Anlagen, Betriebs- und Geschäftsausstattung |
| 080 | Andere Anlagen |
| 082 | Werkzeuge |
| 083 | Lager- und Transporteinrichtungen |
| 084 | Fuhrpark |
| 085 | Betriebsausstattung |
| 087 | Geschäftsausstattung |
| 089 | Geringwertige Wirtschaftsgüter |
| 09 | Geleistete Anzahlungen und Anlagen im Bau |
| 090 | Geleistete Anzahlungen auf Sachanlagen |
| 095 | Anlagen im Bau |

### Klasse 1

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 13 | Beteiligungen |
| 15 | Wertpapiere des Anlagevermögens |
| 16 | Sonstige Finanzanlagen (z.B. Darlehensforderungen) |

### Klasse 2

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 20 | Roh-, Hilfs- und Betriebsstoffe und Fremdbauteile |
| 200 | Rohstoffe und Fremdbauteile |
| 2001 | Bezugskosten |
| 2002 | Preisnachlässe und Rücksendungen |
| 2003 | Liefererskonti |
| 2004 | Liefererboni |
| 202 | Hilfsstoffe |
| 203 | Betriebsstoffe |
| 204 | Sonstiges Material (z.B. Verpackungsmaterial) |
| 21 | Unfertige Erzeugnisse |
| 22 | Fertige Erzeugnisse und Waren |
| 220 | Fertige Erzeugnisse |
| 221 | Handelswaren |
| 23 | Geleistete Anzahlungen auf Vorräte |
| 24 | Forderungen |
| 240 | Forderungen aus Lieferungen und Leistungen (oder Debitor) |
| 241 | Zweifelhafte Forderungen |
| 245 | Wechselforderungen (Besitzwechsel) |
| 26 | Sonstige Vermögensgegenstände |
| 260 | Vorsteuer |
| 263 | Sonstige Forderungen an Finanzbehörden |
| 264 | Vorauszahlung Sozialversicherung |
| 265 | Forderungen an Mitarbeiter (z.B. Vorschüsse) |
| 269 | Sonstige Forderungen (Jahresabgrenzung) |
| 27 | Wertpapiere des Umlaufvermögens |
| 28 | Flüssige Mittel |
| 280 | Guthaben bei Kreditinstituten (Bank) |
| 282 | Kasse |
| 29 | Rechnungsabgrenzung |
| 290 | Aktive Rechnungsabgrenzung (Jahresabgrenzung) |
| 291 | Disagio |

### Klasse 3

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 30 | Eigenkapital/Gezeichnetes Kapital |
| 300 | Eigenkapital / Kapital A / Gezeichnetes Kapital |
| 3001 | Privat / Privat A |
| 301 | Kapital B |
| 3011 | Privat B |
| 307 | Kommanditkapital C |
| 308 | Kommanditkapital D |
| 31 | Kapitalrücklage |
| 32 | Gewinnrücklagen |
| 321 | gesetzliche Rücklage |
| 322 | Rücklage für eigene Anteile |
| 323 | satzungsmäßige Rücklagen |
| 324 | andere Gewinnrücklagen |
| 33 | Ergebnisverwendung |
| 332 | Ergebnisvortrag aus früheren Perioden |
| 335 | Bilanzergebnis (Bilanzgewinn/Bilanzverlust) |
| 339 | Ergebnisvortrag auf neue Rechnung |
| 34 | Jahresüberschuss/Jahresfehlbetrag |
| 35 | Sonderposten mit Rücklageanteil |
| 36 | Wertberichtigungen |
| 361 | Wertberichtigungen zu Sachanlagen |
| 367 | Einzelwertberichtigung zu Forderungen |
| 368 | Pauschalwertberichtigungen zu Forderungen |
| 37 | Rückstellungen für Pensionen und ähnliche Verpflichtungen |
| 38 | Steuerrückstellungen |
| 39 | Sonstige Rückstellungen (z.B. für Gewährleistung) |

### Klasse 4

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 41 | Anleihen |
| 42 | Verbindlichkeiten gegenüber Kreditinstituten |
| 43 | Erhaltene Anzahlungen auf Bestellungen |
| 44 | Verbindlichkeiten aus Lieferungen und Leistungen (oder Kreditor) |
| 45 | Wechselverbindlichkeiten (Schuldwechsel) |
| 48 | Sonstige Verbindlichkeiten |
| 480 | Umsatzsteuer |
| 483 | Sonstige Verbindlichkeiten gegenüber Finanzbehörden (z.B. abzuführende Lohnsteuer) |
| 484 | Verbindlichkeiten gegenüber Sozialversicherungsträgern |
| 485 | Verbindlichkeiten gegenüber Mitarbeitern |
| 486 | Verbindlichkeiten aus vermögenswirksamen Leistungen |
| 489 | Sonstige Verbindlichkeiten (Jahresabgrenzung) |
| 49 | Passive Rechnungsabgrenzung (Jahresabgrenzung) |

### Klasse 5

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 50 | Umsatzerlöse |
| 500 | Umsatzerlöse für Erzeugnisse und Leistungen |
| 5001 | Preisnachlässe und Rücksendungen |
| 5002 | Kundenskonti |
| 5003 | Kundenboni |
| 501 | Umsatzerlöse für Handelswaren |
| 52 | Erhöhung oder Verminderung des Bestandes an unfertigen und fertigen Erzeugnissen |
| 521 | Bestandsveränderungen an unfertigen Erzeugnissen |
| 522 | Bestandsveränderungen an fertigen Erzeugnissen |
| 53 | Andere aktivierte Eigenleistungen |
| 54 | Sonstige betriebliche Erträge |
| 540 | Erträge aus Vermietung und Verpachtung |
| 541 | Provisionserträge |
| 542 | Unentgeltliche Wertabgaben |
| 543 | Andere sonstige betriebliche Erträge |
| 544 | Erträge aus Werterhöhungen von Gegenständen des Anlagevermögens (Zuschreibungen) |
| 545 | Erträge aus der Auflösung oder Herabsetzung von Wertberichtigungen auf Forderungen |
| 546 | Erträge aus dem Abgang von Sachgegenständen des Sachanlagevermögens |
| 5461 | Erlöse aus dem Abgang von Gegenständen des Sachanlagevermögens bei Buchgewinn (Verrechnung mit Konto 546) |
| 547 | Erlöse aus direkt abgeschriebenen Forderungen |
| 548 | Erträge aus der Auflösung oder Herabsetzung von Rückstellungen |
| 549 | Andere periodenfremde Erträge |
| 55 | Erträge aus Beteiligungen |
| 56 | Erträge aus anderen Finanzanlagen |
| 57 | Sonstige Zinsen und ähnliche Erträge |
| 571 | Zinserträge |
| 573 | Diskonterträge |
| 578 | Erträge aus Wertpapieren des Umlaufvermögens |
| 58 | Außerordentliche Erträge |

### Klasse 6

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 60 | Aufwendungen für Roh-, Hilfs- und Betriebsstoffe und für bezogene Waren |
| 600 | Aufwendungen für Rohstoffe und Fremdbauteile (Fertigungsmaterial) |
| 6001 | Bezugskosten |
| 6002 | Preisnachlässe und Rücksendungen |
| 6003 | Lieferskonti |
| 6004 | Lieferboni |
| 602 | Aufwendungen für Hilfsstoffe |
| 603 | Aufwendungen für Betriebsstoffe |
| 604 | Aufwendungen für sonstiges Material (z.B. Verpackungsmaterial) |
| 605 | Aufwendungen für Energie und Treibstoffe |
| 608 | Aufwendungen für Handelswaren |
| 61 | Aufwendungen für bezogene Leistungen |
| 610 | Fremdleistungen für Erzeugnisse |
| 613 | Instandhaltung und Reparaturen |
| 614 | Frachten und Fremdlager |
| 615 | Vertriebsprovisionen |
| 617 | Sonstige Aufwendungen für bezogene Leistungen |
| 62 | Löhne |
| 63 | Gehälter |
| 64 | Soziale Abgaben und Aufwendungen für Altersversorgung und Unterstützung |
| 640 | Arbeitgeberanteil zur Sozialversicherung |
| 642 | Beiträge zur Berufsgenossenschaft |
| 644 | Aufwendungen für Altersversorgung |
| 649 | Aufwendungen für Unterstützung |
| 65 | Abschreibungen |
| 650 | Abschreibungen auf Sachanlagen |
| 651 | Abschreibungen auf immaterielle Vermögensgegenstände des Anlagevermögens |
| 652 | Abschreibungen für Aufwendungen der Ingangsetzung |
| 653 | Abschreibungen auf Vermögensgegenstände des Umlaufvermögens, soweit diese die üblichen Abschreibungen überschreiten |
| 654 | Abschreibungen auf geringwertige Wirtschaftsgüter |
| 66 | Sonstige Personalaufwendungen |
| 67 | Aufwendungen für die Inanspruchnahme von Rechten und Diensten |
| 670 | Mieten, Pachten |
| 671 | Leasing |
| 675 | Kosten des Geldverkehrs |
| 677 | Rechts- und Beratungskosten |
| 679 | Sonstige Aufwendungen für die Inanspruchnahme von Rechten und Diensten |
| 68 | Aufwendungen für Kommunikation |
| 680 | Büromaterial |
| 682 | Gebühren |
| 685 | Reisekosten |
| 686 | Bewirtung und Repräsentation |
| 687 | Werbung |
| 688 | Spenden |
| 689 | Sonstige Aufwendungen für Kommunikation |
| 69 | Aufwendungen für Beiträge und Sonstiges sowie Wertkorrekturen und periodenfremde Aufwendungen |
| 690 | Versicherungsbeiträge |
| 692 | Beiträge zu Wirtschaftsverbänden und Berufsvertretungen |
| 693 | Verluste aus Schadensfällen |
| 695 | Abschreibungen auf Forderungen |
| 6951 | Abschreibungen auf Forderungen wegen Uneinbringlichkeit |
| 6952 | Einstellung in Einzelwertberichtigungen |
| 6953 | Einstellung in Pauschalwertberichtigungen |
| 696 | Verluste aus dem Abgang von Gegenständen des Sachanlagevermögens |
| 6961 | Erlöse aus dem Abgang von Gegenständen des Sachanlagevermögens bei Buchverlust (Verrechnung mit Konto 696) |
| 698 | Zuführung zu Rückstellungen für Gewährleistung |
| 699 | Periodenfremde Aufwendungen |

### Klasse 7

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 70 | Betriebliche Steuern |
| 702 | Grundsteuer |
| 703 | Kraftfahrzeugsteuer |
| 707 | Verbrauchsteuern |
| 708 | Sonstige betriebliche Steuern |
| 709 | Steuernachzahlungen und -rückerstattungen bei betrieblichen Steuern |
| 74 | Abschreibungen auf Finanzanlagen und auf Wertpapiere des Umlaufvermögens |
| 75 | Zinsen und ähnliche Aufwendungen |
| 751 | Zinsaufwendungen |
| 753 | Diskontaufwendungen |
| 76 | Außerordentliche Aufwendungen |
| 77 | Steuern vom Einkommen und Ertrag |
| 770 | Gewerbesteuer |
| 771 | Körperschaftsteuer |
| 772 | Kapitalertragsteuer |
| 779 | Steuernachzahlungen und -rückerstattungen bei Steuern vom Einkommen und Ertrag |

### Klasse 8

| Nummer im Plan | Bezeichnung im Plan |
| --- | --- |
| 80 | Eröffnung/Abschluss |
| 800 | Eröffnungsbilanz |
| 801 | Schlussbilanz |
| 802 | G+V |

## 5. Themen

### 5.1 Kontenrahmen, Buchungssatz, Bestand und Erfolg

Die Vorlesung Teil 1 (`Finanzbuchfuehrung_Vorlesung_neu_Teil 1-2.pdf`) führt die Doppik ohne Kontonummern ein. Jeder Vorfall trifft mindestens zwei Konten, Notationsform „Soll an Haben“, auch zusammengesetzt (PDF-Seite 31). Vier erfolgsneutrale Fälle: Aktivtausch, Passivtausch, Aktiv-Passiv-Mehrung, Aktiv-Passiv-Minderung (PDF-Seiten 22–25). Beispiele ohne Nummer: Bank an Forderungen 2.000 €; Verbindlichkeiten a.LL. an Verbindlichkeiten gegenüber Kreditinstituten 10.000 €; Maschinen an Verbindlichkeiten a.LL. 15.000 €; Verbindlichkeiten gegenüber Kreditinstituten an Bank 5.000 €.

Anfangsbestände stehen auf der Bilanzseite des Kontos. Mehrungen auf derselben Seite, Minderungen gegenüber. Abschluss: Schlussbilanzkonto an Aktivkonten, Passivkonten an Schlussbilanzkonto (PDF-Seite 33). Aufwand im Soll, Ertrag im Haben. Abschluss: Ertragskonto an GuV, GuV an Aufwandskonto; bei Gewinn GuV an Eigenkapital, bei Verlust Eigenkapital an GuV (PDF-Seiten 34–36). Privat nur bei Personenunternehmen, Unterkonto, am Jahresende: bei Entnahmen größer als Einlagen „Eigenkapital an Privatkonto“, sonst umgekehrt (PDF-Seite 42).

Teil 2 gibt denselben Abschluss mit Nummern (`Fibu neu_Tei 2.pdf`, PDF-Seiten 32–34): 8020 GuV an Aufwand, Ertrag an 8020 GuV, 8020 an 3000 bei Gewinn, 3000 an 8020 bei Verlust, 8010 SBK an aktive Bestände, passive Bestände an 8010.

Durchgerechnetes Abschlussbeispiel ohne Kontonummern: PDF-Seite 37 von Teil 1. Aufwendungen Rohstoffe 20.000, Hilfsstoffe 10.000, Gehälter 50.000, Löhne 20.000, Abschreibungen 25.000, Betriebssteuern 12.000, Reisekosten 3.000, Werbung 8.000. Erträge Umsatzerlöse 155.000, Zinsen 3.000, Miete 5.000. GuV-Summe 163.000, Gewinn 15.000, Eigenkapital-Schlussbestand 215.000. Löhne und Gehälter sind dort zwei Konten.

Offen: die Einführungsaufgaben auf den PDF-Seiten 26 und 29–30 sowie 38–41 von Teil 1 sind leere Tabellen. Eine Lösung liegt nicht bei.

### 5.2 Umsatzsteuer, Vorsteuer, Zahllast

Allphasen-Netto-Umsatzsteuer, Steuersätze 19 % und 7 % nach § 12 UStG (`Fibu neu_Tei 2.pdf`, PDF-Seite 3). Konto 2600 Vorsteuer, aktives Bestandskonto. Konto 4800 Umsatzsteuer, passives Bestandskonto. Der Plan führt je ein Konto, nicht je Satz ein eigenes. Ein Zahlenbeispiel mit 7 % kommt in keinem PDF vor.

Grafik PDF-Seite 4: Eingang netto 1.000 plus 190 Vorsteuer, Ausgang netto 1.500 plus 285 Umsatzsteuer, Differenz 95 als Zahllast. Kein Buchungssatz auf dieser Grafik.

Buchungsregel PDF-Seite 5:

- Zahllast: 4800 Umsatzsteuer an 2600 Vorsteuer in Höhe der Vorsteuer; dann 4800 Umsatzsteuer an 2800 Bank in Höhe des Rests.
- Vorsteuerüberhang: 4800 Umsatzsteuer an 2600 Vorsteuer in Höhe der Umsatzsteuer; dann 2800 Bank an 2600 Vorsteuer in Höhe des Rests.

Sachentnahme, dieselbe Vorlesung PDF-Seite 6: `3001 Privat 1190€ an 5000 Umsatzerlöse 1000€` und `4800 Umsatzsteuer 190€`. Geldentnahme auf derselben Folie: `3001 Privat 1000€ an 2008 Bank 1.000 €`. Die Bank ist sonst 2800. Geldeinlage: `2800 Bank an 3001 Privat 5.000 €`.

Verkauf PDF-Seite 12: `2400 Forderungen aLL an 5xxx Umsatzerlöse` und `4800 Umsatzsteuer`; bei Barzahlung 2820 statt 2400. 5000 eigene Erzeugnisse, 5010 Handelswaren.

Musterlösung mit Beträgen, `Lösungen Fibu 6_Übungen.pdf`, Seite 1, Aufgabe 4 a: `2400 Ford 75.800€ an 5000 UE 63.697,48€` und `4800 USt 12.102,52€`. 63.697,48 plus 12.102,52 ist 75.800.

Aufgabe 8 derselben Lösung passiviert die Zahllast in einem Satz: `4800 UST 44650€ an 4830 Verb FB 44650€`. Die Vorlesung zeigt die zwei Schritte über 2600 und danach Bank oder Rest. 4830 ist die vierstellige Form von 483 „Sonstige Verbindlichkeiten gegenüber Finanzbehörden“. Die Lösung nennt den Verrechnungssatz mit 2600 nicht. Widerspruch in der Technik, nicht in der Kontonummer 4800.

`Übungsaufgaben Zahllast und Preisnachlässe.pdf`, sichtbare Aufgabe 1, gibt T-Konten vor: 2600 Soll 2800 / 991,80 und 4400 / 3.431,40; 4800 Haben 2820 / 4.870,00 und 2800 / 12.130,70. Gefragt ist die buchhalterische Zahllast und die Passivierung. Eine Lösung liegt nicht bei.

Offen: kein 7-%-Beispiel. Passivierung der Zahllast über 4830 steht nur in der Lösung zu Aufgabe 8, die Zwei-Schritt-Regel nur in der Vorlesung.

### 5.3 Warenbewegung, Bezugskosten, Preisnachlässe

Getrennte Verbuchung, PDF-Seite 7: Einkauf auf das Aufwandskonto zu Anschaffungskosten netto, Verkauf auf das Ertragskonto zu Verkaufspreisen netto. Formeln ohne Nummer: Wareneingang plus Vorsteuer an Verbindlichkeiten; Forderungen an Umsatzerlöse plus Umsatzsteuer.

Werkstoffarten, PDF-Seite 8, nur als Grafik: Rohstoffe, Hilfsstoffe, Betriebsstoffe, Fremdbauteile, sonstiges Material. Keine Nummern. Im Plan: 200 / 600 Rohstoffe und Fremdbauteile, 202 / 602 Hilfsstoffe, 203 / 603 Betriebsstoffe, 204 / 604 sonstiges Material, 221 / 608 Handelswaren, 605 Energie und Treibstoffe.

Anschaffungsnebenkosten § 255 Abs. 1 HGB, PDF-Seite 9. Bestandteile: Transport, Zoll, Verpackung, Transportversicherung, Aufstellung und Montage. Rabatte und Skonti mindern. Buchungsbeispiel, bestandsorientiert:

`2000 Rohstoffe 10.000 € an Verbindlichkeiten a.LL. 12.495 €`, dazu `2001 Bezugskosten 500 €` und `2600 Vorsteuer 1.995 €`.

10.000 plus 500 ist 10.500 netto, 19 % davon ist 1.995, brutto 12.495. Bezugskosten liegen hier auf 2001, dem Bestandskonto.

Nachträgliche Nachlässe, PDF-Seite 10: Rabatt bei Rechnungsstellung wird nicht gesondert gebucht. Bonus, Skonto und Mängelnachlass werden netto erfasst, die Steuer wird korrigiert, Unterkonten 2003 oder 6003. Lieferantenskonto, PDF-Seite 11: Verbindlichkeit 11.900 brutto, 2 % Skonto = 238 brutto = 200 netto plus 38 Vorsteuer, Zahlung 11.662.

`4400 Verbindlichkeiten a.LL. 11.900 € an 2800 Bank 11.662 €`, `6003 Skonto 200 €`, `2600 Vorsteuer 38 €`.

Dieselbe Vorlesung bucht den Einkauf mit 2001 und den Skonto mit 6003. 2001 ist Bestand, 6003 ist Aufwand. Die Folie sagt dazu, nachträgliche Nachlässe gingen auf 2003 oder 6003. Sie führt nicht aus, wann welche Nummer gilt.

`Lösungen Übungsaufgaben Teil 3.pdf` bucht den Einkauf verbrauchsorientiert. B2: `6000 Aufw. Rohstoffe 8.000 €` und `2600 Vorsteuer 1.520 € an 4400 Verbindlichkeiten a. LuL 9.520 €`; Fracht `6001 Bezugskosten 400 €` und `2600 Vorsteuer 76 € an Verbindlichkeiten a. LuL 476 €`. Anschaffungskosten 8.400 €. B3 Rücksendung: `4400 … 1.190 € an 6002 Rücksendung 1.000 €` und `2600 Vorsteuer 190 €`. B5 Skonto: `4400 … 11.900 € an 2800 Bank 11.662 €`, `6003 Rohstoffe 200 €`, `2600 Vorsteuer 38 €`. Der Betrag und die Nummer 6003 stimmen mit der Vorlesung überein. Das Wort „Rohstoffe“ an 6003 widerspricht dem Plan (6003 ist Lieferskonti) und der eigenen Lösung B6, die „6003 Skonto“ schreibt.

B6: Listenpreis 12.000 minus 20 % = 9.600, plus Fracht 300 = 9.900, USt 1.881, Rechnung 11.781. Buchung `6000 … 9.900` und `2600 … 1.881 an 4400 … 11.781`. Skonto 2 % brutto 235,62, netto 198, USt 37,62, Überweisung 11.545,38. Endgültige Anschaffungskosten 9.702. B7 bis B9 sind der Verkauf: Sofortrabatt schon im Nettopreis (`2400 21.420 an 5000 18.000` und `4800 3.420`), Rücksendung `5001 Rücksendungen 2.000` und `4800 380 an 2400 2.380`, Kundenskonto `2800 Bank 18.468,80`, `5002 Kundenskonti 480`, `4800 Umsatzsteuer 91,20 an 2400 19.040`.

`Lösungen Fibu 6_Übungen.pdf`, Seite 3, Kopfzeile: „Hinweis: Nur verbrauchsorientierte Buchung!“ Die Aufgaben 4, 5 und 6 des Blatts „neue Vorlesung“ verlangen beide Verfahren, die Aufgaben 7 bis 9 das bestandsorientierte. Die Lösung zeigt nur die Verbrauchssätze, auch bei 7 bis 9. Bestandsorientiert ausgerechnet ist in den Lösungen damit nicht. Das eine bestandsorientierte Zahlenbeispiel bleibt die Vorlesungsbuchung 2000 / 2001 / 2600.

Dieselbe Lösung, Verkaufsskonto Aufgabe 9.2: `2800 Bank 11662€ an 2400 Ford 11900€`, `5002 Skonto 200€`, `2600 VSt 38€`. Aufgabe 9.3 aus dem Kontoauszug Wipper GmbH (alter Saldo 4.791,20, Gutschrift Fritzenschrift KG 2.507,33 mit dem Vermerk 2 % Skonto, neuer Saldo 7.298,53): `2800 Bank 2507,33€ an 2400 Ford 2558,50€`, `5002 Skonto 43€`, `2600 VSt 8,17€`. Die Gutschrift wegen Mängeln in Aufgabe 9.1 derselben Lösung mindert 4800: `5001 Preisnachlass 900€` und `4800 USt 171€ an 2400 Ford. 1071€`. Die Vorlesung und die Teil-3-Lösung B9 mindern beim Kundenskonto ebenfalls 4800. Die Fibu-6-Lösung mindert beim Kundenskonto 2600 und bei der Mängelgutschrift 4800. Das ist ein Widerspruch in derselben Datei und gegen die Vorlesung. Es wird keine Seite ausgewählt.

Weitere Sätze derselben Lösung, die der Plan nicht als Zeile hat: Hilfsstoffe `6020` plus `6021 Bezugskosten`; Betriebsstoffe `6030`; Rücksendung `6032`; Bonus `6034`. Aufgabe 9.8 und 9.9 sollten bestandsorientiert gebucht werden und sind in der Lösung auf 6034 und 6001 gebucht.

Kontoauszug Aufgabe 7 Punkt 7, Blatt „neue Vorlesung“, PDF-Seite 3: alter Saldo 19.710,50 H, Eingang Hans Kempf GmbH 7.840,90 H, Tilgung Darlehen 4.000,00 S, Feuerversicherung 810,90 S, „Umsatzprovision an Mitarbeiter Meißner einschließlich 19 % USt“ 2.380,00 S, neuer Saldo 20.360,50 H. Lösung: `2800 an 2400` 7.840,90; `4200 Darlehen 4000 an 2800`; `6900 Versicherungen 810,90 an 2800`; `6150 Provisionen 2380 an 2800`. Der Beleg sagt 19 % USt in den 2.380 €. Die Lösung bucht den Bruttobetrag auf 6150 und keine Vorsteuer. 4200 ist die vierstellige Form von 42; die Lösung nennt das Konto „Darlehen“, der Plan „Verbindlichkeiten gegenüber Kreditinstituten“.

Punkt 4 der Aufgabe lautet „Banküberweisung des Kunden der Rechnung aus 4“. Punkt 4 verweist damit auf sich. Die Lösung zahlt 7.401,80, den Bruttobetrag aus Punkt 3.

Punkt 1 derselben Lösung schreibt „260 VSt“ statt 2600. Der Betrag 256,50 ist 19 % von 1.350.

Heizöl, Aufgabe 4 d: netto 5.300, Vorsteuer 1.007, brutto 6.307. Die Beträge passen zu 19 %. Das Konto ist `6500 Aufw. Energie`. Im Plan ist 650 „Abschreibungen auf Sachanlagen“ und 605 „Aufwendungen für Energie und Treibstoffe“. Die Lösung und der Plan widersprechen sich. Dieselbe Lösungsdatei bucht Abschreibungen ebenfalls auf 6500 (Aufgaben 5 und 6).

Ausbildungsvergütung, Aufgabe 4 b: `6300 Gehälter 650€ an 2800 Bank 630€`. Der Satz ist nicht ausgeglichen. Die Aufgabe nennt 650 € und keinen zweiten Betrag.

Fertigungslöhne, Aufgabe 8: `6300 Löhne 150000€ an 2800 Bank 150000€`. Im Plan ist 62 Löhne und 63 Gehälter. Die Lösung schreibt Löhne auf 6300. Teil 1, PDF-Seite 37, führt Löhne und Gehälter als zwei Konten. Die Lösung und der Plan widersprechen sich.

### 5.4 Bestandsveränderungen

Vorlesung PDF-Seite 13. Lagerkonten 2100 und 2200. Bestandsmehrung, Absatzmenge kleiner als Produktionsmenge: `2100/2200 an 52.. Bestandsveränderungen`, Abschluss `52.. an 8020`. Bestandsminderung: `52.. an 2100/2200`, Abschluss `8020 an 52..`. Das Konto ist gemischt: Minderungen im Soll, Mehrungen im Haben. Die letzte Stelle von 52.. bleibt auf der Folie offen. Der Plan hat 521 unfertige und 522 fertige Erzeugnisse, vierstellig 5210 und 5220.

`Lösungen Übungsaufgaben Teil 3.pdf`, A1, fertige Erzeugnisse Mehrung 13.500: `2200 Fertige Erzeugnisse 13.500 € an 5220 Bestandsveränderungen 13.500 €`. Das folgt der Vorlesung. Unfertige Erzeugnisse Minderbestand 4.500: `2100 Bestandsveränderungen 4.500 € an 5210 Unfertige Erzeugnisse 4.500 €`. Hier trägt 2100 den Namen Bestandsveränderungen und 5210 den Namen der Erzeugnisse. Die Vorlesung und die fertige Zeile derselben Lösung machen es umgekehrt. A2 wiederholt die Vertauschung nur bei den unfertigen Erzeugnissen: fertige Minderung `5220 an 2200` wie die Vorlesung, unfertige Mehrung `5210 Unfertige Erzeugnisse an 2100 Bestandsveränderungen`. Die Lösung widerspricht sich selbst. Keine Zeile wird hier korrigiert.

`Lösungen Fibu 6_Übungen.pdf`, Aufgabe 8: Anfangsbestand fertige Erzeugnisse 51.000, Inventur 17.000, Minderung 34.000. `5220 BV FE 34000€ an 2200 FE 34000€`. Das folgt der Vorlesung. Aufwand 289.000 (75.000 plus 30.000 plus 150.000 plus 34.000), Ertrag 340.000, Gewinn 51.000. Abschluss `8020 GuV an Aufwand`, `5000 an 8020`, `8020 51000 an 3000`.

`Übungsaufgaben Bestandsveränderungen.pdf` hat andere Zahlen (unfertige 75.710 auf 80.430, fertige 57.500 auf 66.840, Aufwand 521.300, Ertrag 804.890) und keine Lösung. Die Konten werden dort nur mit Namen verlangt, nicht mit Nummern.

### 5.5 Anschaffungskosten und lineare Abschreibung

§ 255 Abs. 1 HGB, PDF-Seite 14: Kaufpreis, Anschaffungsnebenkosten, nachträgliche Anschaffungskosten, abzüglich Anschaffungspreisminderungen, einzeln zurechenbar, bis zur Betriebsbereitschaft.

Formel, PDF-Seite 15: jährliche AfA = (Anschaffungskosten − Restwert) / Nutzungsdauer in Jahren. Beispiel ohne Restwert: Maschine 50.000 € netto, 5 Jahre, jährliche AfA 10.000 €. Buchung: `6500 Abschreib. SA 10.000 € an 0710 Maschinen 10.000 €`. Pro rata temporis: im Zugangsjahr monatsgenau ab dem Anschaffungsmonat. Die Formel enthält einen Restwert; keines der Zahlenbeispiele setzt einen Restwert größer als null ein.

Musterlösung Teil 3, C1: Listenpreis 60.000 minus 5 % Rabatt 3.000 = 57.000, minus 2 % Skonto 1.140, plus Transport 1.500, Fundament 2.500, Montage 2.000, Anschaffungskosten 61.860. Nicht aktiviert: Kreditzinsen 800 und Schulung 600. C2: Maschine AK 48.000, 8 Jahre, Satz 12,5 %, Jahres-AfA 6.000. Zugang 1. April 2024, Jahr 2024: 6.000 × 9/12 = 4.500. Buchung: `6500 Abschreibungen auf Sachanlagen 4.500 € an 0710 Maschinen 4.500 €`. 2025: 6.000. Restbuchwert 31.12.2025: 37.500. C3: Pkw 15. Oktober 2025, AK 36.000, 6 Jahre, Anschaffungsmonat zählt voll, 2025 also 3/12 = 1.500, Restbuchwert 34.500, 2026 volle 6.000. C4: 10 % linear, Nutzungsdauer 10 Jahre, nach 4 Jahren Restbuchwert 7.200, ohne Buchungssatz.

`Lösungen Fibu 6_Übungen.pdf`, Aufgabe 5: a) 930 / 12,33 % = 7.542,58 € Anschaffungskosten. b) 57.000 über 6 Jahre, jährliche AfA 9.500, bereits abgeschrieben 19.000, also 2 Jahre. c) Großrechner AK 42.000, sieben Jahre, Kauf 15. Juli: Jahr 1 AfA 3.000, Jahre 2–7 je 6.000, Jahr 8 AfA 3.000, danach Restbuchwert 0. Das ist der monatsgenaue Verlauf über die ganze Nutzungsdauer, ohne Buchungssatz. Juli zählt als voller Monat; der 15. wird nicht tageweise gerechnet. Aufgabe 6.1: Pkw 27.996 netto, Vorsteuer 5.319,24, Anzahlung Kasse 15.000, Bank 8.000, Rest Verbindlichkeit 10.315,24. `0840 Fuhrpark 27.996` und `2600 VSt 5.319,24 an 2820 Kasse 15.000`, `2800 Bank 8.000`, `4400 Verb. 10.315,24`. AfA 27.996 / 6 = 4.666: `6500 Abschreibung 4.666 an 0840 Fuhrpark 4.666`. Aufgabe 6.2: 48.500 minus Rabatt 3.880 minus Skonto 892,40 plus Überführung 410 plus Zulassung 118,40 = 44.256. AfA 7.376: `6500 an 0840`.

Die Klausur, Aufgabe 6, verlangt ebenfalls direkte lineare Abschreibung und nennt das Wort „direkte Abschreibung“. Eine Lösung der Klausur liegt nicht bei. Konto 361 „Wertberichtigungen zu Sachanlagen“ kommt in keinem Buchungssatz vor.

### 5.6 Degressive Abschreibung und Wechsel

PDF-Seite 16: fester Prozentsatz auf den Restbuchwert des Vorjahres. Für Anschaffungen vom 1. Juli 2025 bis 31. Dezember 2027: bis zum Dreifachen des linearen Satzes, höchstens 30 %. Wechsel zur linearen AfA jederzeit zulässig und sinnvoll, sobald die lineare Abschreibung der restlichen Nutzungsdauer höher ist als der degressive Betrag. Kein Zahlenbeispiel, kein Buchungssatz.

PDF-Seite 17 ist ein leeres Arbeitsblatt. Schmia KG kauft am 10.1. einen Pkw für 54.000 netto zuzüglich 390 Überführung und 210 Zulassung, bar. Verlangt werden der Buchungssatz am Kauftag, die AfA des ersten Jahres linear und degressiv, danach der Verlauf über sechs Jahre in drei Spalten (linear, degressiv, Wechsel degressiv nach linear) und der Buchungssatz der linearen AfA am 31.12. des ersten Jahres. Die AfA-Tabelle auf der Folie markiert „Personenkraftwagen und Kombis“ mit 6 Jahren. Ein degressiver Prozentsatz steht auf der Folie nicht. Die Zellen sind leer. Eine Lösung liegt nicht bei.

Die Musterklausur, Aufgabe 10, setzt für eine andere Anlage 25 % vom jeweiligen Buchwert und den späteren Wechsel zur linearen Methode. Sie verlangt die Beträge 2026, 2027 und 2028 und die Buchung der Abschreibung 2028, direkt. Eine ausgerechnete Lösung liegt nicht bei.

Es gibt damit eine Regel und zwei ungelöste Aufgaben. Es gibt keine durchgerechnete degressive Tabelle und keinen degressiven Buchungssatz in den Unterlagen.

### 5.7 Geringwertige Wirtschaftsgüter

PDF-Seite 18, § 6 EStG, alles netto:

- unter 250 €: sofort Aufwand im Erwerbsjahr, Beispiel Bürobedarf, kein Kontoname
- 250,01 € bis 800 €: Sofortabschreibung auf dem Konto „GWG“ am Jahresende; selbständig nutzbar, beweglich, abnutzbar
- alternativ 250,01 € bis 1.000 €: Sammelposten, 20 % pro Jahr linear über 5 Jahre, unabhängig von der tatsächlichen Nutzungsdauer

Kein Betrag, kein Buchungssatz, keine Nummer. Im Plan stehen 089 „Geringwertige Wirtschaftsgüter“ und 654 „Abschreibungen auf geringwertige Wirtschaftsgüter“. Die Folie zitiert diese Nummern nicht. Eine Musterlösung zu GWG liegt nicht bei.

### 5.8 Vorratsbewertung: Durchschnitt, FIFO, LIFO

PDF-Seite 19, § 256 HGB, nur das Verfahren, ohne Zahl und ohne Buchung.

- Durchschnitt: mathematischer Mittelwert aus Anfangsbestand und allen Zugängen. Genannt für Siloware, Treibstoffe, Massengüter.
- FIFO: die zuerst angeschafften Mengen gelten als zuerst verbraucht. Der Endbestand wird zu den letzten Preisen bewertet.
- LIFO: die zuletzt angeschafften Mengen gelten als zuerst verbraucht. Steuerlich nur, wenn es der Lagerlogik entspricht.

`Bewertung UV.pdf`, eine Seite: Anfangsbestand 2 kg / 44.000 €, 1. Zugang 1 kg / 30.000, 1. Abgang 1 kg, 2. Zugang 1 kg / 36.000, 2. Abgang 1 kg, 3. Zugang 1 kg / 32.000, 4. Zugang 1 kg / 38.000, Wareneinsatz = Abgänge 2 kg, Endbestand 4 kg. Frage: „Bewertung nach gewogenem Durchschnitt, Lifo, Fifo?“ Keine Lösung, kein Konto, kein Buchungssatz.

Die Klausur, Aufgabe 7 d, verlangt die Abwertung von Handelswaren von 40.000 auf 36.500 und einen Buchungssatz. Weder Konto noch Lösung stehen in den Unterlagen. 653 ist im Plan die außerplanmäßige Abschreibung auf Umlaufvermögen; die Klausur zitiert 653 nicht.

### 5.9 Einzel- und Pauschalwertberichtigung

PDF-Seite 20, drei Stufen. Einwandfreie Forderungen zum vollen Nennbetrag brutto; Pauschalwertberichtigung aus Erfahrungswerten möglich. Zweifelhafte Forderungen: Bruttobetrag auf 2410, `2410 Zw. Ford. an 2400 Forderungen`. Uneinbringlich: vollständige Abschreibung netto plus Umsatzsteuer-Korrektur. Ein Betrag steht auf dieser Folie nicht.

PDF-Seite 21, EWB netto, Umsatzsteuer erst bei endgültigem Ausfall. Beispiel: Forderung 11.900 brutto, 10.000 netto, erwartete Zahlung 40 %, Ausfall 6.000 netto. Schritt 1 der Folie: `2400 Zw. Ford. 11.900 € an 2400 Ford. 11.900 €`. Schritt 2: `6952 Einstellung in die EWB 6.000 € an 2410 Zw. Ford. 6.000 €`. Schritt 1 verwendet zweimal 2400 und widerspricht der vorherigen Folie, die 2410 an 2400 bucht. Schritt 2 erkennt 2410, nicht 367. Im Plan ist 367 „Einzelwertberichtigung zu Forderungen“ und 6952 „Einstellung in Einzelwertberichtigungen“. Die Musterbuchung trifft 367 nicht. Die Folie und der Plan widersprechen sich in der Gegenkonto-Frage. Zusätzlich widerspricht Schritt 1 der eigenen Folie davor.

PDF-Seite 22, PWB: Netto-Restbestand der einwandfreien Forderungen, Erfahrungssatz 2 % von 100.000 = Soll-PWB 2.000, alter Stand 1.500, Nachbuchung 500: `6953 Einstellung in 500 € an 2400 Ford. 500 €`. Im Plan ist 368 „Pauschalwertberichtigungen zu Forderungen“ und 6953 „Einstellung in Pauschalwertberichtigungen“. Die Musterbuchung trifft 368 nicht und mindert 2400. Dieselbe Gegenkonto-Frage wie bei der EWB, unbeantwortet aus den Unterlagen.

PDF-Seite 23: Zahlung auf eine teilabgeschriebene Forderung löst die Wertberichtigung bis zu deren Höhe auf. Darüber hinaus Ertrag 5450 oder periodenfremder Aufwand 6990. Umsatzsteuerkorrektur erst, wenn der Ausfall endgültig feststeht. Fünf Übungen ohne Lösung, darunter eine „erstmalige PWB“ von 3 % auf Forderungen 511.700 brutto, bei der der Text den erwarteten Ausfall 72.000 netto „Rückstellungsbetrag“ nennt.

Eine zweite, mit dem Plan übereinstimmende Musterbuchung über 367 oder 368 liegt nicht bei.

### 5.10 Fremdwährung

PDF-Seite 24, nur Verbindlichkeiten. Höchstwertprinzip § 253 Abs. 1 HGB, Ansatz zum Erfüllungsbetrag. Steigt der Erfüllungsbetrag, ist der höhere Betrag anzusetzen; sinkt er, gilt das Beibehaltungsgebot. Ausnahme Restlaufzeit unter einem Jahr: Ansatz zum Devisenkassamittelkurs am Bilanzstichtag. Disagio kann als aktiver Rechnungsabgrenzungsposten aktiviert und über die Laufzeit linear abgeschrieben werden. Konto 291 steht im Plan. Ein Disagio-Betrag und ein Buchungssatz stehen nicht in den PDFs.

Die Klausur, Aufgabe 3: Handelswaren 20.000 USD, Rechnung 15.11.2026, fällig 15.02.2027, Kurs am 15.11.2026 „1 EUR = 1,25 USD“, am 31.12.2026 „1 EUR = 1,16 USD“, Zugang zum Kurs des 15.11., keine Einfuhrumsatzsteuer. Gefragt sind der Bilanzansatz am 31.12.2026 mit Begründung und der Buchungssatz. Eine Lösung und ein Konto für die Kursdifferenz stehen nicht in den Unterlagen. Der Plan enthält kein Devisen- oder Währungskonto. Forderungen in Fremdwährung kommen als Buchungsbeispiel nicht vor. Das Niederstwertprinzip für Aktiva wird allgemein genannt (`Finanzbuchfuehrung_Vorlesung_neu_Teil 1-2.pdf`, PDF-Seite 21, und die EWB-Folie), ohne Fremdwährungsforderung.

### 5.11 Rückstellungen

PDF-Seite 25, § 249 HGB: ungewisse Verbindlichkeiten oder drohende Verluste. Genannt werden Garantie, Prozesskosten, Steuernachzahlungen, drohende Verluste aus schwebenden Geschäften, unterlassene Instandhaltung innerhalb von drei Monaten. Abgrenzung: Verbindlichkeiten sind in Höhe und Fälligkeit bekannt.

PDF-Seite 26, durchgerechnet. Bildung: `6770 Rechtskosten 8.000 € an 3900 Sonst. Rückstellungen 8.000 €`. Verbrauch in gleicher Höhe: `3900 an 2800 Bank 8.000 €`. Rechnung 10.000: `3900 8.000` und `6990 Periodenfremder Aufwand 2.000 an 2800 10.000`. Rechnung 6.000: `3900 8.000 an 2800 6.000` und `5480 Ertr. Aufl. RS 2.000`.

Im Plan ist 39 „Sonstige Rückstellungen (z.B. für Gewährleistung)“, 677 „Rechts- und Beratungskosten“, 548 die Auflösung von Rückstellungen, 699 periodenfremde Aufwendungen, und zusätzlich 698 „Zuführung zu Rückstellungen für Gewährleistung“. Die Musterbuchung verwendet 6770 und 3900, nicht 698.

Die Klausur, Aufgabe 7 c: Garantiequote 1,5 % auf 400.000 netto, Rückstellung zum 31.12.2026, ohne Kontonummer und ohne Lösung. Welche der beiden Planpositionen 698 oder 3900/6770 die Klausur meint, steht in den PDFs nicht.

### 5.12 Rechnungsabgrenzung

PDF-Seite 27, § 252 HGB. Transitorisch: Zahlung vor dem Stichtag. Antizipativ: Zahlung nach dem Stichtag. Vier Typen: ARAP, PRAP, sonstige Forderung, sonstige Verbindlichkeit.

PDF-Seite 28, ARAP: Versicherungsprämie 1.200 im Dezember für Januar bis März. `2900 ARAP 1.200 € an 6900 Versicherungen 1.200 €`. Im Folgejahr `6900 an 2900`. PRAP: Miete 800 im Dezember für Januar im Voraus erhalten. `5400 Mietertrag 800 € an 4900 PRAP 800 €`. Im Folgejahr `4900 an 5400`.

PDF-Seite 29, sonstige Forderung: Zinsen 500, Gutschrift erst im Januar. `2690 Sonstige Ford. 500 € an 5710 Zinsertr. 500 €`, Zahlung `2800 Bank 500 an 2690`. Sonstige Verbindlichkeit: Dezember-Miete 1.000, Überweisung im Januar. `6700 Mietaufwand 1.000 € an 4890 Sonst. Verb. 1.000 €`, Zahlung `4890 an 2800`.

PDF-Seite 30 ist eine Übung mit vier Sachverhalten (Lagermiete 2.500 im Monat, am 1.12. überwiesen 7.500 für drei Monate; Darlehenszinsen 3.000 im Monat, am 1.12. 18.000 für sechs Monate; Miete 3.000 für Dezember erst im Januar; Zinsen 12.000 erst im Januar). Keine Lösung.

Die Klausur, Aufgaben 2 und 7 a und 7 b, fragt Abgrenzung ohne Kontonummer und ohne Lösung. Die vier Typen sind in der Vorlesung mit Betrag und Buchungssatz belegt. Die Klausuraufgaben sind es nicht.

Prüfungshinweis PDF-Seite 36: bei der EWB-Einstellung wird die Umsatzsteuer nicht korrigiert. ARAP ist Ausgabe im alten Jahr für Aufwand im neuen Jahr und ist nicht mit der sonstigen Forderung zu verwechseln.

### 5.13 Jahresabschluss, Reihenfolge

PDF-Seite 31: Inventur und Rohbilanz; dann Bewertung (AfA, Boni, Skonti, EWB/PWB, Rückstellungen, ARAP/PRAP) und Inventurdifferenzen; dann GuV und Schlussbilanz. Die einzelnen Glieder haben die Buchungen aus den vorigen Abschnitten. Ein geschlossener Zahlenabschluss mit allen diesen Schritten in einem Fall liegt nicht bei. Aufgabe 8 der Fibu-6-Lösung ist der umfangreichste abgeschlossene Fall und enthält Wareneinkauf, Verkauf, Löhne, eine Bestandsverminderung, die Zahllast und den Gewinnabschluss, nicht AfA, EWB, Rückstellung oder Abgrenzung.

## 6. Gibt es ein durchgerechnetes Buchungsbeispiel?

„Ja“ heißt: Betrag und Buchungssatz stehen ausgerechnet in einem PDF. „Aufgabe“ heißt: die Zahlen stehen in einer Aufgabe, die Lösung nicht. Ein Widerspruch bleibt auch bei „Ja“ ein Widerspruch und ist oben genannt.

| Thema | Durchgerechnete Buchung in den PDFs |
| --- | --- |
| Lineare Abschreibung | Ja. Vorlesung 50.000 / 5 Jahre, `6500 an 0710` 10.000. Lösungen Teil 3 C2 und Fibu 6 Aufgabe 6 |
| Degressive Abschreibung | Nein. Regel und leeres Blatt, Klausuraufgabe 10 ohne Lösung |
| Wechsel degressiv nach linear | Nein. Regel und Klausuraufgabe 10 ohne ausgerechnete Jahre |
| Monatsgenaue Abschreibung | Ja, nur linear. Teil 3 C2 (9/12) und C3 (3/12); Fibu 6 Aufgabe 5 c als Tabelle ohne Buchungssatz |
| Anschaffungskosten | Ja. Vorlesung Rohstoffe mit Fracht; Teil 3 C1 und B6; Fibu 6 Aufgabe 6.2 |
| GWG | Nein. Drei Schwellen, kein Betrag, keine Nummer, kein Satz |
| EWB | Ja, und im Widerspruch zum Plan. `6952 an 2410`, nicht an 367; Schritt 1 bucht 2400 an 2400 |
| PWB | Ja, und im Widerspruch zum Plan. `6953 an 2400`, nicht an 368 |
| Fremdwährungsforderungen | Nein |
| Fremdwährungsverbindlichkeiten | Nein als Buchung. Regel und Klausuraufgabe 3, kein Differenzkonto |
| ARAP | Ja. `2900 an 6900` 1.200 und die Auflösung |
| PRAP | Ja. `5400 an 4900` 800 und die Auflösung |
| Sonstige Forderungen | Ja. `2690 an 5710` 500 |
| Sonstige Verbindlichkeiten | Ja. `6700 an 4890` 1.000 |
| Rückstellungen | Ja für Prozesskosten: `6770 an 3900` 8.000, drei Auflösungsfälle. Gewährleistung und Konto 698 ohne Musterbuchung |
| FIFO, LIFO, gewogener Durchschnitt | Nein. Verfahren und eine ungelöste Mengentabelle, keine Buchung |
| Bezugskosten | Ja, beide Verfahren an verschiedenen Stellen. Bestand: `2001` in der Vorlesung. Verbrauch: `6001` in den Lösungen. Die Lösung zu Aufgabe 9 zeigt das verlangte Bestandsverfahren nicht |
| Warenbewegung | Ja. Einkauf, Verkauf, Rabatt, Rücksendung, Skonto, mit den unter 5.3 genannten Widersprüchen beim Verkaufsskonto |
| Vorsteuer und Umsatzsteuer | Ja, 19 %. Zahllast-Regel und mehrere Sätze. Kein 7-%-Beispiel |
| Bestandsveränderungen | Ja für fertige Erzeugnisse (`2200` / `5220`). Die Lösungszeilen für unfertige Erzeugnisse vertauschen `2100` und `5210` |

## 7. Aufgaben und Aufgabentypen

Teil 1, ohne Kontonummern und ohne Lösung: Inventar und Bilanz aus einer Werkstattliste (PDF-Seite 16); zehn Bilanzveränderungen (PDF-Seite 26); Vier-Schritt-Methode zu denselben Fällen (PDF-Seiten 29–30); Gewinnermittlung mit leerem Journal (PDF-Seite 38); Eröffnung und Abschluss leerer T-Konten (PDF-Seiten 39–41).

`Übungsaufgabe Buchung T-Konten Einführung.pdf`: Anfangsbestände 2800 Bank 150.000 und 3000 Eigenkapital 150.000. Zehn Vorfälle nur mit Namen (IHK, Zinsen, Reparatur, Lohn, Kfz-Steuer, Mieteinnahmen, Feuerversicherung, Büromaterial, Provision, Inserat). Verlangt Buchungssätze, T-Konten und Abschluss. Keine Lösung.

`Übungsaufgaben Finanzbuchführung neue Vorlesung.pdf`: Aufgabe 1 vier Grundfälle; Aufgabe 2 warum Erfolgskonten keine Anfangsbestände haben und warum Aufwand im Soll steht; Aufgabe 3 drei kleine Sätze ohne Lösung; Aufgaben 4–9 mit Lösung in `Lösungen Fibu 6_Übungen.pdf`, mit den Widersprüchen aus Abschnitt 5. `Übungsaufgabe Abschreibung.pdf` wiederholt nur Aufgabe 5 und 6.

`Uebungsaufgaben_Finanzbuchhaltung zu Teil 3-2.pdf`: A1 und A2 Bestandsveränderungen, B1 bis B9 Warenverkehr, C1 bis C4 Anschaffungskosten und lineare AfA. Lösung in `Lösungen Übungsaufgaben Teil 3.pdf`.

`Übungsaufgaben Bestandsveränderungen.pdf` und `Bewertung UV.pdf`: ohne Lösung.

`Übungsaufgaben Zahllast und Preisnachlässe.pdf`, sichtbarer Text: T-Konten-Zahllast und Einkaufsfälle a bis g, ohne Lösung.

Vorlesung Teil 2, ohne Lösung: EWB/PWB-Fälle PDF-Seite 23, Abgrenzung PDF-Seite 30, AfA-Blatt PDF-Seite 17.

## 8. Musterklausur

`Musterklausur Finanzbuchhaltung neu.pdf`, drei Seiten, keine Lösung. Hinweise: Bilanzstichtag 31.12.2026, Wirtschaftsjahr gleich Kalenderjahr, Abschreibung monatsgenau ab dem Monat der Lieferung.

Aufgabentypen:

1. Bilanzveränderung zuordnen und begründen (Maschine auf Ziel; Bargeld von der Bank in die Kasse; Lieferantenrechnung überweisen).
2. Entscheidung zur Periodenabgrenzung: Miete 7.200 am 01.09.2026 für die Zeit bis 31.08.2027. Gefragt sind Bilanzposten und Betrag, keine Kontonummer.
3. Fremdwährungsverbindlichkeit, Daten in Abschnitt 5.10. Gefragt sind Bilanzansatz und Buchungssatz.
4. Wareneinkauf Handelswaren 8.000 netto auf Ziel, Rücksendung 1.190 brutto, 3 % Skonto, Überweisungsbetrag und Buchung.
5. Warenverkauf 40.000 netto, Rücksendung 2.500 netto, 2 % Skonto.
6. Anlage: Lieferung 09.04.2026, Listenpreis 30.000, Rabatt 10 %, Transport 900, Aufbau 1.600, Skonto 2 %, lineare AfA über 7 Jahre, direkte Abschreibung 2026.
7. Abgrenzung Mieteinnahme Garage; nachträgliche Darlehenszinsen; Garantierückstellung 1,5 % von 400.000; Abwertung Handelswaren 40.000 auf 36.500.
8. Drei einfache Sätze: Büromaterial bar 350 netto, Kundenzahlung 3.570, Gehälter 9.500.
9. T-Konten 2600 und 4800 nur aus den Steuerbeträgen der Aufgaben 4, 5, 6 und 8. Vorgegeben sind bereits 800,00 im Soll von 2600 und 2.600,00 im Haben von 4800. Verlangt werden Verrechnung, Abschluss des Vorsteuerkontos, Zahllast und Abschluss des Umsatzsteuerkontos über das Schlussbilanzkonto.
10. Anschaffungskosten einer Lagerregalanlage vom 05.08.2026 und degressive AfA 25 % mit späterem Wechsel, Nutzungsdauer 5 Jahre. Nicht einzubeziehen sind nach der Aufgabenformulierung die Posten, die der Bearbeiter begründet ausnimmt; die Aufgabenzeilen nennen Schulung 1.500 und Versicherungsprämie 400 neben Listenpreis, Rabatt, Fracht, Skonto und TÜV-Abnahme. Eine Lösung, welche Posten die Kursleitung streicht, liegt nicht bei. Die lineare Vergleichsrechnung für 2026 ist monatsgenau verlangt, ebenso die Buchung der Abschreibung 2028.

Die Klausur nennt Kontonummern nur in Aufgabe 9. Ein Lösungsschlüssel ist in den 13 Dateien nicht enthalten.

## 9. Formeln, soweit die PDFs sie hinschreiben

- Bilanz: Aktiva = Passiva. Eigenkapitalvergleich: EK Ende − EK Anfang + Entnahmen − Einlagen = Gewinn oder Verlust. GuV: Erträge − Aufwendungen = Gewinn oder Verlust. Teil 1, PDF-Seiten 18–19.
- Zahllast = Umsatzsteuer − Vorsteuer, auf der Grafik auch „19 % des Mehrwerts“. Teil 2, PDF-Seite 4.
- Jährliche lineare AfA = (Anschaffungskosten − Restwert) / Nutzungsdauer. Zugangsjahr monatsgenau ab dem Anschaffungsmonat; der Monat zählt voll (C3 und die Julitabelle der Fibu-6-Lösung).
- Degressiv: Prozentsatz auf den Restbuchwert des Vorjahres. Für die genannten Anschaffungsjahre höchstens das Dreifache des linearen Satzes und höchstens 30 %. Wechsel, wenn die lineare AfA der Restnutzungsdauer höher ist. Kein eingesetztes Zahlenbeispiel.
- GWG-Grenzen und Sammelposten 20 % über 5 Jahre, Abschnitt 5.7.
- PWB im Beispiel: Erfahrungssatz mal Netto-Restbestand der einwandfreien Forderungen. Das Beispiel rechnet 2 % von 100.000.
- EWB im Beispiel: Prozentsatz des erwarteten Ausfalls auf den Nettobetrag, hier 60 % von 10.000.
- Durchschnitt, FIFO und LIFO nur in Worten, Abschnitt 5.8.
- Ein Restwert größer als null, ein 7-%-Satz und ein Devisenkurs werden nicht in eine ausgerechnete Buchung eingesetzt. Die Klausur gibt Kurse vor und löst sie nicht.

## 10. Widersprüche, gesammelt

Keine dieser Stellen wird durch eine Wahl aufgelöst.

1. IKR-Klassensatz auf Folie 43 (Klasse 1 Umlaufvermögen, Klasse 2 Eigenkapital) gegen den Schulkontenrahmen und gegen die Buchungen 2000, 2400, 2600, 2800, 3000.
2. EWB-Schritt 1 bucht 2400 an 2400; die Folie davor bucht 2410 an 2400.
3. EWB-Schritt 2 bucht 6952 an 2410; der Plan führt 367 als Einzelwertberichtigung.
4. PWB-Beispiel bucht 6953 an 2400; der Plan führt 368.
5. Bestandsverminderung und -mehrung der unfertigen Erzeugnisse in der Teil-3-Lösung vertauschen 2100 und 5210. Die fertigen Zeilen und die Vorlesung tun das nicht.
6. Kundenskonto in `Lösungen Fibu 6_Übungen.pdf` mindert 2600. Dieselbe Datei mindert bei der Verkaufsgutschrift 4800. Vorlesung und Teil-3-Lösung B9 mindern beim Kundenskonto 4800.
7. Heizöl wird auf 6500 gebucht. 650 ist im Plan die Abschreibung auf Sachanlagen, 605 der Energieaufwand. Dieselbe Lösung bucht die AfA ebenfalls auf 6500.
8. Fertigungslöhne werden auf 6300 gebucht. 63 ist Gehälter, 62 ist Löhne.
9. Aufgabe 4 b ist nicht ausgeglichen: 650 an 630.
10. Aufgabe 9 verlangt an mehreren Stellen das bestandsorientierte Verfahren. Die Lösung erklärt, sie zeige nur das verbrauchsorientierte, und bucht auch die bestandsorientiert verlangten Sätze auf 6034 und 6001.
11. B5 nennt das Habenkonto „6003 Rohstoffe“. B6 und der Plan nennen 6003 Skonto bzw. Lieferskonti. Nummer und Betrag stimmen mit dem Skontobeispiel der Vorlesung überein, das Wort nicht.
12. Die Umsatzprovision auf dem Kontoauszug enthält 19 % USt. Die Lösung bucht 2.380 brutto auf 6150 ohne Vorsteuer.
13. Aufgabe 7 Punkt 4 verweist auf „die Rechnung aus 4“. Die Lösung zahlt den Betrag aus Punkt 3.
14. Zahllast: Vorlesung rechnet 2600 um und zahlt den Rest von 4800 an 2800. Aufgabe 8 der Lösung bucht den Saldo 4800 an 4830, ohne den Umrechnungssatz zu zeigen.
15. Bank in einem Privatentnahme-Satz ist 2008, sonst 2800.
16. Degressives Arbeitsblatt ohne Prozentsatz; Klausuraufgabe 10 setzt für eine andere Anlage 25 %. Das sind zwei Aufgaben, keine zwei Lösungen.
17. Gewährleistungsrückstellung: Plan 698, Vorlesungsbeispiel 6770 an 3900, Klausur ohne Nummer.
18. Direkte AfA ist die gebuchte und in der Klausur verlangte Form. Konto 361 kommt nicht in einem Satz vor.
