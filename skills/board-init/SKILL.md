---
name: board-init
description: Initialisiert das Scraude-Board in diesem Repo — board.json anlegen, Branch-Konvention prüfen, post-merge-Hook installieren.
argument-hint: ""
disable-model-invocation: true
allowed-tools:
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js *)
  - Bash(node ${CLAUDE_PLUGIN_ROOT}/scripts/install-git-hook.js *)
  - Bash(git branch:*)
---

Heißt bewusst `board-init` und nicht `init`: aufgerufen wird zwar ohnehin
qualifiziert (`/scraude:board-init`), aber `/scraude:init` läse sich wie der
eingebaute `/init` (CLAUDE.md generieren).

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" init`
   - Existiert `.claude/board.json` noch nicht: anlegen und kurz bestätigen.
   - Existiert sie bereits: das dem User mitteilen, nichts überschreiben.
   - Zugleich entsteht `.scraude/knowledge/` mit `architecture.md`,
     `business-rules.md` und `ui-states.md`. Vorhandene Dateien bleiben
     unangetastet — darin stehen Beschlüsse.
   - **Dieser Ordner wird versioniert**, anders als das Board: der User
     soll ihn einmal committen. Das ist kein Detail, sondern der Zweck —
     eine Entscheidung, die nur lokal liegt, überlebt den Rechnerwechsel
     nicht und taucht in keinem PR auf.
   - Der Befehl trägt das Board zugleich in die `.gitignore` ein, falls es
     nicht ohnehin ignoriert wird, und sagt in der Ausgabe, was er getan hat.
     Das Board ist bewusst lokal (siehe README): es ändert sich bei fast
     jeder Aktion und würde versioniert jeden Branch-Wechsel blockieren und
     jeden PR mit Rauschen füllen.

2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/install-git-hook.js"` — installiert
   `.git/hooks/post-merge`, der nach einem Merge nach main das zugehörige
   Ticket auf `done` setzt (Abschnitt 8 des Plans). Existiert dort schon ein
   fremder Hook, meldet das Skript das und überschreibt nichts — dann dem
   User sagen, dass er den Aufruf selbst ergänzen muss.

Danach prüfen und **als Bullet-Liste** (Kernprinzip 11) mitteilen:
- Hat `init` die `.gitignore` geändert, den User bitten, sie einmal zu
  committen — sonst steht sie dauerhaft als modifiziert im `git status`.
- `git branch --list 'feature/*'` — gibt es Branches, die nicht dem Muster
  `feature/T-<id>-<slug>` entsprechen? Falls ja: erwähnen, dass neue Tickets
  ab jetzt diesem Muster folgen (Kernprinzip 3).
- Ist `gh` oder `glab` installiert und eingeloggt (für echte PR-Erstellung,
  Kernprinzip 4)? Falls nicht: kurz erwähnen, dass Scraude auf lokalen Merge
  nach Chat-Freigabe zurückfällt.

- **Testbefehl eintragen**, einmal: welcher Befehl führt die Suite aus?
  Steht er im Board, muss ihn kein Unter-Chat erraten und kein Test-Agent
  "irgendwas mit test" ausführen.

  ```bash
  node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" config '{"testbefehl":"npm test"}'
  ```

- **Die drei Schalter einmal erwähnen**, ohne sie zu empfehlen:
  - `sprintBranch` (Standard an): Ticket-PRs laufen gegen `sprint/<n>`,
    und nur der fertige Sprint geht nach `main`. Bei einem Projekt, in dem
    ohnehin ein Ticket nach dem anderen läuft, darf das auch aus bleiben.
  - `autoMerge` (Standard aus): darf ein Ticket-PR nach grüner AC-Abnahme
    selbst in den Sprint-Branch gemergt werden? Nach `main` nie.
  - `maxTestLoops` (Standard 3): wie oft ein Ticket nach einem
    Fehlerbericht zurück in die Umsetzung geht, bevor eskaliert wird.

- Hat das Projekt eine Oberfläche? Dann einmal anbieten, das Design-Fundament
  einzutragen — danach fragt Scraude nie wieder danach:

  ```bash
  node "${CLAUDE_PLUGIN_ROOT}/scripts/board-store.js" config '{"design":{"tool":"penpot","datei":"<Link>","seite":"<Seite für Entwürfe>","fundament":["…"],"export_pfad":"docs/design/","skill":"emil-design-eng"}}'
  ```

  `skill` ist das Design-Skill, das vor jeder Design-Arbeit geladen wird.
  Nur setzen, wenn es in diesem Setup wirklich vorhanden ist — ein Skill zu
  verlangen, das es nicht gibt, bremst jeden Entwurf.

  `fundament` sind die Zeilen, an die sich jedes Ticket hält (Token-Set,
  Textstile, Komponenten). Will der User das nicht, bleibt `design.tool`
  leer und Design kommt in Scraude schlicht nicht vor. Nicht drängen.

- Steht `design.tool` und wird das Tool über einen MCP bedient: zusätzlich
  anbieten, ein Projekt-Skill `.claude/skills/<tool>/SKILL.md` anzulegen —
  Bibliothek der Datei, nötige Signaturen, bekannte Stolperstellen — und
  eine `fundament`-Zeile, die darauf verweist. Es ersetzt den
  Einführungstext des MCP, der sonst in jedem Chat erneut gelesen wird.
  Beim ersten Mal steht darin naturgemäß wenig; es wächst mit jedem Fehler,
  der nicht zweimal passieren soll.

Abschluss-Hinweis: nächster sinnvoller Schritt ist `/ticket-new "<Titel>"`
oder `/sprint-plan`.
