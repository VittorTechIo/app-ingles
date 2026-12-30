import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, recordTopic, migrate } from '../js/core/store.js';
import { estimate, pace, history, projections, qualityFactor, accuracyTrend, weakestSkill, weakestTopic, levelFromHours, LEVEL_HOURS } from '../js/core/insights.js';
import { addDays } from '../js/core/util.js';

const T = '2026-12-21';
const GOALS = [['B1', '2027-06-30'], ['B2', '2027-12-31'], ['C1', '2028-12-31']];
const SPLIT = { escrita: 75, listening: 75, aula: 60, speaking: 60, anki: 45, leitura: 45 };

// Estado com N dias de estudo, cada um com `min` minutos divididos entre habilidades.
function studied(days, min, split = { escrita: 1 }) {
  const s = defaultState(new Date(2026, 0, 1));
  for (let i = 0; i < days; i++) {
    const d = addDays(T, -i);
    s.log[d] = {};
    for (const [k, w] of Object.entries(split)) s.log[d][k] = Math.round(min * 60 * w);
  }
  return s;
}

test('sem histórico: nível A2 no começo, ritmo pela meta semanal', () => {
  const s = defaultState();
  const e = estimate(s, null, T);
  assert.equal(e.level, 'A2');
  assert.equal(e.next, 'B1');
  assert.equal(e.pct, 0);
  const p = pace(s, T);
  assert.equal(p.source, 'meta');
  assert.equal(p.hoursPerWeek, 6);
});

test('ponto de partida muda a estimativa', () => {
  const s = defaultState();
  s.settings.startLevel = 'A2-fim';
  const e = estimate(s, null, T);
  assert.equal(e.hours, 320);
  assert.ok(Math.abs(e.pct - (120 / 175)) < 1e-9);
});

test('ritmo real usa as últimas 4 semanas', () => {
  const s = studied(28, 60); // 1 h por dia
  const p = pace(s, T);
  assert.equal(p.source, 'real');
  assert.ok(Math.abs(p.hoursPerWeek - 7) < 1e-9);
});

test('menos de 14 dias: mistura o ritmo real com a meta, e o real pesa mais a cada dia', () => {
  const s = studied(10, 60); // 1 h por dia = 7 h por semana; meta 6 h
  const p = pace(s, T);
  assert.equal(p.source, 'misto');
  assert.ok(Math.abs(p.real - 7) < 1e-9);
  const w = 10 / 14;
  assert.ok(Math.abs(p.hoursPerWeek - (w * 7 + (1 - w) * 6)) < 1e-9);
  // Estudo bem abaixo da meta puxa a projeção para baixo (antes ficava presa na meta)
  const pouco = studied(9, 18); // 18 min por dia
  assert.ok(pace(pouco, T).hoursPerWeek < 6);
});

test('histórico: total, dias, semanas desde o começo e últimos dias', () => {
  const s = studied(10, 30);
  const h = history(s, T, 8);
  assert.equal(h.daysStudied, 10);
  assert.equal(h.totalSec, 10 * 30 * 60);
  assert.equal(h.first, addDays(T, -9));
  assert.ok(h.weeks.length >= 1 && h.weeks.length <= 8);
  assert.equal(h.weeks.reduce((a, w) => a + w.sec, 0), h.totalSec);
  assert.equal(h.lastDays[0].date, T);
  assert.equal(h.lastDays.length, 10);
  assert.equal(h.avgPerStudyDay, 30 * 60);
});

test('fator de qualidade: neutro com poucas respostas, limitado entre 0,85 e 1,1', () => {
  const s = defaultState();
  for (let i = 0; i < 10; i++) recordTopic(s, ['x'], true, T);
  assert.equal(qualityFactor(s, T).factor, 1);
  for (let i = 0; i < 30; i++) recordTopic(s, ['x'], true, T);
  assert.equal(qualityFactor(s, T).factor, 1.1);
  const w = defaultState();
  for (let i = 0; i < 40; i++) recordTopic(w, ['x'], i % 4 === 0, T); // 25% de acerto
  assert.equal(qualityFactor(w, T).factor, 0.85);
});

