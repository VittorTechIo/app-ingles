// Pequenas ajudas de interface.
import { icon } from './icons.js';
export { icon };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Atributos para o iPhone NÃO corrigir sua grafia sozinho (senão o treino de escrita perde o sentido).
export const INPUT_ATTRS = 'autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="done"';

let toastTimer = null;
export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

export function floatXp(n, anchor) {
  const el = document.createElement('div');
  el.className = 'xp-float';
  el.textContent = `+${n} XP`;
  const r = anchor ? anchor.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  el.style.left = `${r.left + r.width / 2}px`;
  el.style.top = `${r.top}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

export function celebrate() {
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  const colors = ['#E8CB93', '#A9BEE3', '#EBBCC4', '#B9D3BC', '#C9BBE6', '#F7E7C4'];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('i');
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    wrap.appendChild(p);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 2200);
}

function words(list, cls) {
  return list.map((w) => `<span class="w ${w.ok ? '' : cls}">${esc(w.text)}</span>`).join(' ');
}

// Mostra o resultado da correção: palavra errada em vermelho e a forma certa.
export function feedbackHtml(res, extra = '') {
  if (res.correct) {
    return `<div class="fb ok pop"><div class="fb-title">${icon('circle-check')} Certo!</div><div class="words">${esc(res.best)}</div>${extra}</div>`;
  }
  const fixes = res.fixes.filter((f) => f.wrote || f.right).map((f) => {
    if (f.wrote && f.right) return `<li><span class="w wrong">${esc(f.wrote)}</span> → <span class="w right">${esc(f.right)}</span></li>`;
    if (f.right) return `<li>faltou: <span class="w right">${esc(f.right)}</span></li>`;
    return `<li>sobrou: <span class="w wrong">${esc(f.wrote)}</span></li>`;
  }).join('');
  return `<div class="fb bad pop">
    <div class="fb-title">${icon('lightbulb')} Quase! Veja a diferença:</div>
    <div class="lbl">Você escreveu</div>
    <div class="words">${res.user.length ? words(res.user, 'wrong') : '<em>(vazio)</em>'}</div>
    <div class="lbl">Forma certa</div>
    <div class="words">${words(res.expected, 'right')}</div>
    ${fixes ? `<ul class="fixes">${fixes}</ul>` : ''}
    ${extra}
  </div>`;
}

export function speakBtn(text, label = 'Ouvir') {
  return `<button type="button" class="btn ghost small speak${label ? '' : ' icon-only'}" data-speak="${esc(text)}" aria-label="Ouvir">${icon('volume-2')}${label ? `<span>${label}</span>` : ''}</button>`;
}

export function progressBar(value, max, cls = '') {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return `<div class="bar ${cls}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>`;
}

export function fmtClock(sec) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtDateBR(s) {
  const [y, m, d] = s.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
