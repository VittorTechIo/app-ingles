// Repetição espaçada: SM-2 simplificado, com 4 botões (Errei / Difícil / Bom / Fácil).
import { addDays } from './util.js';

export const GRADES = ['again', 'hard', 'good', 'easy'];
export const MIN_EASE = 1.3;
export const MAX_INTERVAL = 365;

export function newCardState() {
  return { reps: 0, interval: 0, ease: 2.5, due: null, lapses: 0, last: null };
}

// Recebe o estado atual do cartão, a nota e a data de hoje ('AAAA-MM-DD').
// Devolve um NOVO estado (não altera o original).
export function schedule(state, grade, today) {
  if (!GRADES.includes(grade)) throw new Error('Nota inválida: ' + grade);
  const s = { ...newCardState(), ...(state || {}) };
  const prev = s.interval;

  if (grade === 'again') {
    if (s.reps > 0) s.lapses += 1;
    s.reps = 0;
    s.interval = 0; // volta hoje, na mesma sessão
    s.ease = Math.max(MIN_EASE, s.ease - 0.2);
  } else if (grade === 'hard') {
    s.interval = s.reps === 0 ? 1 : Math.max(prev + 1, Math.round(prev * 1.2));
    s.ease = Math.max(MIN_EASE, s.ease - 0.15);
    s.reps += 1;
  } else if (grade === 'good') {
    if (s.reps === 0) s.interval = 1;
    else if (s.reps === 1) s.interval = Math.max(3, prev + 1);
    else s.interval = Math.max(prev + 1, Math.round(prev * s.ease));
    s.reps += 1;
  } else { // easy
    if (s.reps === 0) s.interval = 4;
    else s.interval = Math.max(prev + 2, Math.round(prev * s.ease * 1.3));
    s.ease = s.ease + 0.15;
    s.reps += 1;
  }

  s.interval = Math.min(s.interval, MAX_INTERVAL);
  s.ease = Math.round(s.ease * 100) / 100;
  s.due = addDays(today, s.interval);
  s.last = today;
  return s;
}

export function isDue(state, today) {
  return !!(state && state.due && state.due <= today);
}

// Monta a fila da revisão: primeiro os devidos (mais atrasados antes), depois até `newLimit` cartões novos.
export function buildQueue(cards, states, today, newLimit = 10) {
  const due = [];
  const fresh = [];
  for (const c of cards) {
    const st = states[c.id];
    if (!st || !st.due) fresh.push(c);
    else if (st.due <= today) due.push(c);
  }
  due.sort((a, b) => states[a.id].due.localeCompare(states[b.id].due));
  return [...due, ...fresh.slice(0, Math.max(0, newLimit))];
}

// Cartão errado volta na mesma sessão, alguns cartões depois.
export function requeue(queue, card, gap = 3) {
  const q = queue.slice();
  q.splice(Math.min(gap, q.length), 0, card);
  return q;
}

export function countDue(cards, states, today) {
  let n = 0;
  for (const c of cards) if (isDue(states[c.id], today)) n++;
  return n;
}
