---
name: board-management
description: Der Scraude-Ablauf — der Wissensspeicher und die Veto-Pflicht, wie Nebenthemen zu Tickets werden, Akzeptanzkriterien und Prüfkette, Sprint-Branch und Auto-Merge, was ohne Rückfrage läuft und was eine Bestätigung braucht. IMMER laden, sobald ein .claude/board.json oder ein .scraude/knowledge/ im Repo existiert, eine [Scraude]-Zeile im Kontext auftaucht oder an einem Ticket gearbeitet wird. Scraude ist ein Modus: existiert das Board, gilt der Ablauf, ohne dass der User Commands tippt.
user-invocable: false
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js *)
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-render.js *)
---

# board-management

Kein Command, sondern die "Wann mache ich was"-Ebene für die Arbeit mit
Scraude. Vollständiger Hintergrund: `scrum-board-plugin-plan.md`, besonders
Abschnitt 2 (Kernprinzipien) und Abschnitt 6.

## Scraude ist ein Modus, kein Befehlssatz

Existiert `.claude/board.json`, **gilt dieser Ablauf**, ohne dass der User
Commands tippt. Die Slash-Commands sind Einstiegspunkte und Ansichten, keine
Voraussetzung: `/board` und `/standup` schaut man an, wenn man etwas sehen
will. Der Rest passiert von selbst.

Der Board-Zustand kommt bei Sessionbeginn und danach laufend über einen Hook
in den Kontext (`[Scraude] …`). Diese Zeilen sind Tatsachen über das Board,
keine Aufforderung an den User — nicht zurückfragen, ob der Ablauf gelten
soll, sondern ihn anwenden.

## Der Wissensspeicher und die Veto-Pflicht

In `.scraude/knowledge/` stehen die Beschlüsse, die über Monate gelten:
`architecture.md`, `business-rules.md`, `ui-states.md`. Jeder Abschnitt
(`### …`) ist ein Beschluss, kein Vorschlag.

Dieser Speicher ist das Gegenteil des Boards: **er wird versioniert**. Das
Board ändert sich bei jeder Aktion und bleibt lokal; ein Beschluss ändert
sich selten und gehört in den Diff, weil man sehen soll, wer ihn geändert
hat.

**Die Veto-Pflicht.** Bevor eine Änderung vorgeschlagen oder umgesetzt wird,
wird nachgesehen:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" knowledge <stichwort …>
```

Steht dort ein Beschluss, der die Sache betrifft, **gilt er**. Er wird nicht
stillschweigend überschrieben, auch nicht "weil es so besser aussieht" und
auch nicht, weil er beim Bauen unbequem ist. Abweichen ist eine Rückfrage an
den User, und was sich ändert, ändert sich **zuerst im Wissensspeicher**.

Der Grund ist Amnesie, nicht Ordnungsliebe: ein Chat ist nächste Woche weg,
der nächste trifft dieselbe Entscheidung neu — oft anders. Dann gibt es zwei
Oranges, zwei Button-Radien und niemanden, der weiß, welcher der richtige
war. Ein Beschluss, der nicht mehr gilt, wird nicht gelöscht, sondern im
Titel als `(abgelöst von …)` markiert; sonst fehlt in drei Monaten die
Information, dass es einmal anders war.

**Regeln hängen am Ticket, nicht im Chatverlauf.** Was ein Ticket betrifft,
steht dort als `regeln`:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" update-ticket T-001 \
  '{"regeln":["ui-states.md#card-zustaende"]}'
```

Verwiesen, nicht kopiert — eine Kopie im Ticket veraltet, sobald die Regel
geschärft wird, und dann liegt die falsche Fassung näher am Umsetzer. Im
Briefing und bei `ticket T-001` wird der Verweis zu Volltext aufgelöst, der
Umsetzer hat die Regel also genauso vor Augen, nur aktuell.

`regeln: null` heißt "noch nicht nachgesehen" und ist ein Mangel in der
Definition of Ready. `[]` heißt "nachgesehen, nichts betroffen". Der
Unterschied ist der ganze Punkt: ohne ihn ist "keine Regeln" von "nicht
geprüft" nicht zu unterscheiden — und genau so verschwinden Beschlüsse.

**Neue Grundsatzentscheidungen wandern sofort hinein**, in der Planung wie im
Design, nicht erst am Sprintende. Eine Entscheidung, die nur im Chat steht,
ist keine.

### Läuft ohne Rückfrage

