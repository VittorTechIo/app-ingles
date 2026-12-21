import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer, normalize, isCorrect } from '../js/core/check.js';

test('ignora maiúsculas e pontuação final', () => {
  assert.ok(checkAnswer('i met my girlfriend this morning', 'I met my girlfriend this morning.').correct);
  assert.ok(checkAnswer('I MET MY GIRLFRIEND THIS MORNING!!', 'I met my girlfriend this morning.').correct);
  assert.ok(checkAnswer('  I   liked this song  ', 'I liked this song.').correct);
});

test('apóstrofo curvo do iPhone vale igual', () => {
  assert.ok(checkAnswer('I’m a data engineer', "I'm a data engineer.").correct);
});

test('contração vale igual à forma longa', () => {
  assert.ok(checkAnswer('I am a data engineer', "I'm a data engineer.").correct);
  assert.ok(checkAnswer("I didn't go to the gym", 'I did not go to the gym').correct);
  assert.ok(checkAnswer("I won't forget", 'I will not forget').correct);
});

test('vírgula no meio não é cobrada', () => {
  assert.ok(checkAnswer('I build ETL pipelines and I do the whole ETL process', 'I build ETL pipelines, and I do the whole ETL process.').correct);
});

test('verbo errado: destaca a palavra e mostra a certa', () => {
  const r = checkAnswer('I drinked coffee before Mass', 'I drank coffee before Mass.');
  assert.equal(r.correct, false);
  assert.deepEqual(r.user.filter((w) => !w.ok).map((w) => w.text), ['drinked']);
  assert.deepEqual(r.expected.filter((w) => !w.ok).map((w) => w.text), ['drank']);
  assert.deepEqual(r.fixes, [{ wrote: 'drinked', right: 'drank' }]);
});

test('grafia errada: coffe e tommorow', () => {
  const r = checkAnswer('I drank coffe tommorow', 'I drank coffee tomorrow');
  assert.deepEqual(r.fixes, [{ wrote: 'coffe tommorow', right: 'coffee tomorrow' }]);
});

test('preposição errada e palavra faltando', () => {
  const r = checkAnswer('I rehearsed in church', 'I rehearsed for two hours at church.');
  assert.equal(r.correct, false);
  assert.deepEqual(r.user.filter((w) => !w.ok).map((w) => w.text), ['in']);
  assert.ok(r.expected.filter((w) => !w.ok).map((w) => w.text).includes('at'));
});

test('falta a 3ª pessoa -s', () => {
  const r = checkAnswer('She work at a hospital', 'She works at a hospital.');
  assert.deepEqual(r.fixes, [{ wrote: 'work', right: 'works' }]);
});

test('várias respostas aceitas: aceita qualquer uma e escolhe a mais parecida no erro', () => {
  const alts = ['I worked from home yesterday', 'Yesterday I worked from home'];
  assert.ok(checkAnswer('yesterday I worked from home.', alts).correct);
  const r = checkAnswer('Yesterday I work from home', alts);
  assert.equal(r.correct, false);
  assert.equal(r.best, 'Yesterday I worked from home');
});

test('resposta vazia nunca é certa', () => {
  assert.equal(checkAnswer('', 'hello').correct, false);
  assert.equal(isCorrect('', ''), false);
});

test('pontuação do meio que importa continua contando (ponto de interrogação no fim é ignorado)', () => {
  assert.ok(checkAnswer('Did you go to Mass on Sunday', 'Did you go to Mass on Sunday?').correct);
  assert.equal(normalize('Hello World?!'), 'hello world');
});
