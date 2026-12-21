// Conteúdo de estudo: formato, validação e junção dos pacotes.
export const CONTENT_FORMAT = 'app-ingles-content';
export const KINDS = ['units', 'cards', 'drills', 'videos', 'readings', 'prayers', 'speaking', 'cando'];
export const LEVELS = ['A2', 'B1', 'B2', 'C1'];

export function emptyContent() {
  const c = {};
  for (const k of KINDS) c[k] = [];
  return c;
}

const isStr = (x) => typeof x === 'string' && x.trim() !== '';
const isAnswer = (x) => isStr(x) || (Array.isArray(x) && x.length > 0 && x.every(isStr));

function checkExercise(ex, where, errors) {
  if (!ex || typeof ex !== 'object') { errors.push(`${where}: exercício vazio`); return; }
  if (ex.type === 'fill') {
    if (!isStr(ex.prompt) || !ex.prompt.includes('___')) errors.push(`${where}: "fill" precisa de "prompt" com ___`);
    if (!isAnswer(ex.answer)) errors.push(`${where}: "fill" precisa de "answer"`);
  } else if (ex.type === 'translate') {
    if (!isStr(ex.pt)) errors.push(`${where}: "translate" precisa de "pt"`);
    if (!isAnswer(ex.answer)) errors.push(`${where}: "translate" precisa de "answer"`);
  } else if (ex.type === 'choice') {
    if (!isStr(ex.prompt)) errors.push(`${where}: "choice" precisa de "prompt"`);
    if (!Array.isArray(ex.options) || ex.options.length < 2) errors.push(`${where}: "choice" precisa de 2 ou mais "options"`);
    if (!isStr(ex.answer) || !(ex.options || []).includes(ex.answer)) errors.push(`${where}: a "answer" de "choice" tem que ser uma das "options"`);
  } else {
    errors.push(`${where}: tipo de exercício desconhecido "${ex.type}" (use fill, translate ou choice)`);
  }
}