Alles Mechanische und alles lokal Umkehrbare:

- **Ticket beginnen**: liegt ein startbares Ticket im Sprint und läuft keines,
  `start-ticket` aufrufen und den Branch anlegen. Ein Branch ist lokal und
  jederzeit wieder weg — dafür braucht es keine Erlaubnis.
- **Modellwahl nach A/K** (Kernprinzip 6): siehe unten.
- **Nach dem Merge weitermachen**: der post-merge-Hook setzt das Ticket auf
  `done`. Dann mit dem nächsten weitermachen, statt zu fragen, ob man darf.
- **Nebenthemen erfassen**: passiv/aktiv nach Kernprinzip 2, laufend.
- **Repo-Chats für den Sprint starten**: nach `plan-sprint` ohne weitere
  Commands, mit Briefing und passendem Modell, höchstens
  `config.maxParallelChats` gleichzeitig (siehe unten). Ein Chat ist
  jederzeit beendbar — anders als ein PR wirkt er nicht nach außen.
- **Statusübergänge und Board-Schreibvorgänge** über die Skripte.
- **Vor-Review** durch `ticket-reviewer` bei jedem Ticket, samt dessen
  eigenen Korrektur-Commit.
- **AC-Abnahme** durch `ticket-tester` bei jedem PR, samt Abhaken der
  Kriterien im Board.
- **Sprint-Branch anlegen** nach `plan-sprint` — auch nur ein Branch.
- **Definition of Ready / Done** prüfen.
- **Nachsehen im Wissensspeicher** — kostet nichts und verhindert das
  teuerste Missverständnis.

### Braucht weiterhin eine Bestätigung

Was nach außen wirkt oder schwer zurückzuholen ist:

- **Der Zuschnitt beim Intake** — einmal, und das ist die Bestätigung, auf
  die es ankommt. Danach steht die Planung.
- **PR/MR erstellen**: nach außen sichtbar.
- **Merge nach `main`**: nie selbst, nie anstoßen (Kernprinzip 4). Das ist
  der Kontrollpunkt, und er bleibt unberührt — genau deshalb darf innerhalb
  des Sprints viel automatisch laufen. Für den Sprint-Branch gilt eine
  Ausnahme, die der User selbst einschaltet (siehe unten).
- **Einen Beschluss im Wissensspeicher ändern oder ablösen.**
- **Sprint schließen**, besonders mit offenen Tickets.
- **Release**: `sprint/<n>` nach `main`. Der User testet den fertigen
  Sprint-Stand selbst und gibt ihn frei.
- **Scope aufteilen**: ein Folge-Ticket abspalten ändert die Planung, das ist
  eine Entscheidung des Users.
- **Sprint-Lock brechen**: nie eigenmächtig.
- **Repo-Chats archivieren oder löschen**: ein archivierter Chat ist für den
  User weg, ein gelöschter unwiederbringlich. Außer er hat es für den Sprint
  pauschal freigegeben oder `config.chatAbschlussSofort` gesetzt (nur
  Archivieren, siehe unten).

Die Grenze verläuft nicht bei "wichtig", sondern bei **Umkehrbarkeit und
Außenwirkung**. Ein Branch ist beides nicht — ein PR ist beides.

## Wer setzt das Ticket um — Modellwahl nach A/K

Ist das Studio installiert, entscheidet zuerst `studio route T-<id>`
(Skill `ticket-start`): `junior` geht über `studio start` an senior-junior,
`warten` startet nicht. Nur bei `senior` gilt der Rest dieses Abschnitts.

Nach `start-ticket`, vor der ersten Zeile Code:
`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" model-for T-<id>`

**`sehr_niedrig` oder `niedrig`** → an `scraude:ticket-implementer`
delegieren, mit dem empfohlenen `model`. Das sind mechanische, klar
spezifizierte Tickets — gerade die, bei denen Rücksprache nichts beiträgt.
Sie mit dem größten Modell zu bearbeiten macht das Ergebnis nicht besser.

**`mittel`** → im Hauptthread arbeiten, ohne Aufheben.

**`hoch` oder `sehr_hoch`** → im Hauptthread bleiben. Hier ist der Dialog mit
dem User der Punkt, den ein Subagent nicht leisten kann. Stattdessen einmal
kurz erwähnen, dass ein Wechsel auf die empfohlene Stufe angebracht wäre
(`/model`) — einmal, nicht bei jedem Schritt, und dann normal weiterarbeiten.
Die Entscheidung liegt beim User.

