// App de inglês: telas, navegação e estado. Sem build, sem servidor.
import { $, $$, esc, toast, floatXp, progressBar, fmtClock, fmtDateBR, INPUT_ATTRS, speakBtn } from './ui.js';
import { loadState, saveState, addTime, SKILLS, defaultState, loadMirror, mirrorFlush, pickNewer, requestPersist } from './core/store.js';
import { todayStr, weekStart, addDays, daysBetween, monthKey, fmtMinutes } from './core/util.js';
import { loadBuiltIn, mergeContent, validatePack, KINDS, CONTENT_FORMAT, LEVELS } from './core/content.js';
import { buildSession, dayTypeFor, DAY_INFO, BLOCK_INFO, sessionsDoneThisWeek, unitStatus, currentLevel, weekSecondsBySkill, streak, CYCLE } from './core/plan.js';
import { countDue, isDue } from './core/srs.js';
import { normalize } from './core/check.js';
import { backupToText, backupFileName, parseBackup } from './core/backup.js';
import { makeIcs } from './core/ics.js';
import { projections, accuracyTrend, weakestSkill, weakestTopic, START_POINTS, LEVEL_HOURS, history } from './core/insights.js';
import { speak, stopSpeaking, voices, canSpeak } from './speech.js';
import { RUNNERS, runUnit, runReading, runPrayer, runVideo, lessonHtml } from './blocks.js';
import { icon } from './icons.js';
import { heroArt, saintArt, saintPicture, heroPicture, bindFallbacks, HERO_PAINTING, banner } from './art.js';

export const APP_VERSION = '1.7.0';

const SKILL_LABEL = { anki: 'Cartões', escrita: 'Escrita', aula: 'Aula', listening: 'Listening', speaking: 'Speaking', leitura: 'Leitura' };
const SKILL_SPLIT = { escrita: 75, listening: 75, aula: 60, speaking: 60, anki: 45, leitura: 45 }; // minutos de 6 h
const TAG_LABEL = {
  'past-ed': 'Passado regular (-ed)', 'past-irregular': 'Passado irregular', 'past-neg-q': 'Passado: negativa e pergunta',
  'third-person': '3ª pessoa (-s)', 'going-to': 'Futuro com going to', will: 'Futuro com will', 'present-perfect': 'Present perfect',
  prepositions: 'Preposições', spelling: 'Grafia', 'church-vocab': 'Vocabulário católico', compreensao: 'Compreensão (vídeo e leitura)',
  listening: 'Ditado', 'daily-life': 'Dia a dia', work: 'Trabalho com dados', faith: 'Vida de fé', gym: 'Academia', music: 'Violão e música',
};
const GOALS = [['B1', '2027-06-30'], ['B2', '2027-12-31'], ['C1', '2028-12-31']];
const MEDALS = [
  { id: 'first', icon: 'leaf', name: 'Primeira sessão', test: (s) => s.stats.sessionsDone >= 1 },
  { id: 's10', icon: 'calendar-heart', name: '10 sessões', test: (s) => s.stats.sessionsDone >= 10 },
  { id: 's40', icon: 'flame', name: '40 sessões', test: (s) => s.stats.sessionsDone >= 40 },
  { id: 'week', icon: 'calendar-heart', name: 'Semana completa (5 sessões)', test: (s) => weekFull(s) },
  { id: 'streak7', icon: 'target', name: 'Sequência de 7 dias', test: (s) => streak(s, todayStr()).best >= 7 },
  { id: 'r100', icon: 'layers', name: '100 revisões de cartões', test: (s) => s.stats.reviews >= 100 },
  { id: 'r1000', icon: 'brain', name: '1.000 revisões de cartões', test: (s) => s.stats.reviews >= 1000 },
  { id: 'unit1', icon: 'award', name: 'Primeira unidade concluída', test: (s) => Object.values(s.units).some((u) => u.passed) },
  { id: 'a2', icon: 'graduation-cap', name: 'Todas as unidades A2', test: (s) => allLevelPassed(s, 'A2') },
  { id: 'h10', icon: 'timer', name: '10 horas de estudo', test: (s) => totalSeconds(s) >= 36000 },
  { id: 'h50', icon: 'trophy', name: '50 horas de estudo', test: (s) => totalSeconds(s) >= 180000 },
  { id: 'saints', icon: 'book-heart', name: '8 histórias de santos', test: (s) => Object.keys(s.readingsDone).length >= 8 },
  { id: 'videos', icon: 'clapperboard', name: '8 vídeos', test: (s) => Object.keys(s.videosDone).length >= 8 },
  { id: 'backup', icon: 'download', name: 'Primeiro backup', test: (s) => !!s.lastBackupAt },
];

let state = loadState();
let content = null;
let builtInPacks = [];
let cleanup = [];
const view = () => $('#view');

function weekFull(s) {
  const byWeek = {};
  for (const [d, x] of Object.entries(s.sessions)) if (x.done && x.dayType !== 'livre') byWeek[weekStart(d)] = (byWeek[weekStart(d)] || 0) + 1;
  return Object.values(byWeek).some((n) => n >= 5);
}
function allLevelPassed(s, level) {
  const units = unitStatus(content, s).filter((u) => u.unit.level === level);
  return units.length > 0 && units.every((u) => u.passed);
}
function totalSeconds(s) {
  let t = 0;
  for (const d of Object.values(s.log)) for (const v of Object.values(d)) t += v;
  return t;
}

function save() {
  try { saveState(state); } catch (e) { toast('Não consegui salvar. A memória do aparelho pode estar cheia.'); }
}

function allCards() { return [...content.cards, ...state.userCards]; }

const ctx = {
  get state() { return state; },
  get content() { return content; },
  today: () => todayStr(),
  save,
  allCards,
  session: () => state.sessions[todayStr()] || null,
  speak: (text, rate) => speak(text, { rate: rate || state.settings.voiceRate, voiceURI: state.settings.voiceURI }),
  addXp(n, anchor) { state.xp += n; if (anchor && n >= 5) floatXp(n, anchor); },
  addErrorCard(pt, en, tags = []) {
    const key = normalize(en);
    if (allCards().some((c) => (Array.isArray(c.back) ? c.back : [c.back]).some((b) => normalize(b) === key))) return false;
    state.userCards.push({ id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), front: pt, back: en, tags, source: 'erro', createdAt: todayStr() });
    state.stats.errorsToCards += 1;
    const s = ctx.session();
    if (s) s.newCards += 1;
    return true;
  },
  checkMedals,
};

function checkMedals() {
  for (const m of MEDALS) {
    if (state.medals[m.id]) continue;
    try { if (m.test(state)) { state.medals[m.id] = todayStr(); toast(`Nova medalha: ${m.name}`); } } catch { /* conteúdo ainda carregando */ }
  }
}

function ensureSession() {
  const t = todayStr();
  if (!state.sessions[t]) { state.sessions[t] = buildSession(state, content, t); save(); }
  return state.sessions[t];
}

function rebuildContent() {
  content = mergeContent(...builtInPacks, state.imported);
}

