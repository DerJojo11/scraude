---
name: ticket-review
description: Bringt das laufende Ticket in den Review — Definition of Done prüfen, PR erstellen, Review-Zusammenfassung liefern.
argument-hint: "[T-<id>]"
disable-model-invocation: true
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js *)
  - Bash(git push:*)
  - Bash(git diff:*)
  - Bash(git status:*)
  - Bash(gh pr create:*)
  - Bash(glab mr create:*)
  - Bash(gh pr merge:*)
  - Bash(git add:*)
  - Bash(git commit:*)
  - Bash(git rebase:*)
  - Bash(git fetch:*)
---

Ticket-ID aus $ARGUMENTS, sonst `aktuelles_ticket` aus dem Board.

## 1. Vor-Review durch den ticket-reviewer — immer, ohne Rückfrage

Alle Änderungen committen, dann den Agenten `scraude:ticket-reviewer`
beauftragen. Ihm übergeben, was `board-store.js ticket T-<id>` ausgibt:
Ticket-ID, Titel, `beschreibung`, Akzeptanzkriterien, die geltenden
Beschlüsse im Volltext, `typ`, `groesse`, `komplexitaet`, Branch **und
Base-Branch**. Den Diff holt er sich selbst — gegen den Base-Branch, nicht
gegen `main`.

Mit welchem Modell er läuft, sagt dir das Board:
`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" model-for T-<id>` —
diesen Wert als `model` beim Beauftragen übergeben. Ein mechanisches Ticket
braucht keinen teuren Reviewer, ein kniffliges schon. Kommt keine
Empfehlung zurück (`komplexitaet` nicht gesetzt), ohne Override beauftragen
und die fehlende Bewertung im Ticket nachtragen.

Warum ein eigener Agent und nicht du selbst: du hast den Code geschrieben und
teilst dessen blinde Flecken. Der Agent hat den Verlauf nicht gesehen — genau
das ist sein Wert. Ihn zu überspringen, weil "der Diff ist klein", hebt den
Nutzen auf.

Er behebt mechanisch Eindeutiges selbst in einem eigenen Commit und meldet
alles, was eine Abwägung braucht. Sein Bericht ist **Material für den User**,
kein Urteil: seine Befunde ersetzen den Review nicht, sie lenken ihn.

Was du mit seinem Bericht machst:
- **Behoben**: unverändert in die Zusammenfassung übernehmen, damit der User
  weiß, welcher Commit nicht von der eigentlichen Arbeit stammt.
- **Nicht abgedeckt**: das ist ein Stopp-Signal. Fehlt etwas aus der
  Beschreibung, wird das erst erledigt, bevor der PR entsteht — oder
  bewusst mit dem User als Folge-Ticket abgetrennt.
- **Prüfen**: fließt in die "worauf besonders achten"-Sektion ein.
- **Scope / Größe**: mit dem User besprechen und ggf. Folge-Ticket anlegen.
  Nie stillschweigend übergehen (Kernprinzip 8).

Widersprichst du einem seiner Befunde, gilt das nicht automatisch — du hast
den Kontext, aber auch das Motiv. Im Zweifel gehört der Punkt in die
Zusammenfassung, statt dass ihr das unter euch ausmacht.

## 2. Definition of Done prüfen (Kernprinzip 10)

Den mechanischen Teil sagt das Skript:
`node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" check-done T-<id>` —
alle Akzeptanzkriterien abgehakt, grüner Prüflauf gemeldet, Design
abgestimmt. Abgehakt werden die Kriterien vom Test-Agenten (Abschnitt 5),
nicht hier und nicht aus der eigenen Überzeugung heraus.

Dazu, und das beurteilst du selbst:

- Keine offenen TODO-Kommentare mehr im Diff
- **Tests zu jedem Akzeptanzkriterium**: Unit- und Integrationstests, die es
  abdecken. Ein Ticket, das funktioniert, aber seine Kriterien nicht
  testbar festhält, ist nicht fertig — beim nächsten Umbau fällt es
  stillschweigend wieder um.
- Wurde ein Beschluss aus dem Wissensspeicher berührt? Steht er noch, oder
  wurde er unterwegs faktisch geändert? Im zweiten Fall: **nicht im PR
  erklären**, sondern mit dem User klären und, wenn er bleibt, zuerst in
  `.scraude/knowledge/` ändern.