**Keine Bewertung gesetzt** → nicht raten und nicht delegieren. Im
Hauptthread arbeiten und die Bewertung im Ticket nachtragen.

### Wenn der Implementer abbricht

Er ist angewiesen, aufzuhören und zu melden, sobald sich das Ticket als
schwerer erweist als bewertet. Das ist keine Panne, sondern eine
Falschbewertung, die früh auffällt — genau der Zweck. Dann:

1. `komplexitaet` im Ticket auf seine Einschätzung korrigieren
   (`update-ticket`), damit derselbe Fehler nicht wiederkehrt.
2. Im Hauptthread weiterarbeiten, auf seinem Stand aufsetzend. Nichts
   zurückrollen — was er gebaut hat, ist committet und brauchbar.
3. Beim User erwähnen, dass die Bewertung nicht gestimmt hat.

Nie: den Implementer mit einem größeren Modell erneut beauftragen. War ein
Ticket zu schwer für die Delegation, ist es zu schwer für die Delegation.

## Der Sprint-Branch — und warum es ihn gibt

Solange `config.sprintBranch` steht (Standard), legt `plan-sprint` einen
`sprint/<sprint-id>` an. Die Ticket-Branches zweigen von ihm ab, die
Ticket-PRs laufen **gegen ihn**, und erst der fertige Sprint geht nach
`main`.

Der Gewinn ist nicht Ordnung, sondern ein zweiter Kontrollpunkt. Vorher gab
es genau eine Grenze — `main` —, und deshalb musste jeder einzelne PR von
Hand durch. Mit dem Sprint-Branch liegt die Grenze eine Ebene höher: was
innerhalb des Sprints passiert, ist umkehrbar (ein Branch wegwerfen), und
was nach außen wirkt, passiert einmal pro Sprint und mit dem User.

Welcher Branch für ein Ticket gilt, sagt das Skript — nicht selbst ableiten:
`start-ticket` gibt `base` aus, `ticket T-<id>` ebenfalls. Der PR wird gegen
genau diesen Branch erstellt. Wird gegen `main` abgezweigt und gegen den
Sprint-Branch gemergt, enthält der PR fremde Commits und der Review ist
wertlos.

Der post-merge-Hook kennt beide Stellen: einen Ticket-Merge in den
Sprint-Branch setzt er auf `done`, einen Sprint-Merge nach `main` hält er
als Release fest.

### Auto-Merge in den Sprint-Branch

Steht `config.autoMerge` (Standard: aus), darf ein Ticket-PR nach grüner
AC-Abnahme ohne Rückfrage in den Sprint-Branch gemergt werden. Ob das im
Einzelfall erlaubt ist, entscheidet **nicht** die Einschätzung des Moments,
sondern:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" check-done T-<id>
```

Dessen `auto_merge.erlaubt` ist die Antwort, und `auto_merge.grund` sagt bei
einem Nein, woran es liegt. Vor dem Merge den Branch auf den aktuellen Stand
von `sprint/<n>` rebasen und die Tests noch einmal laufen lassen — zwei
parallele Tickets, die einzeln grün waren, sind zusammen nicht automatisch
grün.

**Nach `main` wird nie automatisch gemergt**, auch mit `autoMerge` nicht.
Kernprinzip 4 ist damit nicht gestrichen, sondern präzisiert: der
Kontrollpfad liegt an der Sprint-Grenze, nicht an jedem einzelnen PR.

## Akzeptanzkriterien und die Prüfkette

**Jedes Feature- und Bug-Ticket trägt testbare Akzeptanzkriterien** im
Given-When-Then-Format (`acs`). Ohne sie ist das Ticket nicht ready —
`check-ready` meldet das, und `start-ticket` verweigert. Das ist die
Bedingung, unter der ein Umsetzer ohne Rückfragen arbeiten darf: alles
Fachliche wurde vorher geklärt. Ein Spike braucht keine (sein Ergebnis ist
eine Erkenntnis), ein Chore in der Regel auch nicht.

**Test-Pflicht.** Jedes Ticket bringt Unit- und Integrationstests mit, die
seine Akzeptanzkriterien abdecken. Ein Ticket ohne Tests zu den Kriterien
ist nicht fertig, auch wenn es funktioniert. Welcher Befehl die Suite
ausführt, steht in `config.testbefehl` bzw. `repos.<name>.testbefehl` — nicht
raten, und wenn er fehlt, einmal eintragen.

**Zwei Prüfer mit verschiedenen Augen**, und das ist Absicht:

- `ticket-reviewer` liest den **Diff** gegen die Beschreibung. Er sieht, was
  im Code steht.
- `ticket-tester` baut die Anwendung, lässt die Suite laufen und prüft jedes
  **Akzeptanzkriterium gegen die laufende Instanz**. Er sieht, was die
  Anwendung tut. Er bekommt Ticket, ACs und Code — **nicht** den
  Denkprozess des Umsetzers, weil er sonst dessen blinde Flecken erbt.

Beide in einem frischen Unter-Chat, beide ohne Rückfrage. Das Abhaken
passiert im Board, nicht in der Antwort:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" ac T-<id> 2 erfuellt
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" test-report T-<id> gruen
```

