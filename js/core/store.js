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
    savedAt: null,      // quando o estado foi salvo pela última vez (para comparar as cópias)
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
  state.savedAt = new Date().toISOString();
  const txt = JSON.stringify(state);
  storage.setItem(STORAGE_KEY, txt);
  mirrorSave(txt);
}

// ---------- Cópia de segurança dentro do próprio iPhone ----------
// Além do localStorage, o estado vai para o IndexedDB. Se um dos dois for apagado, o app recupera pelo outro.
const IDB_NAME = 'appIngles';
const IDB_STORE = 'kv';

function idbOpen() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('sem IndexedDB'));
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let mirrorTimer = null, mirrorPending = null;
export function mirrorSave(txt) {
  if (!globalThis.indexedDB) return;
  mirrorPending = txt;
  if (mirrorTimer) return;
  mirrorTimer = setTimeout(() => { mirrorTimer = null; mirrorFlush(); }, 1500);
}

export async function mirrorFlush() {
  if (!globalThis.indexedDB || mirrorPending == null) return;
  const txt = mirrorPending; mirrorPending = null;
  try {
    const db = await idbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(txt, STORAGE_KEY);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch { /* sem IndexedDB: fica só o localStorage */ }
}

export async function loadMirror() {
  try {
    const db = await idbOpen();
    const txt = await new Promise((resolve, reject) => {
      const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(STORAGE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return txt ? migrate(JSON.parse(txt)) : null;
  } catch { return null; }
}

// Quanto estudo um estado guarda (segundos no total), para decidir qual cópia é a mais completa.
export function studySeconds(state) {
  let t = 0;
  for (const d of Object.values(state?.log || {})) for (const v of Object.values(d || {})) t += Number(v) || 0;
  return t;
}

// Escolhe entre a cópia do localStorage e a do IndexedDB: a salva por último; se não der para saber, a com mais estudo.
export function pickNewer(a, b) {
  if (!b) return a;
  if (!a) return b;
  if (a.savedAt && b.savedAt) return b.savedAt > a.savedAt ? b : a;
  return studySeconds(b) > studySeconds(a) ? b : a;
}

// Pede ao iPhone para não apagar os dados deste app quando faltar espaço.
export async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch { /* sem suporte */ }
  return false;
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