test('recordTopic guarda o acerto do dia e migrate cria o campo', () => {
  const s = defaultState();
  recordTopic(s, ['a', 'b'], true, T);
  recordTopic(s, [], false, T);
  assert.deepEqual(s.daily[T], { right: 1, total: 2 });
  assert.equal(s.topicStats.a.total, 1);
  const old = { ...defaultState() }; delete old.daily;
  assert.deepEqual(migrate(old).daily, {});
});

test('projeção: 6 h por semana com fator 1 leva ~29 semanas ao B1', () => {
  const s = studied(28, 360 / 7); // 6 h por semana
  const pr = projections(s, null, T, GOALS);
  const b1 = pr.list[0];
  const hours = 200 + 24; // 28 dias × 6/7 h
  const expectedWeeks = (LEVEL_HOURS.B1 - hours) / 6;
  assert.ok(Math.abs(b1.weeks - expectedWeeks) < 0.01);
  assert.equal(b1.date, addDays(T, Math.ceil(expectedWeeks * 7)));
  assert.ok(['ahead', 'ontrack'].includes(b1.status));
});

test('ritmo baixo fica atrasado e mostra as horas por semana necessárias', () => {
  const s = studied(28, 15); // 1,75 h por semana
  const pr = projections(s, null, T, GOALS);
  const b1 = pr.list[0];
  assert.equal(b1.status, 'behind');
  assert.ok(b1.lateWeeks > 0);
  const weeksLeft = (new Date(2027, 5, 30) - new Date(2026, 11, 21)) / 86400000 / 7;
  assert.ok(Math.abs(b1.required - b1.remaining / weeksLeft) < 0.05);
  assert.ok(b1.required > 1.75);
});

test('cenários de ritmo: mais horas, data mais cedo', () => {
  const pr = projections(defaultState(), null, T, GOALS);
  const [a, b, c] = pr.scenarios.map((x) => x.dates[0].date);
  assert.ok(a > b && b > c);
});

test('nível já alcançado aparece como alcançado', () => {
  const s = defaultState();
  s.log[T] = { escrita: 400 * 3600 };
  const pr = projections(s, null, T, GOALS);
  assert.equal(pr.est.level, 'B2');
  assert.equal(pr.list[0].status, 'reached');
  assert.equal(levelFromHours(800).level, 'C1');
});

test('autoavaliação ajusta no máximo 10% da faixa', () => {
  const content = { cando: ['c1', 'c2', 'c3', 'c4'].map((id) => ({ id, level: 'B1', text: id })) };
  const s = defaultState();
  s.cando['2026-12'] = { c1: 2, c2: 2, c3: 2, c4: 2 };
  const e = estimate(s, content, T);
  assert.ok(Math.abs(e.candoAdj - 0.1 * 175) < 1e-9);
  s.cando['2026-12'] = { c1: 0, c2: 0, c3: 0, c4: 0 };
  assert.equal(estimate(s, content, T).hours, 200); // nunca abaixo do ponto de partida
});

test('tendência de acerto: sobe, cai ou estável', () => {
  const s = defaultState();
  for (let i = 0; i < 20; i++) recordTopic(s, [], i < 12, addDays(T, -20)); // 60% antes
  for (let i = 0; i < 20; i++) recordTopic(s, [], i < 17, addDays(T, -3)); // 85% agora
  const tr = accuracyTrend(s, T);
  assert.equal(tr.kind, 'sobe');
  assert.equal(tr.diff, 25);
  assert.equal(accuracyTrend(defaultState(), T).kind, 'pouco');
});

test('habilidade com menos tempo e tema mais fraco', () => {
  const s = studied(20, 60, { escrita: 0.5, anki: 0.5 });
  const w = weakestSkill(s, SPLIT, T);
  assert.ok(w && ['listening', 'aula', 'speaking', 'leitura'].includes(w.skill));
  assert.equal(weakestSkill(defaultState(), SPLIT, T), null);
  s.topicStats = { a: { right: 9, total: 10 }, b: { right: 3, total: 6 }, c: { right: 0, total: 2 } };
  assert.equal(weakestTopic(s).tag, 'b');
});
