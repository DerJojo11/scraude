// node --test tests/  — prüft board-store.js über die Kommandozeile, mit einem Board im Temp-Ordner.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const STORE = path.join(__dirname, '..', 'scripts', 'board-store.js');

function board() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scraude-test-'));
  const env = { ...process.env, SCRAUDE_BOARD: path.join(dir, 'board.json'), SCRAUDE_KNOWLEDGE: path.join(dir, 'knowledge') };
  const run = (...args) => execFileSync(process.execPath, [STORE, ...args], { cwd: dir, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const fehler = (...args) => {
    try { run(...args); } catch (err) { return String(err.stderr); }
    return null;
  };
  const lies = () => JSON.parse(fs.readFileSync(env.SCRAUDE_BOARD, 'utf8'));
  run('init');
  return { run, fehler, lies };
}

test('umsetzer: junior, senior oder null; alles andere wird abgelehnt', () => {
  const b = board();
  b.run('create-ticket', JSON.stringify({ title: 'Teilen-Knopf', umsetzer: 'junior' }));
  assert.equal(b.lies().tickets['T-001'].umsetzer, 'junior');
  b.run('update-ticket', 'T-001', '{"umsetzer":"senior"}');
  assert.equal(b.lies().tickets['T-001'].umsetzer, 'senior');
  b.run('update-ticket', 'T-001', '{"umsetzer":null}');
  assert.equal(b.lies().tickets['T-001'].umsetzer, null);
  assert.match(b.fehler('update-ticket', 'T-001', '{"umsetzer":"opus"}'), /umsetzer muss "junior", "senior" oder null sein/);
  assert.match(b.fehler('create-ticket', '{"title":"x","umsetzer":"irgendwer"}'), /umsetzer muss/);
  b.run('create-ticket', '{"title":"ohne Umsetzer"}');
  assert.equal('umsetzer' in b.lies().tickets['T-002'], false, 'ohne Angabe kein neues Feld');
});

test('branch-for: Branch nach Konvention und Base, ohne das Board zu ändern', () => {
  const b = board();
  b.run('create-ticket', '{"title":"Wunsch teilen über Link"}');
  const vorher = JSON.stringify(b.lies());
  const r = JSON.parse(b.run('branch-for', 'T-001'));
  assert.deepEqual(r, { id: 'T-001', branch: 'feature/T-001-wunsch-teilen-ueber-link', base: 'main' });
  assert.equal(JSON.stringify(b.lies()), vorher);
  assert.match(b.fehler('branch-for'), /braucht eine Ticket-ID/);
});
