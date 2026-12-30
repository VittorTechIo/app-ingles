// Monta "A sessão de hoje" sem você precisar escolher nada.
import { weekStart, seeded, shuffle } from './util.js';
import { exerciseMap } from './content.js';

export const CYCLE = ['gramatica', 'listening', 'revisao', 'gramatica', 'listening'];

export const DAY_INFO = {
  gramatica: { label: 'Aula de gramática', icon: 'graduation-cap' },
  listening: { label: 'Listening e fala', icon: 'headphones' },
  revisao: { label: 'Revisão e leitura', icon: 'book-open' },
  livre: { label: 'Dia livre: sessão leve, se quiser', icon: 'leaf' },
};

export const BLOCK_INFO = {
  anki: { label: 'Revisão de cartões', skill: 'anki', icon: 'layers', art: 'trinity' },
  aula: { label: 'Aula de gramática', skill: 'aula', icon: 'graduation-cap', art: 'zvenigorod' },
  escrita: { label: 'Escrita guiada', skill: 'escrita', icon: 'pen-line', art: 'augustine' },
  ditado: { label: 'Ditado (ouvir e escrever)', skill: 'listening', icon: 'ear', art: 'vladimir' },
  video: { label: 'Listening com vídeo', skill: 'listening', icon: 'clapperboard', art: 'pantocrator' },
  speaking: { label: 'Speaking e shadowing', skill: 'speaking', icon: 'mic', art: 'ustyug' },
  leitura: { label: 'Leitura: histórias de santos', skill: 'leitura', icon: 'book-heart', art: 'joseph' },
  oracao: { label: 'Oração em inglês', skill: 'leitura', icon: 'church', art: 'vladimir' },
  fechamento: { label: 'Fechamento', skill: null, icon: 'sparkles', art: 'angelus' },
};

const TEMPLATES = {
  gramatica: [['anki', 10], ['aula', 20], ['escrita', 15], ['ditado', 10], ['speaking', 8], ['fechamento', 2]],
  listening: [['anki', 10], ['escrita', 12], ['video', 20], ['speaking', 15], ['oracao', 8], ['fechamento', 2]],
  revisao: [['anki', 12], ['escrita', 15], ['leitura', 20], ['ditado', 10], ['speaking', 10], ['fechamento', 2]],
  livre: [['anki', 10], ['oracao', 8], ['fechamento', 2]],
};

export function sessionsDoneThisWeek(state, today) {
  const ws = weekStart(today);
  let n = 0;
  for (const [date, s] of Object.entries(state.sessions)) {
    if (date >= ws && date < today && s && s.done && s.dayType !== 'livre') n++;
  }
  return n;
}

// Não depende do dia da semana: se você perder um dia, o ciclo só continua de onde parou.
export function dayTypeFor(state, today) {
  const n = sessionsDoneThisWeek(state, today);
  return n >= CYCLE.length ? 'livre' : CYCLE[n];
}

export function realUnits(content) {
  return content.units.filter((u) => !u.placeholder && (u.exercises || []).length);
}

export function unitStatus(content, state) {
  // Uma unidade só libera a próxima com 80% ou mais.
  const list = realUnits(content);
  const out = [];
  let open = true;
  for (const u of list) {
    const r = state.units[u.id];
    const passed = !!(r && r.passed);
    out.push({ unit: u, passed, unlocked: open, best: r ? r.best : null });
    if (!passed) open = false;
  }
  return out;
}

export function currentUnit(content, state) {
  const st = unitStatus(content, state);
  const cur = st.find((s) => s.unlocked && !s.passed);
  return cur ? cur.unit : (st.length ? st[st.length - 1].unit : null);
}

export function currentLevel(content, state) {
  const st = unitStatus(content, state);
  const cur = st.find((s) => !s.passed);
  return cur ? cur.unit.level : (st.length ? st[st.length - 1].unit.level : 'A2');
}

function accuracy(state, tags) {
  let r = 0, t = 0;
  for (const tag of tags || []) { const s = state.topicStats[tag]; if (s) { r += s.right; t += s.total; } }
  return t ? r / t : 0.5;
}

