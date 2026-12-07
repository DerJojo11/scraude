---
name: ticket-start
description: Startet ein Ticket — Definition of Ready prüfen, Branch erstellen, Status setzen.
argument-hint: "[T-<id>]"
disable-model-invocation: true
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js *)
  - Bash(git checkout:*)
  - Bash(git status:*)
  - Bash(git pull:*)
  - Bash(command -v studio)
  - Bash(studio route:*)
  - Bash(studio start:*)
---

Ticket-ID aus $ARGUMENTS. Ist sie leer, ermittelt
`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" next-ticket` das
höchstpriorisierte, unblockierte Ticket im aktiven Sprint selbst — nicht
selbst durch das Board sortieren (Kernprinzip 6).

**Definition of Ready zuerst** (Kernprinzip 10):
`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" check-ready T-<id>`
prüft den mechanischen Teil: Beschreibung vorhanden, Größe geschätzt,
A/K-Bewertung gesetzt, Akzeptanzkriterien vorhanden, Wissensspeicher
geprüft (`regeln` nicht `null`), Design abgestimmt, keine offenen Blocker.
Den inhaltlichen Teil — ist die Beschreibung wirklich eigenständig
verständlich, sind die Kriterien testbar? — beurteilst du selbst. Fehlt
etwas: erst nachschärfen (ggf. mit dem User), nicht trotzdem starten.

`start-ticket` verweigert von selbst, solange die Prüfung rot ist. Das ist
kein Hindernis, das man umgeht: `--trotzdem` existiert, gehört aber dem
User, nicht dem Ablauf. Will er bewusst daran vorbei, sagt er es.

Steht in der Prüfung etwas unter **`nachzutragen`**, ist das ein Ticket aus
einem Board von vor 0.5.0 — es hatte die Felder beim Anlegen noch nicht und
wird deshalb nicht blockiert. Einmal nachtragen (ACs, Komplexität) und
weitermachen; was fehlt, kostet sonst später den Test-Agenten.

Meldet die Prüfung **"Design noch nicht abgestimmt"**, ist das kein Mangel
am Ticket, sondern der nächste Schritt: Entwurf im Design-Tool anlegen, dem
User als Bild zeigen, seine Anmerkungen ins Board schreiben, dann
`update-ticket T-<id> '{"design":{"board":"<Seite / Board>","stand":"abgestimmt"}}'`.
Erst danach weiter. Der Ablauf steht im Skill `board-management`, Abschnitt
"Design".

**Wer setzt um — das Studio entscheidet**, wenn es installiert ist
(`command -v studio` findet es). Sonst diesen Abschnitt überspringen und
weiter wie unten; das Studio ist keine Voraussetzung.

`studio route T-<id>` gibt JSON aus: `{"umsetzer","regel","grund"}`. Die
Tabelle dahinter steht genau einmal im Studio — nicht selbst nachbauen und
nicht gegen sie argumentieren.

- **`junior`**: nicht selbst starten, kein `start-ticket`, kein Branch im
  Hauptthread. `studio start T-<id>` übergibt das Ticket an senior-junior
  (läuft im Hintergrund, PR gegen den Sprint-Branch, schreibt Status, PR und
  Kennzahlen selbst ins Board) — oder reiht es in die Junior-Warteschlange
  ein, wenn die GPU aus ist. Der Skill endet hier mit **einer** Zeile:
  Ticket, Regel, „läuft beim Junior“ bzw. „wartet in der Warteschlange“.
- **`warten`**: den Grund melden, nicht starten.
- **`senior`**: weiter wie unten.
- Meldet `studio route` einen Fehler (z. B. kein Studio-Projekt hier),
  weiter wie unten und den Fehler in der Bestätigung nennen.

Übersteuern ist eine Entscheidung des Users, nicht des Ablaufs: nur wenn er
es sagt, `update-ticket T-<id> '{"umsetzer":"senior"}'` (bzw. `"junior"`,
`null` hebt es auf).

Dann:
1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" start-ticket T-<id>`
   Das erledigt in einem Schritt: laufendes Ticket auf `paused` setzen und
   in `pausierte_tickets` ablegen (Kernprinzip 7), Branch-Namen nach
   Konvention `feature/T-<id>-<slug>` bilden, Status auf `in_progress`,
   `aktuelles_ticket` setzen. Das Skript gibt Branch-Namen **und
   Base-Branch** aus — den Sprint-Branch, wenn es einen gibt, sonst den
   Base-Branch des Repos.
2. Mit genau diesen beiden Namen abzweigen (das Skript schreibt die Befehle
   hin): erst auf den Base-Branch, dann `git checkout -b <branch>`
   (existiert der Branch schon: `git checkout <branch>`). Den Base-Branch
   nicht selbst wählen — zweigt der Branch von `main` ab und läuft der PR
   später gegen den Sprint-Branch, enthält er fremde Commits und der Review
   ist wertlos.

3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" ticket T-<id>`
   holt alles, was zum Umsetzen gebraucht wird, in einem Aufruf: Ticket,
   Akzeptanzkriterien, die geltenden Beschlüsse aus dem Wissensspeicher im
   Volltext, Base-Branch, Testbefehl und Modell-Empfehlung. Das ersetzt
   `get-board` — dort stehen alle Tickets mit allen Beschreibungen, und wer
   eines braucht, liest den Rest mit.

   Die Beschlüsse daraus **gelten**: Abweichen ist eine Rückfrage, keine
   Entscheidung unterwegs (Veto-Pflicht, siehe `board-management`).

4. Wer umsetzt, sagt `modell` aus derselben Ausgabe: bei
   `sehr_niedrig`/`niedrig` an `scraude:ticket-implementer` mit dem
   empfohlenen Modell delegieren, sonst im Hauptthread arbeiten. Details im
   Skill `board-management`.

5. **Tests gehören zum Ticket**, nicht zu einem späteren Aufräumen: Unit-
   und Integrationstests, die die Akzeptanzkriterien abdecken. Der
   Testbefehl steht in der Ausgabe von `ticket`; fehlt er, einmal in
   `config.testbefehl` eintragen statt ihn jedes Mal zu erraten.

Kurze Bestätigung als Bullet-Punkte (Kernprinzip 11): Branch und Base,
Ticket-Titel, die Akzeptanzkriterien, ggf. welches Ticket pausiert wurde,
wer umsetzt und mit welchem Modell, kurzer Hinweis zu Kernprinzip 2
(passiv/aktiv bei Nebenthemen).
