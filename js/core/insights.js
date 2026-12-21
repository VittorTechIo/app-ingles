// Leitura inteligente do progresso: nível estimado, ritmo real e previsão de B1, B2 e C1.
// Tudo é calculado no aparelho, a partir do que o app já registra (tempo, acertos, unidades e autoavaliação).
import { todayStr, addDays, daysBetween, weekStart } from './util.js';

// Horas de estudo acumuladas, desde o zero, que costumam levar a cada nível (referência aproximada
// das "guided learning hours" da Cambridge: A2 ~200 h, B1 ~350–400 h, B2 ~500–600 h, C1 ~700–800 h).
export const LEVEL_HOURS = { A2: 200, B1: 375, B2: 550, C1: 750 };
export const BANDS = ['A2', 'B1', 'B2', 'C1'];

// Onde você estava quando começou a usar o app (você pode ajustar na tela Progresso).
export const START_POINTS = {
  'A2-inicio': { label: 'Começo do A2', hours: 200 },
  'A2-meio': { label: 'Meio do A2', hours: 260 },
  'A2-fim': { label: 'Fim do A2', hours: 320 },
};

export const SCENARIOS = [3, 4.5, 6]; // horas por semana

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sumDay = (d) => Object.values(d || {}).reduce((a, b) => a + (Number(b) || 0), 0);

export function totalHours(state) {
  let s = 0;
  for (const d of Object.values(state.log || {})) s += sumDay(d);
  return s / 3600;
}

export function hoursBetween(state, from, to) {
  let s = 0;
  for (const [d, v] of Object.entries(state.log || {})) if (d >= from && d <= to) s += sumDay(v);
  return s / 3600;
}

// Acertos e respostas entre duas datas (inclusive), pelo registro diário.
export function answersBetween(state, from, to) {
  let right = 0, total = 0;
  for (const [d, v] of Object.entries(state.daily || {})) {
    if (d >= from && d <= to) { right += v.right || 0; total += v.total || 0; }
  }
  return { right, total, acc: total ? right / total : null };
}

// Fator de qualidade: quem acerta mais aproveita melhor cada hora. Fica entre 0,85 e 1,1,
// e só vale com 20 respostas ou mais nas últimas 4 semanas; antes disso é 1 (neutro).
export function qualityFactor(state, today) {
  const a = answersBetween(state, addDays(today, -27), today);
  if (a.total < 20) return { factor: 1, acc: a.acc, total: a.total, neutral: true };
  return { factor: clamp(0.6 + a.acc * 0.5, 0.85, 1.1), acc: a.acc, total: a.total, neutral: false };
}

// Ritmo: horas por semana nas últimas 4 semanas. Com menos de 14 dias de uso, vale a sua meta semanal.
export function pace(state, today) {
  const days = Object.keys(state.log || {}).filter((d) => sumDay(state.log[d]) > 0).sort();
  const planned = (state.settings?.weeklyGoalMin || 360) / 60;
  if (!days.length) return { hoursPerWeek: planned, source: 'meta', days: 0 };
  const since = Math.min(28, daysBetween(days[0], today) + 1);
  if (since < 14) return { hoursPerWeek: planned, source: 'meta', days: since };
  const h = hoursBetween(state, addDays(today, -(since - 1)), today);
  return { hoursPerWeek: h / (since / 7), source: 'real', days: since };
}

// Autoavaliação mais recente: quanto das frases do nível você marcou como "consigo".
export function candoSignal(state, content, level) {
  const months = Object.keys(state.cando || {}).sort();
  const items = (content?.cando || []).filter((c) => c.level === level);
  if (!months.length || !items.length) return null;
  const last = state.cando[months[months.length - 1]] || {};
  const answered = items.filter((c) => typeof last[c.id] === 'number');
  if (answered.length < Math.min(3, items.length)) return null;
  const pts = answered.reduce((a, c) => a + last[c.id], 0);
  return { month: months[months.length - 1], level, ratio: pts / (answered.length * 2), answered: answered.length };
}

// Em que nível as horas efetivas colocam você, e quanto do caminho até o próximo já foi feito.
export function levelFromHours(h) {
  let level = 'A2';
  for (const b of BANDS) if (h >= LEVEL_HOURS[b]) level = b;
  const i = BANDS.indexOf(level);
  const next = BANDS[i + 1] || null;
  const lo = LEVEL_HOURS[level];
  const hi = next ? LEVEL_HOURS[next] : null;
  const pct = next ? clamp((h - lo) / (hi - lo), 0, 1) : 1;
  return { level, next, pct };
}