// Escolhe exercícios de escrita, dando mais peso aos temas em que você mais erra.
// Exercícios de unidades já concluídas (80%+) saem da escrita: o que você errou nelas já virou cartão.
// Se sobrarem poucos exercícios, eles voltam, para a sessão não ficar vazia.
export function pickWriting(state, content, n, rand) {
  const st = unitStatus(content, state);
  const unlocked = st.filter((s) => s.unlocked).map((s) => s.unit.id);
  const passed = st.filter((s) => s.passed).map((s) => s.unit.id);
  const all = [...exerciseMap(content).values()].filter((e) => !e.unitId || unlocked.includes(e.unitId));
  const fresh = all.filter((e) => !passed.includes(e.unitId));
  const ex = fresh.length >= n ? fresh : all;
  const weighted = ex.map((e) => ({ e, w: 1 + (1 - accuracy(state, e.tags)) * 3, k: 0 }));
  for (const x of weighted) x.k = Math.pow(rand(), 1 / x.w); // amostragem ponderada
  weighted.sort((a, b) => b.k - a.k);
  return weighted.slice(0, n).map((x) => x.e.id);
}

function pickSpeaking(state, content, rand) {
  const used = state.speakingUsed || {};
  const by = (type) => shuffle(content.speaking.filter((s) => s.type === type), rand)
    .sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0));
  return [...by('question').slice(0, 3), ...by('shadow').slice(0, 3)].map((s) => s.id);
}

function nextNotDone(list, doneMap, count) {
  const notDone = list.filter((x) => !doneMap[x.id]);
  const done = list.filter((x) => doneMap[x.id]).sort((a, b) => String(doneMap[a.id]).localeCompare(String(doneMap[b.id])));
  return [...notDone, ...done].slice(0, count).map((x) => x.id);
}

function weekNumber(state, today) {
  // Semanas desde que você começou a usar o app (0, 1, 2...).
  const a = weekStart(state.createdAt || today);
  const b = weekStart(today);
  return Math.max(0, Math.round((new Date(b) - new Date(a)) / (7 * 86400000)));
}

export function buildSession(state, content, today, dayType = dayTypeFor(state, today)) {
  const rand = seeded(today + dayType);
  const unit = currentUnit(content, state);
  const blocks = TEMPLATES[dayType].map(([kind, minutes]) => ({ kind, minutes, done: false, ref: {} }));
  const prayers = content.prayers;
  const prayer = prayers.length ? prayers[weekNumber(state, today) % prayers.length].id : null;

  for (const b of blocks) {
    if (b.kind === 'aula') b.ref.unitId = unit ? unit.id : null;
    if (b.kind === 'escrita') b.ref.exerciseIds = pickWriting(state, content, b.minutes >= 15 ? 8 : 6, rand);
    if (b.kind === 'video') b.ref.videoId = nextNotDone(content.videos, state.videosDone, 1)[0] || null;
    if (b.kind === 'leitura') b.ref.readingIds = nextNotDone(content.readings, state.readingsDone, 2);
    if (b.kind === 'oracao') b.ref.prayerId = prayer;
    if (b.kind === 'speaking') b.ref.speakingIds = pickSpeaking(state, content, rand);
    if (b.kind === 'ditado') {
      if (dayType === 'revisao' && prayer) b.ref.prayerId = prayer;
      else b.ref.exerciseIds = unit ? shuffle((unit.exercises || []).map((e) => e.id), rand).slice(0, 6) : [];
    }
  }
  return { date: today, dayType, blocks, done: false, startedAt: null, finishedAt: null, newCards: 0, correct: 0, answered: 0 };
}

export function weekSecondsBySkill(state, today) {
  const ws = weekStart(today);
  const out = { anki: 0, escrita: 0, aula: 0, listening: 0, speaking: 0, leitura: 0 };
  for (const [d, skills] of Object.entries(state.log)) {
    if (d < ws || d > today) continue;
    for (const [k, v] of Object.entries(skills)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

// Sequência de dias: dias com estudo seguidos. Até 2 dias sem estudar (os dias livres) não quebram a sequência.
export function streak(state, today) {
  const days = Object.entries(state.log)
    .filter(([, s]) => Object.values(s).reduce((a, b) => a + b, 0) >= 60)
    .map(([d]) => d).sort();
  if (!days.length) return { current: 0, best: 0 };
  const gap = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
  let best = 1, run = 1;
  for (let i = 1; i < days.length; i++) {
    run = gap(days[i - 1], days[i]) <= 3 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const current = gap(days[days.length - 1], today) <= 3 ? run : 0;
  return { current, best };
}