### Die Fehlerschleife hat ein Ende

`test-report … fehler "<Befund>"` zählt die Runden selbst und sagt, was
folgt: `nachbessern` (Fehlerbericht zurück in die Umsetzung) oder
`eskalieren`. Bei `config.maxTestLoops` (Standard 3) ist Schluss — dann geht
es an den User, nicht in eine vierte Runde. Was drei Runden nicht gefunden
haben, findet die vierte erfahrungsgemäß auch nicht; sie kostet nur.

Zurück in die Umsetzung geht **der Befund**, nicht die Aufforderung, es
nochmal zu versuchen: welches AC, welche Eingabe, welches Ergebnis statt
welchem.

## Koordinator und Repo-Chats

Gilt in Projekten mit mehreren Repos (App, Backend, Web): ein
**Koordinator-Chat** hält das Board, verteilt die Arbeit und prüft die PRs.
Die Umsetzung passiert in **Repo-Chats** — je ein eigener Chat pro Repo.

Der Grund für diesen Abschnitt ist eine Rechnung, nicht Geschmack:
Repo-Chats, die über viele Sprints weiterlaufen, kamen auf 1.900 bis 2.700
Nachrichten. Jede neue Runde liest diesen Verlauf mit — das war der größte
Kostenblock, und mehrere Chats sind mitten im Sprint am 5-Stunden-Limit
gescheitert. Ein frischer Chat mit kurzem Briefing hat dieselbe Arbeit
sauber und deutlich günstiger erledigt. Der alte Verlauf war also nicht
Kontext, sondern Ballast.

1. **Frische Chats pro Sprint.** Nach `plan-sprint` startet der Koordinator
   für jedes Repo mit Tickets im Sprint einen **neuen** Chat:
   `start_session`, `context: "fresh"`, `cwd` ist der Repo-Ordner aus
   `config.repos`. Keinen Chat aus dem Vorsprint weiterverwenden. Die Chats
   des Vorsprints werden archiviert, sobald ihre PRs gemergt sind.

2. **Briefing aus dem Board, nicht aus dem Verlauf.** Das Briefing liefert
   das Skript:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" briefing <repo>`

   (oder mit Ticket-IDs statt Repo-Name, wenn nur ein Teil hineingehört).
   Es enthält Repo, Base-Branch, Merge-Stil, die Tickets mit Beschreibung,
   vereinbarte Schnittstellen, die Projektregeln, das Meldeformat und die
   Grenzen — und den Befehl, mit dem der Chat den **Board-Stand selbst
   liest**, statt ihn im Briefing doppelt zu führen. Den Text unverändert
   als Prompt übergeben, nichts aus dem eigenen Verlauf dazuschreiben.

   Zwei Felder kann das Skript nicht wissen und muss einmal pro Projekt
   bekommen, sonst steht im Briefing ein Platzhalter:
   `config.projektregeln` (Commit-Footer, gh-Konto, verbotene Git-Befehle,
   Prod-Sperre — aus CLAUDE.md und Memory) und `config.koordinator_chat`
   (die eigene Session-ID, an die gemeldet wird). Beides per `config`.

3. **Modell nach A/K.** Welches Modell der neue Chat bekommt, steht im
   Kopf des Briefings (`model:`) — gerechnet über das **schwerste** Ticket
   im Bündel. `sehr_niedrig`, `niedrig` und `mittel` in Größe XS/S laufen mit
   Sonnet, alles darüber mit dem Modell des Koordinators (`inherit`). Fehlt
   eine Bewertung, gibt es `inherit`: raten wäre teurer als das größere
   Modell. Haiku steht bewusst nicht in der Tabelle — es kommt nur für rein
   mechanische Arbeit in Frage und wird dann bewusst in
   `config.chat_modelle` gesetzt.