export function estimate(state, content, today = todayStr()) {
  const startKey = START_POINTS[state.settings?.startLevel] ? state.settings.startLevel : 'A2-inicio';
  const start = START_POINTS[startKey].hours;
  const studied = totalHours(state);
  const q = qualityFactor(state, today);
  let hours = start + studied * q.factor;

  // A autoavaliação ajusta pouco (no máximo 10% da faixa), para não pesar mais que o estudo de verdade.
  const pre = levelFromHours(hours);
  const cd = candoSignal(state, content, pre.next || pre.level);
  let candoAdj = 0;
  if (cd && pre.next) {
    const span = LEVEL_HOURS[pre.next] - LEVEL_HOURS[pre.level];
    candoAdj = (cd.ratio - 0.5) * 0.2 * span;
    hours += candoAdj;
  }
  hours = Math.max(start, hours);
  const lvl = levelFromHours(hours);
  return { startKey, start, studied, quality: q, candoAdj, cando: cd, hours, ...lvl };
}

// Quantas semanas faltam para cada nível, no ritmo dado (horas por semana).
export function weeksTo(est, target, hoursPerWeek) {
  const remaining = LEVEL_HOURS[target] - est.hours;
  if (remaining <= 0) return 0;
  const eff = hoursPerWeek * est.quality.factor;
  if (eff <= 0.05) return Infinity;
  return remaining / eff;
}

export function projections(state, content, today = todayStr(), goals = []) {
  const est = estimate(state, content, today);
  const p = pace(state, today);
  const list = goals.map(([level, goalDate]) => {
    const remaining = Math.max(0, LEVEL_HOURS[level] - est.hours);
    const w = weeksTo(est, level, p.hoursPerWeek);
    const date = Number.isFinite(w) ? addDays(today, Math.ceil(w * 7)) : null;
    const weeksLeft = daysBetween(today, goalDate) / 7;
    const required = remaining <= 0 ? 0 : weeksLeft > 0 ? remaining / (weeksLeft * est.quality.factor) : Infinity;
    let status = 'reached';
    if (remaining > 0) {
      if (!date) status = 'stopped';
      else if (date <= goalDate) status = daysBetween(date, goalDate) >= 28 ? 'ahead' : 'ontrack';
      else status = 'behind';
    }
    const lateWeeks = date && date > goalDate ? Math.ceil(daysBetween(goalDate, date) / 7) : 0;
    return { level, goalDate, remaining, weeks: w, date, required, status, lateWeeks };
  });
  const scenarios = SCENARIOS.map((h) => ({
    hoursPerWeek: h,
    dates: goals.map(([level]) => {
      const w = weeksTo(est, level, h);
      return { level, date: Number.isFinite(w) ? addDays(today, Math.ceil(w * 7)) : null };
    }),
  }));
  return { est, pace: p, list, scenarios };
}

// Acerto subindo, estável ou caindo: últimas 2 semanas contra as 2 anteriores.
export function accuracyTrend(state, today = todayStr()) {
  const now = answersBetween(state, addDays(today, -13), today);
  const before = answersBetween(state, addDays(today, -27), addDays(today, -14));
  if (now.total < 10) return { kind: 'pouco', now };
  if (before.total < 10) return { kind: 'novo', now };
  const diff = Math.round((now.acc - before.acc) * 100);
  return { kind: diff >= 5 ? 'sobe' : diff <= -5 ? 'cai' : 'estavel', diff, now, before };
}

// Habilidade com menos tempo nas últimas 4 semanas, em relação ao que o plano reserva para ela.
export function weakestSkill(state, split, today = todayStr()) {
  const from = addDays(weekStart(today), -21);
  const sec = {};
  for (const [d, v] of Object.entries(state.log || {})) {
    if (d < from || d > today) continue;
    for (const [k, s] of Object.entries(v)) sec[k] = (sec[k] || 0) + s;
  }
  const total = Object.values(sec).reduce((a, b) => a + b, 0);
  if (total < 2 * 3600) return null;
  const planTotal = Object.values(split).reduce((a, b) => a + b, 0);
  let worst = null;
  for (const [k, m] of Object.entries(split)) {
    const share = (sec[k] || 0) / total;
    const planned = m / planTotal;
    const ratio = share / planned;
    if (!worst || ratio < worst.ratio) worst = { skill: k, ratio, share, planned };
  }
  return worst && worst.ratio < 0.8 ? worst : null;
}

// Tema com menor acerto (pelo menos 5 respostas e abaixo de 75%).
export function weakestTopic(state) {
  const list = Object.entries(state.topicStats || {})
    .filter(([, v]) => v.total >= 5)
    .map(([k, v]) => ({ tag: k, acc: v.right / v.total, total: v.total }))
    .sort((a, b) => a.acc - b.acc);
  return list.length && list[0].acc < 0.75 ? list[0] : null;
}