// ---------- Cronômetro dos blocos ----------
function startTimer(skill, initial, onTick) {
  let elapsed = initial || 0, pending = 0;
  const flush = () => { if (skill && pending) { addTime(state, skill, pending); pending = 0; save(); } };
  const id = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    elapsed += 1; pending += 1;
    onTick && onTick(elapsed);
    if (pending >= 10) flush();
  }, 1000);
  // Ao sair do app (trocar de app, bloquear a tela), salva na hora os segundos que ainda não tinham sido gravados.
  const onHide = () => { if (document.visibilityState !== 'visible') { flush(); mirrorFlush(); } };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onHide);
  const stop = () => { clearInterval(id); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide); flush(); };
  cleanup.push(stop);
  // Tempo estudado fora da tela do app (ex.: vídeo aberto no app do YouTube).
  const add = (secs) => { const n = Math.max(0, Math.round(secs)); if (!n) return; elapsed += n; pending += n; onTick && onTick(elapsed); flush(); };
  return { elapsed: () => elapsed, stop, add };
}

function header(title, back = '#/hoje') {
  return `<header class="top"><a class="back-link" href="${back}" aria-label="Voltar">‹</a><h1>${esc(title)}</h1></header>`;
}

// ---------- Tela: Hoje ----------
function calmMessage(s) {
  const t = todayStr();
  const goal = state.settings.weeklyGoalMin * 60;
  const done = Object.values(weekSecondsBySkill(state, t)).reduce((a, b) => a + b, 0);
  const left = Math.max(0, goal - done);
  const n = sessionsDoneThisWeek(state, t) + (s.done && s.dayType !== 'livre' ? 1 : 0);
  if (s.dayType === 'livre') return `Você já fez as 5 sessões desta semana. Hoje é livre. Se quiser, tem uma sessão leve abaixo.`;
  const dayN = Math.min(5, sessionsDoneThisWeek(state, t) + 1);
  const time = left > 0 ? `Nesta semana você fez ${fmtMinutes(done)} de ${fmtMinutes(goal)}. Faltam ${fmtMinutes(left)}, no seu ritmo.` : 'Você já bateu a meta de horas desta semana. Que bênção!';
  return `${s.done ? `Sessão de hoje feita. Você está com ${n} de 5 sessões na semana.` : `Hoje é o dia ${dayN} de 5 da sua semana.`} ${time}`;
}

// Versículos curtos (tradução Douay-Rheims, domínio público) para a tela inicial.
const VERSES = [
  ['Come to me, all you that labour, and are burdened, and I will refresh you.', 'Matthew 11:28'],
  ['Be still and see that I am God.', 'Psalm 46:10'],
  ['Peace I leave with you, my peace I give unto you.', 'John 14:27'],
  ['Rejoice in the Lord always; again, I say, rejoice.', 'Philippians 4:4'],
  ['Fear not; for, behold, I bring you good tidings of great joy.', 'Luke 2:10'],
  ['I can do all things in him who strengtheneth me.', 'Philippians 4:13'],
  ['Ask, and it shall be given you: seek, and you shall find.', 'Matthew 7:7'],
];

function viewHome() {
  const t = todayStr();
  const s = ensureSession();
  const info = DAY_INFO[s.dayType];
  const next = s.blocks.findIndex((b) => !b.done);
  const total = s.blocks.reduce((a, b) => a + b.minutes, 0);
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const due = countDue(allCards(), state.cards, t);
  const lastBk = state.lastBackupAt ? daysBetween(state.lastBackupAt.slice(0, 10), t) : null;
  const hasData = Object.keys(state.log).length > 0;
  const needBackup = hasData && (lastBk === null || lastBk >= 7);
  const needCando = hasData && !state.cando[monthKey(t)];
  const doneN = s.blocks.filter((b) => b.done).length;
  const verse = VERSES[Math.abs(daysBetween('2026-01-01', t)) % VERSES.length];

  view().innerHTML = `
    <header class="hero">
      <div class="hero-art">${heroPicture()}</div>
      <p class="small credit hero-credit">${esc(HERO_PAINTING.credit)}</p>
      <div class="hero-text">
        <div class="hello">${hello}${state.xp ? ` <span class="xp-pill">${icon('star')} ${state.xp} XP</span>` : ''}</div>
        <h1>A sessão de hoje</h1>
        <div class="day-type">${icon(info.icon)} <span>${esc(info.label)} · cerca de ${total} min</span></div>
      </div>
    </header>
    <p class="calm">${esc(calmMessage(s))}</p>
    ${needBackup ? `<a class="card banner warn" href="#/backup">${icon('download')}<span>${lastBk === null ? 'Você ainda não fez backup.' : `Seu último backup foi há ${lastBk} dias.`} Exporte agora, leva 1 minuto. O iPhone às vezes apaga dados de apps da Tela de Início.</span></a>` : ''}
    <section class="card plan">
      <div class="plan-head"><h2>Seu caminho de hoje</h2><span class="small">${doneN} de ${s.blocks.length}</span></div>
      ${progressBar(doneN, s.blocks.length)}
      <ol class="blocks">
        ${s.blocks.map((b, i) => {
          const bi = BLOCK_INFO[b.kind];
          return `<li class="block ${b.done ? 'done' : ''} ${i === next ? 'current' : ''}"><a href="#/bloco/${i}">
            <span class="b-ic k-${b.kind}">${icon(b.done ? 'check' : bi.icon)}</span><span class="b-label">${esc(bi.label)}</span><span class="b-min">${b.minutes} min</span></a></li>`;
        }).join('')}
      </ol>
      ${next >= 0 ? `<a class="btn primary wide huge" href="#/bloco/${next}">${icon('play')} ${next === 0 && !s.startedAt ? 'Começar' : 'Continuar'}</a>`
        : `<div class="done-card center"><div class="big-ic">${icon('party-popper')}</div><h2>Tudo feito por hoje</h2><p>${due ? `Ainda há ${due} cartões devidos, se quiser revisar mais.` : 'Bom descanso!'}</p>${due ? '<a class="btn ghost wide" href="#/extra/anki">Revisar mais cartões</a>' : ''}</div>`}
    </section>
    <section class="card verse">
      <div class="kind">Palavra do dia</div>
      <blockquote>${esc(verse[0])}</blockquote>
      <div class="row between"><span class="small">${esc(verse[1])}</span>${speakBtn(verse[0], '')}</div>
    </section>
    ${!state.reminders ? `<a class="card banner info" href="#/lembretes">${icon('bell')}<span>Quer um lembrete no Calendário do iPhone? De segunda a sexta, às 7h.</span></a>` : ''}
    ${needCando ? `<a class="card banner info" href="#/cando">${icon('notebook-pen')}<span>Autoavaliação do mês: 2 minutos para ver o que você já consegue fazer.</span></a>` : ''}
    <div class="mini-stats"><span>${icon('layers')} ${due} cartões devidos</span><span>${icon('flame')} ${streak(state, t).current} dia(s) de sequência</span></div>
  `;
  view().querySelectorAll('[data-speak]').forEach((b) => b.addEventListener('click', () => ctx.speak(b.dataset.speak)));
  bindFallbacks(view());
}