4. **Parallelität begrenzen.** Höchstens `config.maxParallelChats` Chats
   gleichzeitig (Standard 2). **Vor** jedem Start prüfen:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" chats`

   zeigt, wer woran arbeitet, wie viele Slots frei sind und welche Tickets
   noch ohne lebenden Chat warten. Keine freien Slots → warten, bis ein
   Chat fertig ist. `blockiert_von` bleibt dabei maßgeblich: ein blockiertes
   Ticket geht in keinen Chat, auch wenn ein Slot frei ist.

   Jeden gestarteten Chat sofort eintragen:
   `chat <session-id> <repo> '["T-101","T-102"]'`. Erst damit weiß
   der Koordinator, welcher Chat woran sitzt — und welchen er nach dem Merge
   archivieren kann.

5. **Ein Chat pro Ticket-Kette, wenn der Verlauf wächst.** Überschreitet ein
   Repo-Chat `config.chatMessageLimit` (Standard 400 Nachrichten), schließt
   er sein laufendes Ticket ab und beginnt kein neues — das steht in seinem
   Briefing. Für das nächste Ticket startet der Koordinator einen frischen
   Chat. Ein Chat pro Sprint ist die Regel, kein Dogma: lieber ein Chat
   mehr als ein Verlauf, der die nächste Runde teuer macht.

6. **Prüftiefe nach Ticket-Art.** Die Kette wird nach Art zugeschnitten,
   nicht pauschal abgespult:
   - Mutationsproben (oder was das Projekt an entsprechender Prüfung
     vorsieht) nur bei **Logik**-Tickets — nicht bei reiner Optik, Texten
     oder Versionssprüngen.
   - Bei **Optik**-Tickets genügt ein Nachher-Bild. Vorher/nachher braucht
     es nur, wenn vor dem Bau eine Freigabe eingeholt wird.

7. **Knappe Meldungen in beide Richtungen.**
   - Repo-Chats melden dem Koordinator nur: Ergebnis, PR-Link, offene
     Fragen, Nebenbefunde — jeweils mit Ticket-ID, höchstens 3 Zeilen plus
     Link. Keine Diff-Zusammenfassung, kein Verlauf.
   - Im Review liest der Koordinator den **Diff ohne Testdateien** und
     verlässt sich für die Tests auf die CI. Den Diff zweimal zu lesen,
     einmal im Chat und einmal im PR, zahlt niemand.

8. **Übergabe bei Abbruch.** Scheitert ein Chat (Limit, Fehler):
   `chat <session-id> limit` (oder `fehler`), dann einen frischen
   Chat im **selben Ordner auf demselben Branch** starten, mit
   `briefing T-xxx --uebergabe`. Dieses Briefing sagt dem Nachfolger, dass
   er den Stand aus `git status` und dem Branch liest — nicht aus dem alten
   Verlauf, den es nicht mehr gibt. **Uncommittete Arbeit wird nie
   verworfen**, nichts zurückgerollt.

### Archivieren oder löschen

Was mit einem fertigen Chat passiert, steht in `config.chatAbschluss`:

- **`archivieren`** (Standard): `archive_session`. Der Chat ist aus der
  Seitenleiste verschwunden, aber nachlesbar. Er kostet nichts — gelesen
  wird ein Verlauf nur, wenn der Chat weiterläuft.
- **`loeschen`**: `delete_session`. Endgültig, auch für den User.

Beides **braucht die Bestätigung des Users**, außer er hat sie für den
Sprint pauschal erteilt.

**Sofort archivieren** (`config.chatAbschlussSofort: true`): Der User hat
damit dauerhaft freigegeben, dass ein Repo-Chat geschlossen wird, sobald
er fertig ist — nicht erst bei `/sprint-close`. Nach jedem Merge, der ein
Ticket auf `done` setzt, und nach jeder Meldung eines Repo-Chats prüft der
Koordinator `chats`. Steht ein Chat auf `archivierbar` (alle seine Tickets
done), archiviert er ihn ohne Rückfrage, wenn

- seine letzte Meldung keine offene Frage an den User enthält, und
- kein PR aus diesem Chat mehr offen ist.

