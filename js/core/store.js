// Estado do app guardado no próprio aparelho (localStorage).
import { todayStr } from './util.js';

export const STORAGE_KEY = 'appIngles.v1';
export const SCHEMA = 1;
export const SKILLS = ['anki', 'escrita', 'aula', 'listening', 'speaking', 'leitura'];

export function defaultState(now = new Date()) {
  return {
    schema: SCHEMA,
    createdAt: todayStr(now),
    settings: {
      weeklyGoalMin: 360,
      newCardsPerDay: 10,
      voiceRate: 0.9,
      voiceURI: null,
      theme: 'light',
      startLevel: 'A2-inicio', // onde você estava ao começar (usado na previsão de nível)
    },
    cards: {},          // id do cartão -> estado da repetição espaçada
    userCards: [],      // cartões criados pelos erros ou à mão
    log: {},            // 'AAAA-MM-DD' -> { anki: segundos, escrita: ..., ... }
    manualLog: [],      // { date, skill, minutes, note }
    sessions: {},       // 'AAAA-MM-DD' -> sessão do dia
    units: {},          // id da unidade -> { best, passed, attempts }
    topicStats: {},     // tema -> { right, total }
    daily: {},          // 'AAAA-MM-DD' -> { right, total } (acertos do dia, para ver a tendência)
    xp: 0,
    medals: {},         // id -> data
    videosDone: {},
    readingsDone: {},
    videoIds: {},       // id do vídeo -> ID do YouTube colado por você
    cando: {},          // 'AAAA-MM' -> { idDaFrase: 0|1|2 }
    imported: { units: [], cards: [], drills: [], videos: [], readings: [], prayers: [], speaking: [], cando: [] },
    stats: { reviews: 0, sessionsDone: 0, errorsToCards: 0 },
    lastBackupAt: null,
  };
}

// Completa um estado antigo/importado com os campos que faltarem.
export function migrate(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base, ...raw };
  out.settings = { ...base.settings, ...(raw.settings || {}) };
  out.imported = { ...base.imported, ...(raw.imported || {}) };
  out.stats = { ...base.stats, ...(raw.stats || {}) };
  for (const k of ['cards', 'log', 'sessions', 'units', 'topicStats', 'daily', 'medals', 'videosDone', 'readingsDone', 'videoIds', 'cando']) {
    if (!out[k] || typeof out[k] !== 'object' || Array.isArray(out[k])) out[k] = {};
  }
  for (const k of ['userCards', 'manualLog']) if (!Array.isArray(out[k])) out[k] = [];
  out.settings.weeklyGoalMin = Math.max(30, Math.min(360, Number(out.settings.weeklyGoalMin) || 360));
  out.schema = SCHEMA;
  return out;
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const txt = storage.getItem(STORAGE_KEY);
    return migrate(txt ? JSON.parse(txt) : null);
  } catch (e) {
    console.warn('Estado ilegível, começando do zero', e);
    return defaultState();
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function addTime(state, skill, seconds, date = todayStr()) {
  if (!SKILLS.includes(skill)) skill = 'escrita';
  const day = state.log[date] || (state.log[date] = {});
  day[skill] = (day[skill] || 0) + Math.max(0, Math.round(seconds));
}

export function recordTopic(state, tags, right, date = todayStr()) {
  if (!state.daily || typeof state.daily !== 'object') state.daily = {};
  const day = state.daily[date] || (state.daily[date] = { right: 0, total: 0 });
  day.total += 1;
  if (right) day.right += 1;
  for (const t of tags || []) {
    const s = state.topicStats[t] || (state.topicStats[t] = { right: 0, total: 0 });
    s.total += 1;
    if (right) s.right += 1;
  }
}