// ---------- Tela: bloco da sessão ----------
function viewBlock(n) {
  const s = ensureSession();
  const b = s.blocks[n];
  if (!b) return go('#/hoje');
  if (!s.startedAt) { s.startedAt = new Date().toISOString(); save(); }
  const bi = BLOCK_INFO[b.kind];
  view().innerHTML = `${header(bi.label)}
    <div class="block-meta"><span>Bloco ${n + 1} de ${s.blocks.length}</span><span class="clock">${icon('timer')} <b>${fmtClock(b.elapsed || 0)}</b> / ${b.minutes}:00</span></div>
    <div class="clock-bar">${progressBar(b.elapsed || 0, b.minutes * 60)}</div>
    ${['leitura', 'oracao'].includes(b.kind) ? '' : banner(bi.art, 'block-banner')}
    <div class="block-body"></div>`;
  bindFallbacks(view());
  const clockEl = $('.clock b'), barEl = $('.clock-bar');
  const timer = startTimer(bi.skill, b.elapsed || 0, (e) => {
    b.elapsed = e;
    clockEl.textContent = fmtClock(e);
    barEl.innerHTML = progressBar(e, b.minutes * 60, e >= b.minutes * 60 ? 'full' : '');
  });
  const tm = { elapsed: () => timer.elapsed(), target: () => b.minutes * 60, add: (x) => timer.add(x) };
  const finish = (res = {}) => {
    timer.stop();
    stopSpeaking();
    b.done = true;
    if (res.closing || b.kind === 'fechamento') {
      if (!s.done) { s.done = true; s.finishedAt = new Date().toISOString(); state.stats.sessionsDone += 1; state.xp += 100; }
    } else state.xp += 20;
    checkMedals();
    save();
    const nxt = s.blocks.findIndex((x, i) => !x.done && i > n);
    const any = s.blocks.findIndex((x) => !x.done);
    window.scrollTo(0, 0);
    go(nxt >= 0 ? `#/bloco/${nxt}` : any >= 0 ? `#/bloco/${any}` : '#/hoje');
  };
  RUNNERS[b.kind](ctx, b, $('.block-body'), finish, tm);
}

// Prática livre fora da sessão (o tempo também conta).
function practice(title, skill, back, run) {
  view().innerHTML = `${header(title, back)}<div class="block-meta"><span>Prática livre</span><span class="clock">${icon('timer')} <b>0:00</b></span></div><div class="block-body"></div>`;
  const clockEl = $('.clock b');
  const timer = startTimer(skill, 0, (e) => { clockEl.textContent = fmtClock(e); });
  run($('.block-body'), () => { timer.stop(); checkMedals(); save(); go(back); }, { elapsed: () => timer.elapsed(), target: () => 15 * 60, add: (x) => timer.add(x) });
}

// ---------- Tela: Unidades ----------
function viewUnits() {
  const st = unitStatus(content, state);
  const placeholders = content.units.filter((u) => u.placeholder);
  const byLevel = LEVELS.map((lv) => {
    const real = st.filter((x) => x.unit.level === lv);
    const ph = placeholders.filter((u) => u.level === lv);
    if (!real.length && !ph.length) return '';
    return `<h2 class="level-title">${lv}</h2><ul class="units">
      ${real.map((x) => `<li class="unit ${x.passed ? 'passed' : x.unlocked ? 'open' : 'locked'}">
        ${x.unlocked ? `<a href="#/unidade/${encodeURIComponent(x.unit.id)}">` : '<div>'}
        <span class="u-icon">${icon(x.passed ? 'circle-check' : x.unlocked ? 'play' : 'lock')}</span>
        <span class="u-title">${esc(x.unit.title)}</span>
        <span class="u-score">${x.best !== null ? Math.round(x.best * 100) + '%' : ''}</span>
        ${x.unlocked ? '</a>' : '</div>'}</li>`).join('')}
      ${ph.map((u) => `<li class="unit soon"><div><span class="u-icon">${icon('hourglass')}</span><span class="u-title">${esc(u.title)}</span><span class="u-score">em breve</span></div></li>`).join('')}
    </ul>`;
  }).join('');
  view().innerHTML = `<header class="top"><h1>Unidades</h1></header>${banner('zvenigorod', 'screen-banner')}
    <div class="card soft">Cada unidade libera a próxima quando você acerta 80% ou mais. Seu nível agora: <b>${currentLevel(content, state)}</b>.</div>${byLevel}`;
  bindFallbacks(view());
}

function viewUnit(id) {
  const unit = content.units.find((u) => u.id === id);
  if (!unit || unit.placeholder) return go('#/unidades');
  practice(unit.title, 'aula', '#/unidades', (el, done) => runUnit(ctx, unit, el, done));
}