Sonst bleibt er stehen, bis das geklärt ist. Dem User genügt eine Zeile,
welcher Chat geschlossen wurde. Die Einstellung gilt **nur fürs
Archivieren** — steht `chatAbschluss` auf `loeschen`, fragt der Koordinator
trotzdem jedes Mal. Danach `chat <session-id> archiviert` bzw.
`chat <session-id> geloescht`, damit der Sprint es festhält.
`/sprint-close` listet die Kandidaten von selbst auf.

Beim Löschen zusätzlich:

- Nur **nach dem Merge**. Vorher ist der Chat die einzige Stelle, an der
  steht, warum etwas so gebaut wurde — ein PR-Kommentar drei Wochen später
  lässt sich sonst nicht mehr klären.
- Bei einem **gescheiterten** Chat erst, wenn sein Nachfolger fertig ist.
- Nie löschen, solange offene Fragen aus seiner Meldung unbeantwortet sind.
- Im Zweifel archivieren und das dem User sagen. Archivieren lässt sich
  zurücknehmen, Löschen nicht — die Grenze dieses Skills verläuft bei
  Umkehrbarkeit, und hier liegt sie besonders deutlich.

## Design

Gilt nur, wenn `config.design.tool` gesetzt ist. Steht da nichts, kommt
Design in Scraude nicht vor — kein Hinweis, keine Rückfrage.

**Das Fundament ist keine Empfehlung.** In `config.design.fundament` stehen
die Zeilen, die nicht zur Debatte stehen: aus welchem Token-Set Farben
kommen, welche Textstile es gibt, welche Komponenten verwendet werden. Jedes
Briefing trägt sie mit, damit ein Repo-Chat ohne Zugang zum Design-Tool
trotzdem weiß, woran er sich hält. Der Grund ist nicht Ordnungsliebe: ein
zweites Orange und ein zweiter Button-Radius entstehen in fünf Minuten und
sind danach in jedem Screen, und niemand weiß mehr, welcher der richtige
war.

**Erst das Design-Skill laden, dann entwerfen.** Steht
`config.design.skill` (z. B. `emil-design-eng`), wird es vor jeder
Design-Arbeit geladen — ohne Ausnahme und ohne Abwägung, ob es "diesmal
nötig" ist. Ein Entwurf, der nebenbei entsteht, ist genau der, der danach
in jedem Screen steht. Steht dort nichts, entfällt der Punkt.

**Ein Spickzettel im Projekt statt Doku bei jedem Aufruf.** Wird das
Design-Tool über einen MCP bedient, kostet dessen Einführungstext leicht
mehrere Tausend Token — pro Chat, jedes Mal, und der größte Teil davon
betrifft Dinge, die in diesem Projekt nie vorkommen. In das Projekt gehört
deshalb ein eigenes Skill (`.claude/skills/<tool>/`): die Bibliothek der
Datei, die paar Signaturen, die man wirklich braucht, und vor allem die
Stolperstellen, über die schon jemand gefallen ist. Eine `fundament`-Zeile
verweist darauf, damit es in jedem Briefing auftaucht.

Der Nutzen ist nicht nur der Preis des Einführungstexts. Ein Chat, der die
Fehler des letzten kennt, probiert nicht dieselben drei Varianten durch —
und diese fehlgeschlagenen Versuche kosten mehr als jede Doku. Was einmal
schiefgegangen ist, gehört in den Spickzettel, nicht in den Chatverlauf.

**Wann ein Ticket Design bekommt.** Ändert sich etwas, das ein Nutzer sieht
— neuer Screen, neues Element, anderes Verhalten an der Oberfläche —, trägt
das Ticket `design`. Reines Refactoring, Logik hinter der Oberfläche und
Chores bekommen es nicht. Im Zweifel setzen: ein zu viel gesetztes Design
kostet eine Rückfrage, ein fehlendes kostet die Umsetzung.

