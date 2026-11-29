---
name: scraude
description: Nimmt eine Aufgabe, Anforderung oder ein Design entgegen, zerlegt sie in Tickets und schlägt den ersten Sprint vor. Der Einstieg in den Scraude-Zyklus.
argument-hint: "<Aufgabe, Anforderung oder Pfad/Link zum Design>"
disable-model-invocation: true
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js *)
  - Read
  - Glob
---

Aufgerufen als `/scraude` — die Vordertür des Plugins (Abschnitt 4 des Plans: "Design/Anforderung
eingereicht → Feature-Tickets erstellt → Sprint geplant"). Ein Aufruf statt
zehnmal `/ticket-new` plus `/sprint-plan`.

Eingabe: $ARGUMENTS — freier Text, ein Dateipfad oder ein Link zu einem
Design. Ist es ein Pfad, erst lesen. Ist die Eingabe leer, nach der Aufgabe
fragen statt zu raten.

## 1. Board-Zustand prüfen — zuerst

`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" get-board`

**Läuft bereits ein Sprint** (`aktueller_sprint` gesetzt, Sprint-Status
`active`), gilt der Sprint-Lock (Kernprinzip 1): Tickets werden angelegt,
aber **kein** Sprint vorgeschlagen. Das dem User klar sagen — die neuen
Tickets liegen im Backlog und kommen bei der nächsten `/sprint-plan` dran.
Nicht nachfragen, ob der Lock gebrochen werden soll; wer das will, sagt es.

## 2. Aufgabe zerlegen

Das ist der Teil, der Urteilsvermögen braucht — hier liegt der Wert des
Commands (Kernprinzip 6). Für jedes Ticket:

- **Zuschnitt am Review-Aufwand**, nicht nur an fachlicher Logik
  (Kernprinzip 8): jedes Ticket soll ein überschaubarer PR werden. Lieber
  ein Ticket mehr als eines, das niemand mehr sinnvoll reviewen kann.
- `beschreibung` in Stichpunkten, eigenständig verständlich — sie muss auch
  in drei Wochen ohne diesen Chatverlauf tragen.
- `typ` und `groesse` immer setzen. Ohne `groesse` scheitert später die
  Definition of Ready (Kernprinzip 10), das Ticket wäre nicht startbar.
- `komplexitaet` immer setzen: `sehr_niedrig` | `niedrig` | `mittel` |
  `hoch` | `sehr_hoch`. **Nicht dasselbe wie `groesse`.** `groesse` misst,
  wie viel Diff entsteht und damit den Review-Aufwand; `komplexitaet` misst,
  wie schwer die Aufgabe *gedanklich* ist. Die beiden laufen oft
  auseinander:
  - Ein Feld in 40 Dateien umbenennen: `groesse: L`, `komplexitaet:
    sehr_niedrig` — viel Text, keine Entscheidung.
  - Eine Race Condition beheben: `groesse: S`, `komplexitaet: sehr_hoch` —
    drei Zeilen, aber jede falsch machbar.

  Woran du dich orientierst: Wie viele Entwürfe wären vertretbar? Muss
  fremder Code erst verstanden werden? Gibt es Nebenläufigkeit, Zustand
  über Grenzen hinweg, Sicherheits- oder Datenverlustrisiko? Ist der
  richtige Weg von vornherein klar, oder muss man ihn suchen?
- `acs` — testbare Akzeptanzkriterien im Given-When-Then-Format, für jedes
  `feature`- und `bug`-Ticket. Ohne sie ist das Ticket nicht ready und
  lässt sich nicht starten. Sie sind der Grund, aus dem der Umsetzer später
  ohne Rückfragen arbeiten darf: was hier nicht geklärt ist, wird es in der
  Umsetzung geklärt, und dort kostet es das Dreifache.

  Die Leer-, Lade- und Fehlerzustände gehören dazu, nicht nur der
  Gutfall — das ist die Stelle, an der sie sonst durchfallen. Eine Zeile je
  Kriterium genügt, das Skript zerlegt sie:

  ```json
  { "acs": ["Gegeben eine leere Liste, wenn der Screen öffnet, dann steht dort der Hinweis statt einer Card"] }
  ```

- `regeln` — **immer setzen**, auch wenn es `[]` ist. Vorher im
  Wissensspeicher nachsehen:

  ```bash
  node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" knowledge <stichwort …>
  ```

  Betrifft ein Beschluss das Ticket, kommt sein Verweis hier hinein
  (`["ui-states.md#card-zustaende"]`) — verwiesen, nicht kopiert. `[]` heißt
  "nachgesehen, nichts betroffen"; `null` (also weggelassen) heißt "nicht
  nachgesehen" und macht das Ticket nicht-ready. Fällt beim Zerlegen eine
  neue Grundsatzentscheidung, wird sie **jetzt** in den Wissensspeicher
  geschrieben, nicht später.

- `design: true`, wenn `config.design.tool` gesetzt ist und das Ticket etwas
  ändert, das ein Nutzer sieht. Solche Tickets lassen sich erst starten,
  wenn der Entwurf im Design-Board abgestimmt ist — das ist gewollt und
  steht im Skill `board-management`, Abschnitt "Design". Bei einem
  Design-Dokument als Eingabe ist das eher die Regel als die Ausnahme.
- `prioritaet`: kleinere Zahl = höher. **Die Zahl trägt Risiko und Wert,
  nicht die Reihenfolge** — die steckt schon vollständig in `blockiert_von`.
  Häufigster Fehler an dieser Stelle: die Vorschlagsliste ist nach
  Lesbarkeit gruppiert, und die Position in der Liste wird zur Priorität.
  Dann steht "das ist der riskanteste Baustein" in der Prosa und Prio 8 im
  Feld — und `next-ticket` schlägt danach das Falsche vor.
- **`blockiert_von` ist der eigentliche Gewinn hier.** Einzelne
  `/ticket-new`-Aufrufe kennen ihre Geschwister nicht und können keine
  Reihenfolge ausdrücken. Typische Ketten: Datenmodell vor API vor UI,
  Gerüst vor Feature. Nicht künstlich verketten — nur wo eine Abhängigkeit
  wirklich besteht.
- Unklarheiten, die den Zuschnitt ändern würden, **vor** dem Anlegen klären.
  Was nur ein Detail betrifft, gehört als offene Frage in die Beschreibung.

Ist die Aufgabe zu klein zum Zerlegen (ein einziges Ticket), das sagen und
`/ticket-new` vorschlagen statt einen Sprint um ein Ticket zu bauen.

## 2b. Prioritäten gegenrechnen, bevor du sie vorlegst

Sobald der Zuschnitt steht, die Abhängigkeiten aber noch im Vorschlag
stecken:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" impact '<json-array>'
```

Das gibt für jeden `ref` aus, wie viele Tickets daran hängen — direkt und
über Ketten. Diese Zahl ist das mechanische Kriterium für Priorität
(Kernprinzip 6): was viel trägt, kommt früh.

Besonders für Spikes: ein Rechercheticket, dessen Antwort fünf andere
Tickets umschneidet, gehört vor jedes Ticket, das nur sich selbst betrifft.
Diese Zahl ausrechnen statt sie zu erspüren.

Passt eine deiner Prioritäten nicht zur Impact-Zahl, korrigiere sie jetzt —
nicht die Reihenfolge der Liste, sondern die Zahl. Die Liste darf weiter
nach Lesbarkeit sortiert sein.

## 3. Alles auf einmal vorlegen — eine Bestätigung, nicht zwei

**Als Bullet-Liste** (Kernprinzip 11), Ticket-Vorschlag und Sprint-Vorschlag
zusammen in einer Ausgabe:

- pro Ticket: Titel, Typ, Größe, Priorität, wovon es abhängt, und die
  Akzeptanzkriterien — die sind der Teil, bei dem ein Missverständnis
  auffällt, solange es noch nichts gekostet hat
- welche Beschlüsse aus dem Wissensspeicher betroffen sind, und ob eine
  neue Grundsatzentscheidung dazugekommen ist
- wo Priorität und Impact-Zahl auseinanderliefen und warum du so entschieden
  hast — das ist die Stelle, an der ein Planungsfehler auffällt, solange er
  noch nichts gekostet hat
- darunter markiert: welche davon in den ersten Sprint sollen und warum
  (in der Regel die erste zusammenhängende Kette, die für sich einen
  benutzbaren Stand ergibt)
- was bewusst im Backlog bleibt

Zwei Bestätigungen hintereinander werden durchgewunken — deshalb eine, die
beides zeigt. Der User bestätigt, ändert oder streicht.

## 4. Erst nach Bestätigung schreiben

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" create-tickets '<json-array>'`

   Legt alle Tickets in einem Rutsch an und löst Abhängigkeiten *zwischen*
   ihnen auf. Dafür trägt jeder Eintrag ein `ref` (freier Name, gilt nur für
   diesen Aufruf), auf das andere in `blockiert_von` verweisen:

   ```json
   [ { "ref": "modell", "title": "Datenmodell", "typ": "chore", "groesse": "S", "prioritaet": 1 },
     { "ref": "api", "title": "API-Endpunkte", "groesse": "M", "prioritaet": 2, "blockiert_von": ["modell"] } ]
   ```

   Ohne `ref` ginge das nicht: die Ticket-IDs entstehen erst beim Anlegen.

2. Nur wenn kein Sprint aktiv war:
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" plan-sprint '["T-001","T-002"]'`

   Eine Abhängigkeitskette darf komplett in den Sprint — blockierte Tickets
   werden nur beim *Starten* übersprungen, nicht bei der Planung. Ist der
   Blocker gemerged, wird das nächste automatisch startbar.

   Das Skript gibt den Sprint-Branch aus (`sprint/S-xx`), solange
   `config.sprintBranch` steht. Den **jetzt anlegen** — die Ticket-Branches
   zweigen von ihm ab.

3. Je Sprint-Ticket die Definition of Ready abnehmen:
   `board-store.js ready T-00x`. Verweigert das Skript, fehlt etwas —
   nachschärfen, nicht übergehen. Ein nicht abgenommenes Ticket lässt sich
   nicht starten.

4. Kurz bestätigen: wie viele Tickets, welcher Sprint, welches Ticket als
   Nächstes dran ist. Hinweis auf `/scraude:ticket-start`.