function checkQuestion(q, where, errors) {
  if (!q || !isStr(q.q)) { errors.push(`${where}: pergunta sem "q"`); return; }
  if (q.type === 'mc') {
    if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${where}: "mc" precisa de "options"`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= (q.options || []).length) errors.push(`${where}: "answer" de "mc" é o número da opção certa, começando em 0`);
  } else if (q.type === 'short') {
    if (!isAnswer(q.answers)) errors.push(`${where}: "short" precisa de "answers"`);
  } else if (q.type === 'open') {
    if (!isStr(q.model)) errors.push(`${where}: "open" precisa de "model"`);
  } else errors.push(`${where}: tipo de pergunta desconhecido "${q.type}" (use mc, short ou open)`);
}

const VALIDATORS = {
  units(u, w, e) {
    if (!isStr(u.title)) e.push(`${w}: falta "title"`);
    if (!LEVELS.includes(u.level)) e.push(`${w}: "level" deve ser A2, B1, B2 ou C1`);
    if (typeof u.order !== 'number') e.push(`${w}: falta "order" (número)`);
    if (!u.placeholder) {
      if (!u.lesson || !isStr(u.lesson.intro)) e.push(`${w}: falta "lesson.intro"`);
      if (!Array.isArray(u.exercises) || u.exercises.length < 1) e.push(`${w}: falta "exercises"`);
      else u.exercises.forEach((ex, i) => checkExercise(ex, `${w} exercício ${i + 1}`, e));
    }
  },
  cards(c, w, e) {
    if (!isStr(c.front)) e.push(`${w}: falta "front" (português)`);
    if (!isAnswer(c.back)) e.push(`${w}: falta "back" (inglês)`);
  },
  drills(d, w, e) { checkExercise(d, w, e); },
  videos(v, w, e) {
    if (!isStr(v.title)) e.push(`${w}: falta "title"`);
    if (typeof v.youtubeId !== 'string') e.push(`${w}: "youtubeId" deve ser texto (pode ser "")`);
    if (!Array.isArray(v.questions) || !v.questions.length) e.push(`${w}: falta "questions"`);
    else v.questions.forEach((q, i) => checkQuestion(q, `${w} pergunta ${i + 1}`, e));
  },
  readings(r, w, e) {
    if (!isStr(r.title)) e.push(`${w}: falta "title"`);
    if (!(isStr(r.text) || (Array.isArray(r.text) && r.text.every(isStr)))) e.push(`${w}: falta "text"`);
    (r.questions || []).forEach((q, i) => checkQuestion(q, `${w} pergunta ${i + 1}`, e));
  },
  prayers(p, w, e) {
    if (!isStr(p.title)) e.push(`${w}: falta "title"`);
    if (!Array.isArray(p.lines) || !p.lines.every(isStr)) e.push(`${w}: falta "lines"`);
  },
  speaking(s, w, e) {
    if (s.type === 'question') {
      if (!isStr(s.q) || !isStr(s.model)) e.push(`${w}: "question" precisa de "q" e "model"`);
    } else if (s.type === 'shadow') {
      if (!isStr(s.text)) e.push(`${w}: "shadow" precisa de "text"`);
    } else e.push(`${w}: "type" deve ser question ou shadow`);
  },
  cando(c, w, e) {
    if (!LEVELS.includes(c.level)) e.push(`${w}: "level" inválido`);
    if (!isStr(c.text)) e.push(`${w}: falta "text"`);
  },
};

export function validatePack(obj) {
  const errors = [];
  const counts = {};
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['O conteúdo tem que ser um objeto JSON { ... }.'], counts };
  if (obj.format !== CONTENT_FORMAT) errors.push(`Falta "format": "${CONTENT_FORMAT}" no começo do pacote.`);
  let any = false;
  for (const k of KINDS) {
    if (obj[k] === undefined) continue;
    if (!Array.isArray(obj[k])) { errors.push(`"${k}" tem que ser uma lista [ ... ]`); continue; }
    any = true;
    counts[k] = obj[k].length;
    const seen = new Set();
    obj[k].forEach((item, i) => {
      const w = `${k}[${i}]${item && item.id ? ' (' + item.id + ')' : ''}`;
      if (!item || typeof item !== 'object') { errors.push(`${w}: item vazio`); return; }
      if (!isStr(item.id)) errors.push(`${w}: falta "id"`);
      else if (seen.has(item.id)) errors.push(`${w}: "id" repetido`);
      else seen.add(item.id);
      VALIDATORS[k](item, w, errors);
    });
  }
  if (!any) errors.push('O pacote não tem nenhuma lista de conteúdo (units, cards, drills, videos, readings, prayers, speaking ou cando).');
  return { ok: errors.length === 0, errors, counts };
}

// Junta pacotes: um item com o mesmo id substitui o anterior.
export function mergeContent(...packs) {
  const out = emptyContent();
  const idx = {};
  for (const k of KINDS) idx[k] = new Map();
  for (const p of packs) {
    if (!p) continue;
    for (const k of KINDS) {
      for (const item of p[k] || []) {
        if (idx[k].has(item.id)) out[k][idx[k].get(item.id)] = item;
        else { idx[k].set(item.id, out[k].length); out[k].push(item); }
      }
    }
  }
  out.units.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || a.order - b.order);
  // Cada exercício de unidade ganha um id próprio: "idDaUnidade#número".
  for (const u of out.units) (u.exercises || []).forEach((ex, i) => { ex.id = ex.id || `${u.id}#${i}`; ex.tags = ex.tags || u.tags || []; });
  return out;
}

export async function loadBuiltIn(fetchFn = globalThis.fetch, base = 'content/') {
  const index = await (await fetchFn(base + 'index.json')).json();
  const packs = [];
  for (const f of index.files) packs.push(await (await fetchFn(base + f)).json());
  return packs;
}

// Todos os exercícios por id (unidades + treinos extras).
export function exerciseMap(content) {
  const m = new Map();
  for (const u of content.units) for (const ex of u.exercises || []) m.set(ex.id, { ...ex, unitId: u.id });
  for (const d of content.drills) m.set(d.id, d);
  return m;
}

// Frase em inglês completa de um exercício (para virar cartão ou ditado).
export function exerciseEnglish(ex) {
  if (ex.en) return ex.en;
  if (ex.type === 'translate') return Array.isArray(ex.answer) ? ex.answer[0] : ex.answer;
  if (ex.type === 'fill') return ex.prompt.replace('___', Array.isArray(ex.answer) ? ex.answer[0] : ex.answer).replace(/\s*\([^)]*\)/, '');
  return null;
}