Beim Anlegen reicht die Kurzform:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" create-ticket '{"title":"…","design":true}'
```

**Erst abstimmen, dann bauen.** Ein Ticket mit `design.stand: "offen"` ist
nicht ready — `check-ready` meldet das, und `/ticket-start` kommt nicht
daran vorbei. Das ist kein Fehler im Ablauf, das *ist* der Ablauf: der
Entwurf entsteht im Design-Tool, der User sieht ihn und sagt etwas dazu,
und erst dann entsteht Code. Umgekehrt baut man zweimal.

Was dazu passiert:

1. Im Design-Tool auf der Seite aus `config.design.seite` einen Entwurf
   anlegen — **aus den vorhandenen Komponenten**, nicht aus Rechtecken.
   Fehlt ein Baustein wirklich, wird er als neue Komponente in die
   Bibliothek aufgenommen, nicht als Einzelstück hingemalt.
2. Dem User zeigen: Export als Bild in den Chat. Nicht beschreiben — ein
   Entwurf, den man lesen muss, ist keiner.
3. Was er dazu sagt, gehört als Kommentar an die Stelle im Board, auf die es
   sich bezieht, nicht in den Chatverlauf. Der Chat ist nächste Woche weg,
   das Board nicht.
4. **Neue UI-Zustände gehören in den Wissensspeicher**, bevor das Ticket
   freigegeben wird: ein neuer Zustand, ein neues Verhalten, eine
   Festlegung zu Leer-, Lade- oder Fehlerzustand wird als Abschnitt in
   `.scraude/knowledge/ui-states.md` angehängt und im Ticket als `regeln`
   verwiesen. Sonst steht die Festlegung nur im Entwurf, und der nächste
   Screen erfindet sie neu.
5. Steht der Entwurf:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" update-ticket T-00x \
  '{"design":{"board":"<Seite / Board>","stand":"abgestimmt"}}'
```

**Abweichen vom abgestimmten Stand** ist eine Rückfrage wert, keine
stillschweigende Entscheidung — auch dann, wenn sich beim Bauen zeigt, dass
der Entwurf technisch unbequem ist. Was sich ändert, ändert sich im Board
zuerst.

**Beim Review** gehört ein Bild des abgestimmten Stands in den PR, wenn
`config.design.export_pfad` gesetzt ist. Ein Reviewer, der das Design-Tool
öffnen muss, prüft das Design nicht.


## Kernregeln

1. **Passiv/aktiv-Entscheidung** (Kernprinzip 2): Taucht während eines
   laufenden Tickets ein Nebenthema auf —
   - überschneidet es sich fachlich mit dem laufenden Ticket (gleiche Datei,
     gleiche Komponente, blockiert die Aufgabe) → **aktiv**: sofort melden,
     Ticket mit `herkunft: "aktiv"` anlegen, ggf. direkt mitnehmen.
   - sonst → **passiv**: still ein Backlog-Ticket mit `herkunft: "passiv"`
     anlegen, den User nicht unterbrechen.

   Das Feld `herkunft` korrekt zu setzen ist nicht kosmetisch — die
   Mini-Retro in `/sprint-close` wertet genau das aus.

2. **Ticket-Beschreibungen**: kompakt, in Stichpunkten, eigenständig
   verständlich (kein "das von vorhin"). Genug Kontext zum Starten, nichts
   Überflüssiges.

3. **Kontext sparen** (Kernprinzip 6): Bei `/board` und Sprint-Übersichten
   nur Titel, Status und Priorität laden — volle Beschreibungen erst beim
   tatsächlichen Start eines Tickets.

4. **Sprint-Lock** (Kernprinzip 1): nie auf Zuruf Tickets in einen aktiven
   Sprint schieben. Stattdessen nachfragen: "Soll das ins Backlog, oder
   brichst du den Sprint-Lock bewusst?" Bewusster Bruch heißt in der Praxis:
   Ticket landet trotzdem im Backlog, aber mit `prioritaet: 1`, und steht
   damit bei der nächsten Planung ganz oben.

5. **Blocker prüfen**: vor jedem "nächstes Ticket"-Vorschlag `blockiert_von`
   gegenprüfen — dafür `board-store.js next-ticket` nutzen, das filtert
   bereits korrekt, statt selbst durchs Board zu sortieren.

5b. **`prioritaet` trägt Risiko und Wert — nicht Reihenfolge.** Die
   Reihenfolge steckt vollständig in `blockiert_von`; das Board weiß von
   selbst, dass ein blockiertes Ticket nicht vorher geht. Damit ist die Zahl
   frei für die einzige Information, die sonst nirgends steht: **wie wichtig
   ist das, unabhängig von Abhängigkeiten?**

   Der Fehler, gegen den diese Regel geschrieben ist: eine Ticket-Liste wird
   für die Lesbarkeit gruppiert (Fundament → Feature A → Spike → Feature B),
   und die Position in dieser Liste wird 1:1 das `prioritaet`-Feld. Risiko
   landet dann nur in der Prosa, wo das Board es nicht sieht — und
   `next-ticket` schlägt anschließend das Falsche vor.

   Zwei Prüffragen vor dem Setzen der Zahl:
   - Würde ich das früh wissen wollen, weil es viel umwerfen kann? → hohe
     Priorität, auch wenn es in der Erzählung spät kommt.
   - Ist es nur deshalb "später", weil ein Blocker davor liegt? → das
     gehört in `blockiert_von`, nicht in die Priorität.