// ---------- Tela: Progresso ----------
function timelineHtml() {
  const t = todayStr();
  const start = state.createdAt <= t ? state.createdAt : t;
  const end = GOALS[GOALS.length - 1][1];
  const span = Math.max(1, daysBetween(start, end));
  const pos = (d) => Math.max(0, Math.min(100, (daysBetween(start, d) / span) * 100));
  const nextGoal = GOALS.find(([, d]) => d >= t);
  const weeks = nextGoal ? Math.ceil(daysBetween(t, nextGoal[1]) / 7) : 0;
  return `<div class="timeline">
      <div class="tl-track"><span class="tl-fill" style="width:${pos(t)}%"></span></div>
      <div class="tl-mark start" style="left:0%"><b>A2</b><small>${fmtDateBR(start)}</small></div>
      ${GOALS.map(([lv, d]) => `<div class="tl-mark" style="left:${pos(d)}%"><b>${lv}</b><small>${fmtDateBR(d).slice(3)}</small></div>`).join('')}
      <div class="tl-today" style="left:${pos(t)}%"><span>hoje</span></div>
    </div>
    ${nextGoal ? `<p class="small center">Faltam ${weeks} semanas para a meta ${nextGoal[0]}. Nível atual pelas unidades: <b>${currentLevel(content, state)}</b>.</p>` : ''}`;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const fmtMonth = (d) => (d ? `${MONTHS[Number(d.slice(5, 7)) - 1]}/${d.slice(0, 4)}` : 'sem previsão');
const fmtH = (h) => (h >= 10 ? Math.round(h) : Math.round(h * 10) / 10).toLocaleString('pt-BR');

// Card "Seu nível e projeção": nível estimado, ritmo real e quando cada meta deve chegar.
function levelHtml() {
  const t = todayStr();
  const pr = projections(state, content, t, GOALS);
  const { est, pace: pc } = pr;
  const unitsLevel = currentLevel(content, state);
  const STATUS = {
    reached: ['good', 'alcançado'],
    ahead: ['good', 'adiantado'],
    ontrack: ['good', 'no prazo'],
    behind: ['low', 'atrasado'],
    stopped: ['low', 'sem ritmo ainda'],
  };
  const rows = pr.list.map((g) => {
    const [tone, label] = STATUS[g.status];
    let note = '';
    if (g.status === 'behind') note = `${g.lateWeeks} semana(s) depois da meta. Para chegar no prazo: cerca de ${fmtH(g.required)} h por semana.`;
    else if (g.status === 'stopped') note = `Para chegar no prazo: cerca de ${fmtH(g.required)} h por semana.`;
    else if (g.status !== 'reached') note = `Faltam cerca de ${fmtH(g.remaining)} h de estudo.`;
    return `<div class="proj-row">
      <span class="proj-lv">${g.level}</span>
      <span class="proj-main"><b>${g.status === 'reached' ? 'Já alcançado' : fmtMonth(g.date)}</b><small>meta: ${fmtMonth(g.goalDate)}${note ? ' · ' + note : ''}</small></span>
      <span class="tag ${tone}">${label}</span></div>`;
  }).join('');
  const paceLine = pc.source === 'real'
    ? `Seu ritmo real: <b>${fmtH(pc.hoursPerWeek)} h por semana</b> (média dos últimos ${pc.days} dias).`
    : pc.source === 'misto'
      ? `Seu ritmo real até agora é de ${fmtH(pc.real)} h por semana (${pc.days} dia(s) desde o primeiro estudo). Como ainda é pouco tempo, misturei com a sua meta de ${fmtH(pc.planned)} h: <b>${fmtH(pc.hoursPerWeek)} h por semana</b>. A cada dia o ritmo real pesa mais; com 2 semanas, vale só ele.`
      : `Ainda não há estudo registrado, então usei a sua meta: <b>${fmtH(pc.hoursPerWeek)} h por semana</b>.`;
  const gate = est.level !== 'A2' && unitsLevel === 'A2'
    ? `<p class="small">Pelas horas você já está no ${est.level}. Conclua as unidades A2 com 80% para confirmar.</p>` : '';
  return `<section class="card level-card"><h2>Seu nível e projeção</h2>
    <div class="lvl-head"><span class="lvl-badge">${est.level}</span>
      <div><b>${est.next ? `${Math.round(est.pct * 100)}% do caminho até o ${est.next}` : 'Nível C1 alcançado'}</b>
      <small>${fmtH(est.studied)} h estudadas no app${est.next ? ` · faltam cerca de ${fmtH(Math.max(0, LEVEL_HOURS[est.next] - est.hours))} h de ${fmtH(LEVEL_HOURS[est.next] - LEVEL_HOURS[est.level])} h até o ${est.next}` : ''} · nível pelas unidades: ${unitsLevel}</small></div></div>
    ${est.next ? progressBar(est.pct * 100, 100, 'good') : ''}
    <p class="small">${paceLine}</p>
    <div class="proj">${rows}</div>
    ${gate}
    <h3 class="sub">Se você estudar…</h3>
    <div class="scen">${pr.scenarios.map((sc) => `<div class="scen-col${Math.abs(sc.hoursPerWeek - pc.hoursPerWeek) < 0.75 ? ' on' : ''}"><b>${fmtH(sc.hoursPerWeek)} h/sem</b>${sc.dates.map((d) => `<small>${d.level}: ${fmtMonth(d.date)}</small>`).join('')}</div>`).join('')}</div>
    <label class="start-pick">Onde eu estava quando comecei<select id="startLevel">${Object.entries(START_POINTS).map(([k, v]) => `<option value="${k}" ${k === est.startKey ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
    <details class="how"><summary>Como calculei</summary>
      <p class="small">Uso como referência as horas de estudo que costumam levar a cada nível do Quadro Europeu (CEFR), segundo a Cambridge: A2 ≈ ${LEVEL_HOURS.A2} h, B1 ≈ ${LEVEL_HOURS.B1} h, B2 ≈ ${LEVEL_HOURS.B2} h, C1 ≈ ${LEVEL_HOURS.C1} h, contando desde o zero. Somo ao seu ponto de partida as horas que você estudou aqui (tempo do app e tempo lançado à mão).</p>
      <p class="small">Cada hora vale um pouco mais ou menos conforme o seu acerto nas últimas 4 semanas${est.quality.neutral ? ' (ainda neutro: preciso de 20 respostas)' : `: hoje ${Math.round(est.quality.acc * 100)}% de acerto, fator ${est.quality.factor.toFixed(2).replace('.', ',')}`}. A autoavaliação do mês ajusta pouco${est.cando ? ` (agora ${est.candoAdj >= 0 ? '+' : '−'}${fmtH(Math.abs(est.candoAdj))} h)` : ''}. As unidades confirmam o nível.</p>
      <p class="small">É uma estimativa para orientar o ritmo, não um certificado. Uma prova oficial ou o seu professor dão a palavra final.</p>
    </details>
  </section>`;
}

// Card "Sinais": o que está indo bem e o que pede atenção.
function signalsHtml() {
  const t = todayStr();
  const out = [];
  const tr = accuracyTrend(state, t);
  if (tr.kind === 'sobe') out.push(['trending-up', 'good', `Seu acerto subiu ${tr.diff} pontos nas últimas 2 semanas (agora ${Math.round(tr.now.acc * 100)}%).`]);
  else if (tr.kind === 'cai') out.push(['trending-down', 'low', `Seu acerto caiu ${-tr.diff} pontos nas últimas 2 semanas (agora ${Math.round(tr.now.acc * 100)}%). Vale revisar com calma.`]);
  else if (tr.kind === 'estavel') out.push(['activity', '', `Seu acerto está estável em ${Math.round(tr.now.acc * 100)}%.`]);
  else if (tr.kind === 'novo') out.push(['activity', '', `Acerto das últimas 2 semanas: ${Math.round(tr.now.acc * 100)}%. A tendência aparece com mais 2 semanas.`]);
  const ws = weakestSkill(state, SKILL_SPLIT, t);
  if (ws) out.push(['clock', 'low', `${SKILL_LABEL[ws.skill]} recebeu menos tempo do que o plano reserva (${Math.round(ws.share * 100)}% do seu tempo, o plano prevê ${Math.round(ws.planned * 100)}%).`]);
  const wt = weakestTopic(state);
  if (wt) out.push(['target', 'low', `Tema que mais pede atenção: ${TAG_LABEL[wt.tag] || wt.tag} (${Math.round(wt.acc * 100)}% de acerto). O app já puxa mais exercícios dele.`]);
  const st = unitStatus(content, state);
  const passed = st.filter((u) => u.passed).length;
  if (st.length) out.push(['award', passed ? 'good' : '', `Unidades concluídas: ${passed} de ${st.length}.`]);
  const est = projections(state, content, t, []).est;
  if (est.cando) out.push(['notebook-pen', est.cando.ratio >= 0.6 ? 'good' : '', `Na autoavaliação de ${fmtMonth(est.cando.month + '-01')}, você marcou ${Math.round(est.cando.ratio * 100)}% das frases do ${est.cando.level} como “consigo”.`]);
  else out.push(['notebook-pen', '', 'Faça a autoavaliação do mês em Mais. Ela ajuda a afinar a previsão.']);
  if (!out.length) return '';
  return `<section class="card"><h2>Sinais</h2><ul class="signals">${out.map(([ic, tone, txt]) => `<li class="${tone}">${icon(ic)}<span>${esc(txt)}</span></li>`).join('')}</ul></section>`;
}

function viewProgress() {
  const t = todayStr();
  const goal = state.settings.weeklyGoalMin * 60;
  const bySkill = weekSecondsBySkill(state, t);
  const week = Object.values(bySkill).reduce((a, b) => a + b, 0);
  const sk = streak(state, t);
  const cards = allCards();
  const due = countDue(cards, state.cards, t);
  const seen = cards.filter((c) => state.cards[c.id] && state.cards[c.id].due).length;
  const learned = cards.filter((c) => state.cards[c.id] && state.cards[c.id].interval >= 21).length;
  const topics = Object.entries(state.topicStats).filter(([, v]) => v.total >= 3).sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total);
  const scale = state.settings.weeklyGoalMin / 360;

  // Histórico completo, guardado no aparelho (e na cópia do IndexedDB).
  const hi = history(state, t, 8);
  const weekMax = Math.max(goal, ...hi.weeks.map((w) => w.sec), 1);
  const dayMax = Math.max(state.settings.weeklyGoalMin * 60 / 5, ...hi.lastDays.map((d) => d.sec), 1);
  const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const wd = (d) => WD[new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 12).getDay()];

  view().innerHTML = `<header class="top"><h1>Progresso</h1></header>${banner('trinity', 'screen-banner')}
    ${levelHtml()}
    ${signalsHtml()}
    <section class="card"><h2>Semana</h2>
      <div class="big-num">${fmtMinutes(week)} <small>de ${fmtMinutes(goal)}</small></div>
      ${progressBar(week, goal, week >= goal ? 'full' : '')}
      <div class="mini-stats"><span>${icon('flame')} Sequência: ${sk.current} dia(s)</span><span>${icon('award')} Melhor: ${sk.best}</span><span>${icon('circle-check')} Sessões: ${state.stats.sessionsDone}</span></div>
      <p class="small">Na sequência, até 2 dias sem estudar (seus dias livres) não quebram a contagem.</p>
    </section>
    <section class="card"><h2>Horas por habilidade (semana)</h2>
      ${SKILLS.map((k) => `<div class="skill-row"><span>${SKILL_LABEL[k]}</span><span class="small">${fmtMinutes(bySkill[k] || 0)} / ${fmtMinutes(SKILL_SPLIT[k] * 60 * scale)}</span>${progressBar(bySkill[k] || 0, SKILL_SPLIT[k] * 60 * scale)}</div>`).join('')}
    </section>
    <section class="card"><h2>Histórico de estudo</h2>
      <div class="stats"><div><b>${fmtH(hi.totalSec / 3600)} h</b><span>no total${hi.first ? `, desde ${fmtDateBR(hi.first)}` : ''}</span></div><div><b>${hi.daysStudied}</b><span>dias com estudo</span></div><div><b>${fmtMinutes(hi.avgPerStudyDay)}</b><span>média por dia estudado</span></div><div><b>${hi.bestDay ? fmtMinutes(hi.bestDay.sec) : '0 min'}</b><span>melhor dia${hi.bestDay ? ` (${fmtDateBR(hi.bestDay.date).slice(0, 5)})` : ''}</span></div></div>
      <h3 class="sub">Por semana</h3>
      <div class="hist${hi.weeks.length > 5 ? ' many' : ''}">${hi.weeks.map((w) => `<div class="hcol"><span class="hbar" style="height:${Math.min(100, (w.sec / weekMax) * 100)}%"></span><small>${fmtDateBR(w.ws).slice(0, 5)}</small><b>${(w.sec / 3600).toFixed(1).replace('.', ',')}h</b></div>`).join('')}</div>
      <p class="small">A meta da semana é ${fmtMinutes(goal)}. Cada coluna começa na segunda-feira.</p>
      ${hi.lastDays.length ? `<h3 class="sub">Últimos dias</h3>
      ${hi.lastDays.map((d) => `<div class="skill-row"><span>${wd(d.date)} ${fmtDateBR(d.date).slice(0, 5)}</span><span class="small">${d.sec ? fmtMinutes(d.sec) : 'sem estudo'}</span>${progressBar(d.sec, dayMax, d.sec ? '' : 'low')}</div>`).join('')}` : ''}
      ${hi.manualSec ? `<p class="small">Inclui ${fmtMinutes(hi.manualSec)} lançados à mão.</p>` : ''}
      <p class="small">Tudo fica guardado neste iPhone, em duas cópias. Mesmo assim, faça o backup toda semana em Mais › Backup.</p>
    </section>
    <section class="card"><h2>Cartões</h2>
      <div class="stats"><div><b>${due}</b><span>devidos hoje</span></div><div><b>${seen}</b><span>já vistos</span></div><div><b>${learned}</b><span>firmes (21+ dias)</span></div><div><b>${cards.length}</b><span>no baralho</span></div></div>
    </section>
    <section class="card"><h2>Acerto por tema</h2>
      ${topics.length ? topics.map(([k, v]) => { const p = Math.round((v.right / v.total) * 100); return `<div class="skill-row"><span>${esc(TAG_LABEL[k] || k)}</span><span class="small">${p}% (${v.total})</span>${progressBar(p, 100, p >= 80 ? 'good' : p < 60 ? 'low' : '')}</div>`; }).join('') : '<p class="small">Aparece depois de alguns exercícios.</p>'}
    </section>
    <section class="card"><h2>Rumo às metas</h2>${timelineHtml()}</section>
    <section class="card"><h2>Medalhas · ${state.xp} XP</h2>
      <div class="medals">${MEDALS.map((m) => `<div class="medal ${state.medals[m.id] ? 'got' : ''}"><span class="medal-ic">${icon(m.icon)}</span><small>${esc(m.name)}</small></div>`).join('')}</div>
    </section>
    <a class="btn ghost wide" href="#/tempo">${icon('plus')} Lançar tempo manual</a>`;
  bindFallbacks(view());
  $('#startLevel')?.addEventListener('change', (e) => { state.settings.startLevel = e.target.value; save(); viewProgress(); });
}

// ---------- Tela: Mais ----------
function viewMore() {
  const items = [
    ['#/ler', 'book-heart', 'Ler e rezar', 'Histórias de santos, orações e vídeos'],
    ['#/baralho', 'layers', 'Meu baralho', 'Ver e adicionar cartões'],
    ['#/tempo', 'timer', 'Lançar tempo manual', 'Ex.: conversa com o professor'],
    ['#/cando', 'notebook-pen', 'Autoavaliação do mês', 'Frases "can do" do CEFR'],
    ['#/lembretes', 'bell', 'Lembretes de estudo', 'Avisos no Calendário do iPhone'],
    ['#/backup', 'download', 'Backup', 'Exportar e importar seus dados'],
    ['#/importar', 'package', 'Importar conteúdo', 'Colar um pacote novo do professor'],
    ['#/ajustes', 'settings', 'Ajustes', 'Meta semanal, voz, cartões novos'],
  ];
  view().innerHTML = `<header class="top"><h1>Mais</h1></header>${banner('vladimir', 'screen-banner')}
    <ul class="menu">${items.map(([h, e, t, d]) => `<li><a href="${h}"><span class="m-ic">${icon(e)}</span><span><b>${t}</b><small>${d}</small></span><span class="chev">›</span></a></li>`).join('')}</ul>
    <p class="small center">App de inglês · versão ${APP_VERSION} · funciona offline (menos os vídeos)</p>
    <p class="small center">Arte sacra: pinturas e ícones em domínio público, via Wikimedia Commons.</p>`;
  bindFallbacks(view());
}

function viewLer() {
  view().innerHTML = `${header('Ler e rezar', '#/mais')}${banner('ustyug', 'screen-banner')}
    <h2 class="level-title">Histórias de santos</h2>
    <ul class="menu">${content.readings.map((r) => `<li><a href="#/ler/${encodeURIComponent(r.id)}"><span class="m-thumb">${saintPicture(r, true)}</span><span><b>${esc(r.title)}</b><small>${esc(r.level || '')}${r.feast ? ' · ' + esc(r.feast) : ''}</small></span><span class="chev">›</span></a></li>`).join('')}</ul>
    <h2 class="level-title">Orações</h2>
    <ul class="menu">${content.prayers.map((p) => `<li><a href="#/oracao/${encodeURIComponent(p.id)}"><span class="m-ic">${icon('church')}</span><span><b>${esc(p.title)}</b><small>${esc(p.pt || '')}</small></span><span class="chev">›</span></a></li>`).join('')}</ul>
    <h2 class="level-title">Vídeos</h2>
    <ul class="menu">${content.videos.map((v) => `<li><a href="#/video/${encodeURIComponent(v.id)}"><span class="m-ic">${icon(state.videosDone[v.id] ? 'circle-check' : (state.videoIds[v.id] || v.youtubeId) ? 'play' : 'search')}</span><span><b>${esc(v.title)}</b><small>${esc([v.speaker, v.duration, v.level].filter(Boolean).join(' · ') || v.topic || '')}</small></span><span class="chev">›</span></a></li>`).join('')}</ul>`;
  bindFallbacks(view());
}

// ---------- Tela: Baralho ----------
function viewDeck() {
  const t = todayStr();
  const cards = allCards();
  const due = countDue(cards, state.cards, t);
  const mine = state.userCards.slice().reverse();
  view().innerHTML = `${header('Meu baralho', '#/mais')}
    <div class="card"><div class="stats"><div><b>${cards.length}</b><span>cartões</span></div><div><b>${due}</b><span>devidos hoje</span></div><div><b>${state.userCards.length}</b><span>criados por você</span></div></div>
      ${due ? '<a class="btn primary wide" href="#/extra/anki">Revisar agora</a>' : ''}</div>
    <form class="card add-card" autocomplete="off"><h2>Adicionar cartão</h2>
      <label>Frente (português)<input name="pt" type="text" required></label>
      <label>Verso (inglês)<input name="en" type="text" ${INPUT_ATTRS} required></label>
      <button class="btn primary wide" type="submit">Adicionar</button></form>
    <h2 class="level-title">Cartões criados (${mine.length})</h2>
    <ul class="deck">${mine.map((c) => `<li><div><b>${esc(c.back)}</b><small>${esc(c.front)} · ${c.source === 'erro' ? 'veio de um erro' : 'manual'}</small></div><button class="btn ghost small del" data-id="${esc(c.id)}" aria-label="Apagar">${icon('trash-2')}</button></li>`).join('') || '<li class="small">Os cartões dos seus erros aparecem aqui.</li>'}</ul>`;
  $('.add-card').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    state.userCards.push({ id: 'm' + Date.now().toString(36), front: f.get('pt').trim(), back: f.get('en').trim(), tags: [], source: 'manual', createdAt: t });
    save(); toast('Cartão adicionado'); viewDeck();
  });
  $$('.del').forEach((b) => b.addEventListener('click', () => {
    if (!confirm('Apagar este cartão?')) return;
    state.userCards = state.userCards.filter((c) => c.id !== b.dataset.id);
    delete state.cards[b.dataset.id];
    save(); viewDeck();
  }));
}

// ---------- Tela: tempo manual ----------
function viewTime() {
  const t = todayStr();
  view().innerHTML = `${header('Lançar tempo manual', '#/progresso')}
    <form class="card" autocomplete="off">
      <label>Habilidade<select name="skill">${SKILLS.map((k) => `<option value="${k}" ${k === 'speaking' ? 'selected' : ''}>${SKILL_LABEL[k]}</option>`).join('')}</select></label>
      <label>Minutos<input name="min" type="number" inputmode="numeric" min="1" max="600" value="30" required></label>
      <label>Data<input name="date" type="date" value="${t}" max="${t}" required></label>
      <label>Anotação (opcional)<input name="note" type="text" placeholder="Ex.: aula com o professor"></label>
      <button class="btn primary wide" type="submit">Lançar</button></form>
    <h2 class="level-title">Lançamentos recentes</h2>
    <ul class="deck">${state.manualLog.slice(-15).reverse().map((m) => `<li><div><b>${m.minutes} min · ${SKILL_LABEL[m.skill]}</b><small>${fmtDateBR(m.date)}${m.note ? ' · ' + esc(m.note) : ''}</small></div></li>`).join('') || '<li class="small">Nenhum ainda.</li>'}</ul>`;
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const minutes = Math.max(1, Math.min(600, Number(f.get('min')) || 0));
    const entry = { date: f.get('date') || t, skill: f.get('skill'), minutes, note: f.get('note').trim() };
    addTime(state, entry.skill, minutes * 60, entry.date);
    state.manualLog.push(entry);
    checkMedals(); save(); toast(`${minutes} min lançados`); viewTime();
  });
}

// ---------- Tela: autoavaliação can-do ----------
function viewCando() {
  const t = todayStr();
  const mk = monthKey(t);
  const lv = currentLevel(content, state);
  const levels = [lv, LEVELS[LEVELS.indexOf(lv) + 1]].filter(Boolean);
  const answers = state.cando[mk] || {};
  const prevKey = Object.keys(state.cando).filter((k) => k < mk).sort().pop();
  const items = content.cando.filter((c) => levels.includes(c.level));
  const score = (m) => Object.values(state.cando[m] || {}).reduce((a, b) => a + b, 0);
  view().innerHTML = `${header('Autoavaliação do mês', '#/mais')}
    <div class="card soft">Para cada frase: 0 = ainda não, 1 = mais ou menos, 2 = consigo. Sem certo ou errado, é só um retrato do mês.${prevKey ? ` No mês passado você somou ${score(prevKey)} pontos.` : ''}</div>
    ${levels.map((L) => `<h2 class="level-title">${L}</h2>${items.filter((c) => c.level === L).map((c) => `
      <div class="card cando"><p>${esc(c.text)}</p><div class="row seg">${[0, 1, 2].map((v) => `<button class="btn seg-btn ${answers[c.id] === v ? 'on' : ''}" data-id="${esc(c.id)}" data-v="${v}">${['0 · ainda não', '1 · mais ou menos', '2 · consigo'][v]}</button>`).join('')}</div></div>`).join('')}`).join('')}
    <p class="small center">Total deste mês: <b class="total">${score(mk)}</b> pontos</p>`;
  $$('.seg-btn').forEach((b) => b.addEventListener('click', () => {
    const m = state.cando[mk] || (state.cando[mk] = {});
    m[b.dataset.id] = Number(b.dataset.v);
    save();
    $$(`.seg-btn[data-id="${CSS.escape(b.dataset.id)}"]`).forEach((x) => x.classList.toggle('on', x === b));
    $('.total').textContent = score(mk);
  }));
}

// ---------- Tela: lembretes (Calendário) ----------
function viewReminders() {
  const r = state.reminders || { days: [0, 1, 2, 3, 4], time: '07:00', duration: 60, alarm: 0, backup: true };
  const names = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  view().innerHTML = `${header('Lembretes de estudo', '#/mais')}
    <div class="card soft">O iPhone não deixa um app grátis e sem servidor mandar notificações sozinho. Por isso o app cria um evento repetido no seu <b>Calendário</b>, com alarme. Ele avisa no horário certo mesmo com o app fechado.</div>
    <form class="card" autocomplete="off">
      <div class="lbl">Dias</div>
      <div class="row wrap days">${names.map((n, i) => `<label class="day-chip"><input type="checkbox" name="d" value="${i}" ${r.days.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <label>Horário<input name="time" type="time" value="${r.time}" required></label>
      <label>Duração do estudo (min)<input name="duration" type="number" inputmode="numeric" min="10" max="120" value="${r.duration}"></label>
      <label>Avisar<select name="alarm">${[[0, 'na hora'], [10, '10 min antes'], [15, '15 min antes'], [30, '30 min antes']].map(([v, l]) => `<option value="${v}" ${Number(r.alarm) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" name="backup" ${r.backup ? 'checked' : ''}> Lembrete de backup aos domingos, 20h</label>
      <button class="btn primary wide" type="submit">${icon('calendar-heart')} Adicionar ao Calendário</button>
      <button class="btn ghost wide dl" type="button">Baixar o arquivo .ics</button>
    </form>
    <div class="card soft small">Se você mudar o horário depois, apague o evento antigo no Calendário (toque no evento → Apagar evento → Apagar todos os eventos futuros) e crie de novo aqui. Se o botão não abrir o Calendário pelo ícone da Tela de Início, abra o app no Safari normal e tente de lá.</div>
    ${state.reminders ? `<p class="small center">Último arquivo criado em ${fmtDateBR(state.reminders.createdAt)}.</p>` : ''}`;
  const form = $('form');
  const build = () => {
    const f = new FormData(form);
    const days = f.getAll('d').map(Number);
    if (!days.length) { toast('Escolha pelo menos um dia.'); return null; }
    const cfg = { days, time: f.get('time'), duration: Number(f.get('duration')) || 60, alarm: Number(f.get('alarm')) || 0, backup: !!f.get('backup'), createdAt: todayStr() };
    const ics = makeIcs({ days, time: cfg.time, durationMin: cfg.duration, startDate: todayStr(), alarmMinBefore: cfg.alarm, appUrl: location.href.split('#')[0], backupReminder: cfg.backup });
    state.reminders = cfg; save();
    return ics;
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ics = build(); if (!ics) return;
    const a = document.createElement('a');
    a.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    toast('No iPhone, toque em "Adicionar Tudo" no Calendário.');
  });
  $('.dl').addEventListener('click', () => {
    const ics = build(); if (!ics) return;
    downloadFile('lembretes-ingles.ics', ics, 'text/calendar');
  });
}

function downloadFile(name, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// ---------- Tela: backup ----------
function viewBackup() {
  const last = state.lastBackupAt;
  view().innerHTML = `${header('Backup', '#/mais')}
    <div class="card soft">O iPhone pode apagar os dados de apps da Tela de Início que ficam muito tempo sem uso. Exporte um backup toda semana e guarde no app Arquivos (iCloud Drive).</div>
    <section class="card"><h2>Exportar</h2><p>${last ? `Último backup: ${fmtDateBR(last)}.` : 'Você ainda não fez nenhum backup.'}</p>
      <button class="btn primary wide exp">${icon('download')} Exportar backup</button></section>
    <section class="card"><h2>Importar</h2><p>Escolha um arquivo de backup (.json). Ele <b>substitui</b> os dados atuais deste aparelho.</p>
      <label class="btn ghost wide file">${icon('upload')} Escolher arquivo<input type="file" accept=".json,application/json" hidden></label></section>`;
  $('.exp').addEventListener('click', async () => {
    const now = new Date();
    const text = backupToText(state, now);
    const name = backupFileName(now);
    state.lastBackupAt = now.toISOString();
    checkMedals(); save();
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Backup do app de inglês' });
        toast('Backup pronto. Escolha "Salvar em Arquivos".');
        return viewBackup();
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    downloadFile(name, text, 'application/json');
    toast('Backup baixado');
    viewBackup();
  });
  $('.file input').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const restored = parseBackup(await f.text());
      if (!confirm('Substituir os dados deste aparelho pelos do backup?')) return;
      state = restored; save(); rebuildContent();
      toast('Backup importado');
      go('#/hoje');
    } catch (err) { toast(err.message); }
    e.target.value = '';
  });
}

// ---------- Tela: importar conteúdo ----------
const EXAMPLE_PACK = {
  format: CONTENT_FORMAT, version: 1,
  cards: [{ id: 'prof-001', front: 'Eu fui à confissão no sábado.', back: 'I went to confession on Saturday.', tags: ['past-irregular', 'church-vocab'] }],
};

function viewImport() {
  const counts = KINDS.map((k) => [k, (state.imported[k] || []).length]).filter(([, n]) => n);
  view().innerHTML = `${header('Importar conteúdo', '#/mais')}
    <div class="card soft">Cole aqui um pacote JSON (por exemplo, um que o seu professor gerou). Itens com o mesmo "id" substituem os antigos. O formato está explicado no README.</div>
    <div class="card"><textarea class="pack" rows="10" ${INPUT_ATTRS} placeholder='{"format": "app-ingles-content", "cards": [ ... ]}'></textarea>
      <label class="btn ghost wide file">${icon('upload')} Ou escolher arquivo .json<input type="file" accept=".json,application/json" hidden></label>
      <button class="btn primary wide imp">Conferir e importar</button>
      <button class="btn ghost wide ex">Ver um exemplo</button>
      <div class="result"></div></div>
    <section class="card"><h2>Já importado</h2>${counts.length ? `<p>${counts.map(([k, n]) => `${n} ${k}`).join(' · ')}</p><button class="btn danger wide clear">Remover conteúdo importado</button>` : '<p class="small">Nada ainda.</p>'}</section>`;
  const ta = $('.pack');
  $('.ex').addEventListener('click', () => { ta.value = JSON.stringify(EXAMPLE_PACK, null, 2); });
  $('.file input').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) ta.value = await f.text(); });
  $('.imp').addEventListener('click', () => {
    const out = $('.result');
    let obj;
    try { obj = JSON.parse(ta.value); } catch (e) { out.innerHTML = `<div class="fb bad">O texto não é um JSON válido: ${esc(e.message)}</div>`; return; }
    const v = validatePack(obj);
    if (!v.ok) { out.innerHTML = `<div class="fb bad"><div class="fb-title">Encontrei ${v.errors.length} problema(s):</div><ul class="fixes">${v.errors.slice(0, 20).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return; }
    for (const k of KINDS) {
      if (!obj[k]) continue;
      const cur = state.imported[k] || [];
      const ids = new Set(obj[k].map((x) => x.id));
      state.imported[k] = [...cur.filter((x) => !ids.has(x.id)), ...obj[k]];
    }
    save(); rebuildContent();
    out.innerHTML = `<div class="fb ok pop"><div class="fb-title">${icon('circle-check')} Importado!</div><p>${Object.entries(v.counts).map(([k, n]) => `${n} ${k}`).join(' · ')}</p><p class="small">As novidades entram nas próximas sessões.</p></div>`;
    ta.value = '';
  });
  const clear = $('.clear');
  if (clear) clear.addEventListener('click', () => {
    if (!confirm('Remover todo o conteúdo importado? Seu progresso continua.')) return;
    state.imported = defaultState().imported; save(); rebuildContent(); viewImport();
  });
}

// ---------- Tela: ajustes ----------
function viewSettings() {
  const s = state.settings;
  const vs = voices();
  view().innerHTML = `${header('Ajustes', '#/mais')}
    <form class="card settings" autocomplete="off">
      <label>Meta semanal: <b class="goal-v">${(s.weeklyGoalMin / 60).toFixed(1).replace('.0', '')} h</b><input name="goal" type="range" min="1" max="6" step="0.5" value="${s.weeklyGoalMin / 60}"></label>
      <label>Cartões novos por dia: <b class="new-v">${s.newCardsPerDay}</b><input name="newc" type="range" min="3" max="25" step="1" value="${s.newCardsPerDay}"></label>
      <label>Velocidade da voz: <b class="rate-v">${s.voiceRate}</b><input name="rate" type="range" min="0.5" max="1.2" step="0.05" value="${s.voiceRate}"></label>
      <label>Tema<select name="theme"><option value="light" ${s.theme !== 'auto' ? 'selected' : ''}>Claro (branco)</option><option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>Automático (escuro à noite, se o iPhone estiver no modo escuro)</option></select></label>
      <label>Voz em inglês<select name="voice"><option value="">Automática (en-US)</option>${vs.map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === s.voiceURI ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
      <button type="button" class="btn ghost wide test">${icon('volume-2')} Testar a voz</button>
      ${canSpeak() ? '' : '<p class="small">Este navegador não tem voz sintetizada.</p>'}
      <p class="small">Dica: no iPhone, vozes melhores ficam em Ajustes → Acessibilidade → Conteúdo Falado → Vozes → Inglês (baixe uma voz "Aprimorada").</p>
    </form>
    <section class="card"><h2>Zerar o app</h2><p class="small">Apaga tudo deste aparelho: progresso, cartões e tempo. Faça um backup antes.</p><button class="btn danger wide reset">Apagar todos os dados</button></section>`;
  const form = $('form');
  form.addEventListener('input', () => {
    const f = new FormData(form);
    s.weeklyGoalMin = Math.round(Number(f.get('goal')) * 60);
    s.newCardsPerDay = Number(f.get('newc'));
    s.voiceRate = Number(f.get('rate'));
    s.voiceURI = f.get('voice') || null;
    s.theme = f.get('theme') === 'auto' ? 'auto' : 'light';
    applyTheme();
    $('.goal-v').textContent = `${(s.weeklyGoalMin / 60).toFixed(1).replace('.0', '')} h`;
    $('.new-v').textContent = s.newCardsPerDay;
    $('.rate-v').textContent = s.voiceRate;
    save();
  });
  $('.test').addEventListener('click', () => ctx.speak('Hello! I rehearsed on guitar for tomorrow at church.'));
  $('.reset').addEventListener('click', () => {
    if (!confirm('Tem certeza? Isso apaga todos os dados deste aparelho.')) return;
    if (!confirm('Última confirmação: apagar tudo mesmo?')) return;
    state = defaultState(); save(); rebuildContent(); applyTheme(); go('#/hoje');
  });
}

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme === 'auto' ? 'auto' : 'light';
}

// ---------- Navegação ----------
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function render() {
  cleanup.forEach((f) => f()); cleanup = [];
  stopSpeaking();
  const h = decodeURIComponent(location.hash || '#/hoje');
  const parts = h.replace(/^#\//, '').split('/');
  const tab = { hoje: 'hoje', bloco: 'hoje', extra: 'hoje', unidades: 'unidades', unidade: 'unidades', progresso: 'progresso', tempo: 'progresso' }[parts[0]] || 'mais';
  $$('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  document.body.dataset.route = parts[0];
  window.scrollTo(0, 0);
  switch (parts[0]) {
    case '': case 'hoje': return viewHome();
    case 'bloco': return viewBlock(Number(parts[1]) || 0);
    case 'extra': return practice('Revisão extra de cartões', 'anki', '#/hoje', (el, done, tm) => RUNNERS.anki(ctx, {}, el, done, tm));
    case 'unidades': return viewUnits();
    case 'unidade': return viewUnit(parts.slice(1).join('/'));
    case 'progresso': return viewProgress();
    case 'mais': return viewMore();
    case 'ler': {
      if (!parts[1]) return viewLer();
      const r = content.readings.find((x) => x.id === parts[1]);
      return r ? practice(r.title, 'leitura', '#/ler', (el, done) => runReading(ctx, r, el, done)) : go('#/ler');
    }
    case 'oracao': {
      const p = content.prayers.find((x) => x.id === parts[1]);
      return p ? practice(p.title, 'leitura', '#/ler', (el, done) => runPrayer(ctx, p, el, done)) : go('#/ler');
    }
    case 'video': {
      const v = content.videos.find((x) => x.id === parts[1]);
      return v ? practice(v.title, 'listening', '#/ler', (el, done, tm) => runVideo(ctx, v, el, done, tm)) : go('#/ler');
    }
    case 'baralho': return viewDeck();
    case 'tempo': return viewTime();
    case 'cando': return viewCando();
    case 'lembretes': return viewReminders();
    case 'backup': return viewBackup();
    case 'importar': return viewImport();
    case 'ajustes': return viewSettings();
    default: return viewHome();
  }
}

async function boot() {
  try {
    builtInPacks = await loadBuiltIn();
  } catch (e) {
    view().innerHTML = '<div class="card">Não consegui carregar o conteúdo. Abra o app uma vez com internet para ele ficar disponível offline.</div>';
    return;
  }
  // Se o localStorage tiver sido apagado, recupera o histórico pela cópia do IndexedDB (e vice-versa).
  const mirror = await loadMirror();
  const best = pickNewer(state, mirror);
  if (best !== state) state = best;
  save();
  requestPersist();
  window.addEventListener('pagehide', () => mirrorFlush());
  rebuildContent();
  applyTheme();
  document.querySelectorAll('[data-ic]').forEach((el) => { el.innerHTML = icon(el.dataset.ic); });
  // Se o dia virou com o app aberto, a tela "Hoje" mostra a sessão nova.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (location.hash === '' || location.hash === '#/hoje')) render(); });
  window.addEventListener('hashchange', render);
  document.addEventListener('focusin', (e) => { if (e.target.matches('input[type=text], textarea')) document.body.classList.add('typing'); });
  document.addEventListener('focusout', () => document.body.classList.remove('typing'));
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (canSpeak()) speechSynthesis.onvoiceschanged = () => {};
}

boot();
