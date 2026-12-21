import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePack, mergeContent, exerciseMap, exerciseEnglish } from '../js/core/content.js';
import { buildSession, dayTypeFor, unitStatus, currentUnit, streak } from '../js/core/plan.js';
import { defaultState } from '../js/core/store.js';
import { makeIcs } from '../js/core/ics.js';
import { checkAnswer } from '../js/core/check.js';

const dir = new URL('../content/', import.meta.url);
const files = JSON.parse(readFileSync(new URL('index.json', dir))).files;
const packs = files.map((f) => JSON.parse(readFileSync(new URL(f, dir))));
const content = mergeContent(...packs);

test('todos os arquivos de conteúdo são válidos', () => {
  for (const [i, p] of packs.entries()) {
    const v = validatePack(p);
    assert.ok(v.ok, `${files[i]}: ${v.errors.join('; ')}`);
  }
});

test('conteúdo inicial: 150 cartões, 8 vídeos, 8 santos, 5 orações, unidades A2/B1', () => {
  assert.equal(content.cards.length, 150);
  assert.equal(content.videos.length, 8);
  assert.equal(content.readings.length, 8);
  assert.equal(content.prayers.length, 5);
  assert.ok(content.units.filter((u) => !u.placeholder).length >= 8);
  const backs = content.cards.map((c) => [].concat(c.back)[0]);
  for (const s of ['I met my girlfriend this morning.', 'I rehearsed on guitar for tomorrow at church.', 'I rehearsed for two hours.', 'I liked this song.', 'I build ETL pipelines, and I do the whole ETL process.', "I'm a data engineer."]) assert.ok(backs.includes(s), s);
});

test('a resposta de cada exercício confere com a frase completa', () => {
  for (const ex of exerciseMap(content).values()) {
    const en = exerciseEnglish(ex);
    assert.ok(en, ex.id);
    if (ex.type === 'translate') assert.ok(checkAnswer([].concat(ex.answer)[0], ex.answer).correct, ex.id);
    if (ex.type === 'fill') {
      const ans = [].concat(ex.answer)[0];
      assert.ok(en.toLowerCase().replace(/[^a-z' ]/g, '').includes(ans.toLowerCase().replace(/[^a-z' ]/g, '').split(' ')[0]), `${ex.id}: ${ans} / ${en}`);
    }
  }
});

test('pacote inválido mostra erros em português', () => {
  const v = validatePack({ format: 'app-ingles-content', cards: [{ id: 'x' }, { id: 'x', front: 'a', back: 'b' }] });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some((e) => e.includes('front')));
  assert.ok(v.errors.some((e) => e.includes('repetido')));
});

test('pacote importado substitui pelo mesmo id', () => {
  const c = mergeContent(...packs, { cards: [{ id: 'c001', front: 'novo', back: 'new' }] });
  assert.equal(c.cards.length, 150);
  assert.equal(c.cards[0].front, 'novo');
});

test('ciclo semanal: gramática, listening, revisão, gramática, listening, depois dia livre', () => {
  const s = defaultState(new Date(2026, 11, 21));
  const days = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
  const types = [];
  for (const d of days) {
    const sess = buildSession(s, content, d);
    types.push(sess.dayType);
    sess.done = true;
    s.sessions[d] = sess;
  }
  assert.deepEqual(types, ['gramatica', 'listening', 'revisao', 'gramatica', 'listening', 'livre']);
});

test('perdeu um dia: o ciclo continua de onde parou, sem punir', () => {
  const s = defaultState();
  s.sessions['2026-12-21'] = { done: true, dayType: 'gramatica' };
  assert.equal(dayTypeFor(s, '2026-12-24'), 'listening');
});

test('sessão tem 50 a 70 minutos e todos os blocos têm conteúdo', () => {
  const s = defaultState();
  for (const t of ['gramatica', 'listening', 'revisao']) {
    const sess = buildSession(s, content, '2026-12-21', t);
    const min = sess.blocks.reduce((a, b) => a + b.minutes, 0);
    assert.ok(min >= 50 && min <= 70, `${t}: ${min}`);
    for (const b of sess.blocks) {
      if (b.kind === 'aula') assert.ok(b.ref.unitId);
      if (b.kind === 'escrita') assert.ok(b.ref.exerciseIds.length >= 6);
      if (b.kind === 'video') assert.ok(b.ref.videoId);
      if (b.kind === 'leitura') assert.equal(b.ref.readingIds.length, 2);
      if (b.kind === 'speaking') assert.equal(b.ref.speakingIds.length, 6);
    }
  }
});

test('unidade só libera a próxima com 80% ou mais', () => {
  const s = defaultState();
  assert.equal(currentUnit(content, s).id, 'a2-u01');
  s.units['a2-u01'] = { best: 0.75, passed: false };
  assert.equal(unitStatus(content, s)[1].unlocked, false);
  s.units['a2-u01'] = { best: 0.83, passed: true };
  assert.equal(unitStatus(content, s)[1].unlocked, true);
  assert.equal(currentUnit(content, s).id, 'a2-u02');
});

test('sequência: até 2 dias livres não quebram', () => {
  const s = defaultState();
  for (const d of ['2026-12-14', '2026-12-15', '2026-12-18', '2026-12-21']) s.log[d] = { anki: 600 };
  assert.equal(streak(s, '2026-12-21').current, 4);
  s.log = { '2026-12-10': { anki: 600 } };
  assert.equal(streak(s, '2026-12-21').current, 0);
});

test('arquivo de lembretes: seg a sex às 7h, com alarme e backup aos domingos', () => {
  const ics = makeIcs({ days: [0, 1, 2, 3, 4], time: '07:00', startDate: '2026-12-21' });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR/);
  assert.match(ics, /DTSTART:20261221T070000/);
  assert.match(ics, /BEGIN:VALARM/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=SU/);
  assert.ok(ics.split('\r\n').every((l) => l.length <= 75));
  // começa no próximo dia escolhido
  assert.match(makeIcs({ days: [2], time: '19:30', startDate: '2026-12-21', backupReminder: false }), /DTSTART:20261223T193000/);
});

test('os 8 vídeos já vêm com ID do YouTube e exercícios prontos', () => {
  for (const v of content.videos) {
    assert.match(v.youtubeId, /^[\w-]{11}$/, v.id);
    assert.ok(v.keywords.length >= 5, v.id);
    assert.ok(v.questions.length >= 5, v.id);
    assert.ok(v.summaryModel, v.id);
    for (const q of v.questions) if (q.type === 'mc') assert.ok(q.options.includes(q.answer) || Number.isInteger(q.answer), v.id + ' ' + q.q);
  }
  assert.equal(new Set(content.videos.map((v) => v.youtubeId)).size, content.videos.length);
});