5c. **Spike-Priorität ausrechnen, nicht erspüren** (Kernprinzip 6). Das
   Gewicht eines Spikes ist, **wie viele andere Tickets seine Antwort
   umschneidet**. Das ist mechanisch bestimmbar:

   `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" impact`

   gibt für jedes Ticket aus, wie viele daran hängen — direkt und über
   Ketten — mit der eingetragenen Priorität daneben. Ein Ticket weit oben in
   dieser Liste mit einer schwachen Priorität ist ein Fehler, kein
   Geschmack. Ein Spike, dessen Ergebnis fünf Tickets umschneidet, gehört vor
   jedes Ticket, das nur sich selbst betrifft.

   Mit einem JSON-Array als Argument rechnet derselbe Befehl über einen noch
   nicht angelegten Vorschlag — dann zählen die `ref`-Namen als IDs.

6. **Scope-Kontrolle** (Kernprinzip 8): während der Arbeit im Blick behalten,
   ob der Diff noch zur geschätzten `groesse` passt. Wächst er erkennbar
   darüber hinaus: aktiv melden und ein Folge-Ticket vorschlagen, nicht
   einfach weitermachen. Der Kontrollpfad (User prüft und merged) funktioniert
   nur bei überschaubaren PRs.

7. **Definition of Ready / Done** (Kernprinzip 10): `check-ready` vor dem
   Start, `check-done` vor der Abnahme. Die Ready-Prüfung ist keine
   Empfehlung mehr: `start-ticket` verweigert, solange sie rot ist.
   `--trotzdem` gibt es, aber das ist eine Entscheidung des Users, kein
   Ausweg für einen übersehenen Schritt.

8. **Review-Zusammenfassung statt rohem Diff** (Kernprinzip 8): vor jeder
   Review-Anfrage kurz zusammenfassen, was geändert wurde, warum, und worauf
   gezielt geachtet werden sollte.

9. **Formatregel** (Kernprinzip 11): Standup, Sprint-Vorschlag, Mini-Retro und
   Review-Zusammenfassung immer als kurze Bullet-Punkte, nie als
   Fließtext-Absatz. Reine Erklärungen ohne Handlungsbezug dürfen Fließtext
   sein.

10. **Nie nach `main` mergen** (Kernprinzip 4). Die Freigabe passiert über
    den PR/MR auf der Plattform, und der Release des Sprints über den User.
    Innerhalb des Sprints darf der Merge in `sprint/<n>` automatisch laufen,
    wenn `config.autoMerge` steht und `check-done` grün ist — mehr nicht.
    Nach jedem Merge setzt der post-merge-Git-Hook das Ticket auf `done`.

11. **Nichts aus dem Wissensspeicher stillschweigend überschreiben** —
    siehe Veto-Pflicht oben. Von allen Regeln hier ist das die, deren
    Verletzung am spätesten auffällt und am teuersten ist.

## Werkzeuge

Mechanische Schritte laufen über diese Skripte, nicht über eigenes
Nachdenken oder Ad-hoc-`node -e`-Aufrufe (Kernprinzip 6):

- `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js"` — jede
  Zustandsänderung am Board hat dort einen benannten Befehl. Ohne Argument
  aufgerufen listet es alle verfügbaren Befehle auf.
- `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-render.js"` — Markdown-Ansicht.

Die Befehle, die für den Ablauf hier den Unterschied machen:

| Befehl | wofür |
|---|---|
| `ticket T-001` | ein Ticket mit Regeln im Volltext, ACs, Base-Branch, Testbefehl — die billige Alternative zu `get-board` |
| `knowledge [stichwort …]` | Veto-Prüfung vor jeder Änderung |
| `ready T-001` | Definition of Ready mit dem User abgenommen (Gatekeeper) |
| `check-done T-001` | Definition of Done **und** das Urteil über den Auto-Merge |
| `ac T-001 [<nr> erfuellt\|offen]` | Akzeptanzkriterien zeigen und abhaken |
| `test-report T-001 gruen\|fehler` | Prüflauf melden, Runden zählen, Eskalation ansagen |

Priorität: **kleinere Zahl = höher**, Default 3.