- Diff passt zur geschätzten `groesse` (Kernprinzip 8). Ist er erkennbar
  größer: melden und ein Folge-Ticket vorschlagen, statt alles in einen PR
  zu packen.
- Bei `typ: "spike"` ersetzt "Erkenntnisse dokumentiert" das übliche
  Done-Kriterium — kein Code-Deliverable nötig.
- Trägt das Ticket ein `design`: Stimmt das Gebaute mit dem überein, was im
  Board abgestimmt wurde, und kommen Farben, Textstile und Komponenten aus
  dem Fundament (`config.design.fundament`)? Eine Abweichung ist keine
  Kleinigkeit, die man im PR erklärt — sie gehört vorher mit dem User
  geklärt und, wenn sie bleibt, zuerst ins Board.
  Ist `config.design.export_pfad` gesetzt: den abgestimmten Stand als Bild
  dorthin exportieren und mitcommitten. Das Bild ist der Grund, warum ein
  Reviewer das Design überhaupt beurteilen kann.

## 3. Review-Zusammenfassung (Kernprinzip 8 + 11) — als Bullet-Punkte, nie als
Absatz, und *bevor* der User vor den Diff gesetzt wird:
- Was geändert wurde
- Warum
- Worauf gezielt geachtet werden sollte: unsichere Annahmen, Edge Cases,
  Stellen mit erhöhtem Fehlerrisiko

## 4. PR erstellen (Kernprinzip 4)

Review passiert auf der Plattform, nicht im Chat:
1. `git push -u origin <branch>`
2. `gh pr create` bzw. `glab mr create` mit der Review-Zusammenfassung als
   PR-Body, **gegen den Base-Branch aus `board-store.js ticket T-<id>`** —
   das ist der Sprint-Branch, wenn es einen gibt (`gh pr create --base
   sprint/S-xx`), sonst der Base-Branch des Repos. Nicht gegen `main`
   defaulten; ein PR gegen den falschen Branch zeigt fremde Commits.
   Erst den User fragen, bevor der PR tatsächlich erstellt wird — ein PR ist
   nach außen sichtbar.
3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" review-ticket T-<id> "<pr-url>"`

Ist weder `gh` noch `glab` verfügbar: `review-ticket` ohne URL aufrufen,
`pr_url` bleibt `null`, Fallback ist der lokale Merge nach Chat-Freigabe.

## 5. AC-Abnahme durch den Test-Agenten — immer, ohne Rückfrage

Für jeden PR einen frischen `scraude:ticket-tester` beauftragen. Er bekommt
Ticket-ID, Titel, `beschreibung`, die **Akzeptanzkriterien**, Branch,
Base-Branch und Testbefehl — **nicht** deinen Denkprozess und nicht, wie du
die Lösung begründest. Das ist der Punkt: er soll prüfen, was die Anwendung
tut, nicht nachvollziehen, was du gemeint hast.

Modell wie beim Reviewer über `model-for T-<id>`.

Er baut lokal, lässt die Suite laufen, prüft jedes Kriterium gegen die
laufende Instanz und hakt es im Board ab (`ac`, `test-report`). Was er
zurückgibt:

- **Grün**: `check-done T-<id>` prüfen. Steht dort
  `auto_merge.erlaubt: true` (nur mit `config.autoMerge` und nur in den
  Sprint-Branch), vorher auf `sprint/<n>` rebasen, Tests noch einmal laufen
  lassen, dann mergen. Sonst bleibt der Merge beim User — der Grund steht
  in `auto_merge.grund`.
- **Fehler**: der Befund geht zurück in die Umsetzung, nicht an den User.
  `test-report` zählt die Runden und sagt, wann Schluss ist
  (`config.maxTestLoops`, Standard 3). Nach der dritten Runde wird
  eskaliert statt weitergeschliffen.

Nie nach `main` mergen und keinen Merge dorthin anstoßen (Kernprinzip 4).
Sobald der PR gemerged ist, setzt der post-merge-Hook das Ticket auf `done` —
auch beim Merge in den Sprint-Branch.
