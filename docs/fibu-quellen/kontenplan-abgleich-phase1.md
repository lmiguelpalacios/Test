# Kontenplan-Abgleich Phase 1

Der Schulkontenrahmen Industrie in `src/data/chart-of-accounts.ts` bleibt unverändert: 198 Nummern wie `KontenplanFibu-2.pdf`. Keine Nummer wird ergänzt, umbenannt oder gestrichen. Grundlage ist `docs/fibu-quellen/fachliche-referenz.md`.

## Entspricht dem Plan

Die 198 Nummern des Scans stehen im Code. Bezeichnungen sind ausgeschrieben, sachlich dieselben. Konto 300 fasst die drei Rechtsformzeilen zusammen. Die Asymmetrie 2003 Liefererskonti / 6003 Lieferskonti steht so im Plan.

## Nicht anlegen

| Nummer in einer Quelle | Warum nicht im Plan |
| --- | --- |
| 5012 | nur benannt, „Untergliederung wie 500“ |
| 6021, 6032, 6034 | nur in der Fibu-6-Lösung, analog 600 |
| 2008 | Tippfehler der Vorlesung; Bank ist 280 |
| Devisen-, Kurs-, Währungskonto | kein PDF nennt eines |

## Offene fachliche Punkte (Konten bleiben)

- 367 und 368: Planbestand EWB/PWB; die Vorlesungsmuster buchen 6952 an 2410 und 6953 an 2400.
- 698: Plan „Zuführung zu Rückstellungen für Gewährleistung“; die durchgerechnete Rückstellung der Vorlesung ist 677 an 39.
- 089 und 654: GWG im Plan, keine Musterbuchung.
- 361: Wertberichtigungen zu Sachanlagen, in keinem Satz.
- 21 / 521: Teil-3-Lösung vertauscht unfertige Erzeugnisse und Bestandsveränderung.
- 650 vs. 605: Fibu-6-Lösung bucht Heizöl auf 6500.
- 62 vs. 63: dieselbe Lösung bucht Löhne auf 6300.
- 6961: Planbezeichnung „Erlöse … bei Buchverlust“, Klasse 6; Code folgt dem Plan (`aufwand`).
- Vierstellige Schreibweise der Vorlesung: Plannummer mit Nullen aufgefüllt, noch nicht im Code abgebildet.

Klasse 9 und SKR 03/04 werden nicht angelegt.
