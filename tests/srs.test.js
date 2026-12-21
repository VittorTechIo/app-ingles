import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schedule, newCardState, buildQueue, requeue, isDue, countDue } from '../js/core/srs.js';

const T = '2026-12-21';

test('cartão novo + Bom = volta amanhã', () => {
  const s = schedule(newCardState(), 'good', T);
  assert.equal(s.interval, 1); assert.equal(s.due, '2026-12-22'); assert.equal(s.reps, 1);
});

test('sequência Bom, Bom, Bom cresce: 1, 3, ~8 dias', () => {
  let s = schedule(null, 'good', T);
  s = schedule(s, 'good', s.due);
  assert.equal(s.interval, 3);
  s = schedule(s, 'good', s.due);
  assert.equal(s.interval, Math.round(3 * 2.5));
});

test('Errei zera a repetição, volta hoje e diminui a facilidade', () => {
  let s = schedule(null, 'good', T);
  s = schedule(s, 'good', '2026-12-22');
  const e = schedule(s, 'again', '2026-12-25');
  assert.equal(e.interval, 0); assert.equal(e.due, '2026-12-25'); assert.equal(e.reps, 0);
  assert.equal(e.lapses, 1); assert.equal(e.ease, 2.3);
});

test('facilidade nunca fica abaixo de 1.3', () => {
  let s = null;
  for (let i = 0; i < 20; i++) s = schedule(s, 'again', T);
  assert.equal(s.ease, 1.3);
});

test('Fácil > Bom > Difícil no mesmo cartão', () => {
  let s = schedule(null, 'good', T);
  s = schedule(s, 'good', '2026-12-22');
  const h = schedule(s, 'hard', '2026-12-25').interval;
  const g = schedule(s, 'good', '2026-12-25').interval;
  const e = schedule(s, 'easy', '2026-12-25').interval;
  assert.ok(e > g && g > h, `${e} > ${g} > ${h}`);
});

test('intervalo máximo de 365 dias', () => {
  let s = null, d = T;
  for (let i = 0; i < 30; i++) { s = schedule(s, 'easy', d); d = s.due; }
  assert.equal(s.interval, 365);
});

test('não altera o estado original', () => {
  const orig = newCardState();
  schedule(orig, 'good', T);
  assert.deepEqual(orig, newCardState());
});

test('nota inválida dá erro', () => {
  assert.throws(() => schedule(null, 'ok', T));
});

test('fila: devidos primeiro (mais atrasado antes), depois novos até o limite', () => {
  const cards = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }));
  const states = {
    a: { due: '2026-12-20' }, b: { due: '2026-12-30' }, c: { due: '2026-12-18' },
  };
  const q = buildQueue(cards, states, T, 2).map((c) => c.id);
  assert.deepEqual(q, ['c', 'a', 'd', 'e']);
  assert.equal(countDue(cards, states, T), 2);
  assert.ok(isDue(states.a, T)); assert.ok(!isDue(states.b, T));
});

test('cartão errado volta na mesma sessão, 3 posições depois', () => {
  const q = requeue([{ id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }], { id: 1 }, 3).map((c) => c.id);
  assert.deepEqual(q, [2, 3, 4, 1, 5]);
  assert.deepEqual(requeue([], { id: 1 }).map((c) => c.id), [1]);
});
