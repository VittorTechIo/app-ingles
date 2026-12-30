import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupToText, parseBackup, makeBackup, backupFileName } from '../js/core/backup.js';
import { defaultState, loadState, saveState, addTime, STORAGE_KEY } from '../js/core/store.js';
import { schedule } from '../js/core/srs.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

function sampleState() {
  const s = defaultState(new Date(2026, 11, 1));
  s.cards.c001 = schedule(null, 'good', '2026-12-20');
  s.userCards.push({ id: 'u1', front: 'Eu tomei café.', back: 'I drank coffee.', tags: ['past-irregular'], source: 'erro' });
  addTime(s, 'anki', 600, '2026-12-20');
  addTime(s, 'speaking', 300, '2026-12-21');
  s.xp = 340;
  s.units['a2-u01'] = { best: 0.83, passed: true, attempts: 1 };
  s.videoIds.v02 = 'abcdefghijk';
  s.settings.weeklyGoalMin = 300;
  return s;
}

test('exportar e importar devolve os mesmos dados', () => {
  const s = sampleState();
  const now = new Date('2026-12-21T10:00:00Z');
  const text = backupToText(s, now);
  const back = parseBackup(text);
  assert.equal(back.lastBackupAt, now.toISOString());
  const { lastBackupAt, ...a } = back;
  const { lastBackupAt: _, ...b } = s;
  assert.deepEqual(a, b);
});

test('backup passa pelo localStorage e volta igual', () => {
  const st = memoryStorage();
  const s = sampleState();
  saveState(s, st);
  assert.deepEqual(loadState(st), s);
  const restored = parseBackup(backupToText(loadState(st)));
  saveState(restored, st);
  assert.equal(loadState(st).xp, 340);
  assert.equal(loadState(st).cards.c001.interval, 1);
});

test('arquivo que não é JSON dá mensagem clara', () => {
  assert.throws(() => parseBackup('isso não é json'), /JSON válido/);
});

test('JSON de outra coisa é recusado', () => {
  assert.throws(() => parseBackup(JSON.stringify({ format: 'app-ingles-content', cards: [] })), /não é um backup/);
});

test('backup de versão mais nova é recusado', () => {
  const b = makeBackup(defaultState());
  b.version = 99;
  assert.throws(() => parseBackup(JSON.stringify(b)), /versão mais nova/);
});

test('backup antigo sem alguns campos é completado', () => {
  const b = { format: 'app-ingles-backup', version: 1, state: { xp: 5, cards: { c1: { due: '2026-12-01' } } } };
  const s = parseBackup(JSON.stringify(b));
  assert.equal(s.xp, 5);
  assert.deepEqual(s.userCards, []);
  assert.equal(s.settings.weeklyGoalMin, 360);
});

test('meta semanal nunca passa de 6 h', () => {
  const b = makeBackup({ ...defaultState(), settings: { weeklyGoalMin: 900 } });
  assert.equal(parseBackup(JSON.stringify(b)).settings.weeklyGoalMin, 360);
});

test('nome do arquivo tem a data', () => {
  assert.equal(backupFileName(new Date('2026-12-21T10:00:00Z')), 'backup-app-ingles-2026-12-21.json');
});

test('estado corrompido no aparelho não trava o app', () => {
  const st = memoryStorage();
  st.setItem(STORAGE_KEY, '{quebrado');
  assert.equal(loadState(st).xp, 0);
});

test('cópia do IndexedDB: vale a salva por último; sem data, a com mais estudo', async () => {
  const { pickNewer, studySeconds } = await import('../js/core/store.js');
  const a = defaultState(); addTime(a, 'anki', 600, '2026-12-20'); a.savedAt = '2026-12-30T10:00:00Z';
  const b = defaultState(); addTime(b, 'anki', 60, '2026-12-20'); b.savedAt = '2026-12-30T11:00:00Z';
  assert.equal(pickNewer(a, b), b);
  assert.equal(pickNewer(a, null), a);
  const vazio = defaultState(); // localStorage apagado pelo iPhone
  const antigo = defaultState(); addTime(antigo, 'leitura', 900, '2026-12-22');
  assert.equal(pickNewer(vazio, antigo), antigo);
  assert.equal(studySeconds(antigo), 900);
});

// Backup de verdade (fica fora do repositório, por ser dado pessoal): BACKUP_FIXTURE=/caminho/backup.json npm test
test('um backup real importa com as horas certas (o log guarda segundos)', async () => {
  const fs = await import('node:fs');
  const path = process.env.BACKUP_FIXTURE;
  if (!path || !fs.existsSync(path)) return;
  const st = parseBackup(fs.readFileSync(path, 'utf8'));
  const { totalHours, history } = await import('../js/core/insights.js');
  let sec = 0;
  for (const d of Object.values(st.log)) for (const v of Object.values(d)) sec += v;
  assert.ok(Math.abs(totalHours(st) - sec / 3600) < 1e-9);
  const days = Object.keys(st.log).sort();
  const h = history(st, days[days.length - 1]);
  assert.equal(h.totalSec, sec);
  assert.equal(h.first, days[0]);
  // Salvar e carregar de novo mantém tudo
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  saveState(st, storage);
  assert.deepEqual(loadState(storage).log, st.log);
});
