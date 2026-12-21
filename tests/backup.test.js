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
