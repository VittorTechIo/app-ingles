// Ilustrações originais em SVG, no estilo de vitral, com cores suaves.
// Ficam dentro do app (funcionam offline) e não têm direitos autorais de terceiros.
import { iconPaths } from './icons.js';

let uid = 0;
const nid = (p) => `${p}${++uid}`;

// Cada santo: cor clara, cor do vitral, cor do traço e os símbolos (ícones).
const SAINTS = {
  s01: { name: 'São Francisco', a: '#EEF5EC', b: '#B9D3BC', ink: '#4E7457', symbols: ['bird', 'leaf'] },
  s02: { name: 'Santa Teresinha', a: '#FBEFF1', b: '#EBBCC4', ink: '#9A5361', symbols: ['flower', 'cross'] },
  s03: { name: 'Santo Antônio', a: '#EEF4FB', b: '#B7CDE8', ink: '#4D6A92', symbols: ['flower-2', 'book-open'] },
  s04: { name: 'São José', a: '#FAF3E8', b: '#E2CAA4', ink: '#8A6A3D', symbols: ['hammer', 'flower-2'] },
  s05: { name: 'Santo Agostinho', a: '#F3EFFA', b: '#C9BBE6', ink: '#66539A', symbols: ['flame', 'book'] },
  s06: { name: 'Santa Cecília', a: '#FDF2EC', b: '#F0C6AE', ink: '#A2614A', symbols: ['music', 'flower'] },
  s07: { name: 'Santa Teresa de Calcutá', a: '#F1F6FC', b: '#A9C2E5', ink: '#3F619A', symbols: ['hand-heart', 'heart'] },
  s08: { name: 'São Carlo Acutis', a: '#EDF8F6', b: '#A9DCD3', ink: '#3C8277', symbols: ['laptop', 'sparkles'] },
  s09: { name: 'São Bento', a: '#F4F1EA', b: '#CFC2A3', ink: '#6E5B36', symbols: ['book', 'cross'] },
  s10: { name: 'Santa Rita de Cássia', a: '#FBEFF3', b: '#E9B9C9', ink: '#97506A', symbols: ['flower', 'heart'] },
  s11: { name: 'São Padre Pio', a: '#F5EFEA', b: '#D8C0AE', ink: '#7D5A44', symbols: ['hand-heart', 'cross'] },
  s12: { name: 'São João Paulo II', a: '#F2F5FB', b: '#B9C8E6', ink: '#4A5F92', symbols: ['church', 'heart'] },
  s13: { name: 'Santa Joana d’Arc', a: '#EEF3FA', b: '#AFC3E3', ink: '#3E5D8F', symbols: ['flame', 'star'] },
  s14: { name: 'Santa Dulce dos Pobres', a: '#EEF5FB', b: '#A8C9E8', ink: '#3B6791', symbols: ['hand-heart', 'heart'] },
  s17: { name: 'Santa Josefina Bakhita', a: '#F6F1EA', b: '#DCC6A6', ink: '#7A5E3A', symbols: ['heart', 'sparkles'] },
  s20: { name: 'São Pedro', a: '#EEF4F6', b: '#ADCBD4', ink: '#3F6E7B', symbols: ['church', 'cross'] },
};
const DEFAULT = { a: '#F6F3EE', b: '#D9CBB4', ink: '#7A6648', symbols: ['cross', 'sparkles'] };

function glyph(name, x, y, size, color, width = 1.5) {
  const k = size / 24;
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${color}" stroke-width="${width / k * 1.6}" stroke-linecap="round" stroke-linejoin="round">${iconPaths(name)}</g>`;
}

// Janela em arco de vitral com o símbolo do santo. small = miniatura para listas.
export function saintArt(id, small = false) {
  const c = SAINTS[id] || DEFAULT;
  const g = nid('sg'), r = nid('sr');
  const [main, second] = c.symbols;
  const panes = small ? '' : `
      <path d="M44 150 L44 196 M80 140 L80 196 M116 150 L116 196" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
      <path d="M12 150 H148" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
      ${[28, 62, 98, 132].map((x) => `<path d="M${x} 166 l6 8 l-6 8 l-6 -8 z" fill="#fff" fill-opacity=".45"/>`).join('')}
      ${glyph(second, 64, 154, 32, c.ink, 1.3)}`;
  return `<svg class="saint-art" viewBox="0 0 160 200" role="img" aria-label="${c.name || 'Vitral'}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></linearGradient>
      <radialGradient id="${r}" cx=".5" cy=".38" r=".45"><stop offset="0" stop-color="#FFF8E7" stop-opacity=".95"/><stop offset="1" stop-color="#FFF8E7" stop-opacity="0"/></radialGradient>
    </defs>
    <path d="M12 196 V84 C12 40 44 12 80 6 C116 12 148 40 148 84 V196 Z" fill="url(#${g})" stroke="#D8BE8F" stroke-width="3"/>
    <path d="M24 196 V88 C24 52 50 26 80 20 C110 26 136 52 136 88 V196" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>
    <circle cx="80" cy="82" r="56" fill="url(#${r})"/>
    <circle cx="80" cy="82" r="38" fill="none" stroke="#E3C88E" stroke-width="2.5" stroke-dasharray="2 5"/>
    ${glyph(main, 52, 54, 56, c.ink, small ? 2.2 : 1.6)}
    ${panes}
  </svg>`;
}

// Cena da tela inicial: igreja branca ao amanhecer, colinas suaves e luz dourada.
export function heroArt() {
  const sky = nid('hs'), sun = nid('hn'), hill = nid('hh');
  return `<svg class="hero-svg" viewBox="0 0 400 210" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Igreja ao amanhecer" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${sky}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAF1FA"/><stop offset=".65" stop-color="#FBF1E6"/><stop offset="1" stop-color="#FDF6EE"/></linearGradient>
      <radialGradient id="${sun}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE7B8"/><stop offset=".45" stop-color="#FFE7B8" stop-opacity=".55"/><stop offset="1" stop-color="#FFE7B8" stop-opacity="0"/></radialGradient>
      <linearGradient id="${hill}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE9DA"/><stop offset="1" stop-color="#EEF4EC"/></linearGradient>
    </defs>
    <rect width="400" height="210" fill="url(#${sky})"/>
    <circle cx="292" cy="112" r="86" fill="url(#${sun})"/>
    <circle cx="292" cy="112" r="20" fill="#FFF3D9"/>
    <g stroke="#F3D9A6" stroke-width="1.4" stroke-linecap="round" opacity=".7">
      ${[...Array(9)].map((_, i) => { const a = Math.PI * (1.02 + i * 0.12); return `<line x1="${292 + Math.cos(a) * 30}" y1="${112 + Math.sin(a) * 30}" x2="${292 + Math.cos(a) * 52}" y2="${112 + Math.sin(a) * 52}"/>`; }).join('')}
    </g>
    <path d="M0 150 C70 128 130 140 200 150 C270 160 330 136 400 142 V210 H0 Z" fill="#E6EFE4"/>
    <g transform="translate(118 72)">
      <rect x="44" y="-18" width="26" height="104" rx="2" fill="#FFFFFF" stroke="#D9C7A6" stroke-width="1.5"/>
      <path d="M40 -16 L57 -42 L74 -16 Z" fill="#FFFFFF" stroke="#D9C7A6" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M57 -62 V-44 M50 -55 H64" stroke="#C9A76B" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M52 8 a5 5 0 0 1 10 0 v10 h-10 z" fill="#CFE0F3"/>
      <rect x="70" y="26" width="86" height="60" rx="2" fill="#FFFFFF" stroke="#D9C7A6" stroke-width="1.5"/>
      <path d="M66 28 L113 4 L160 28 Z" fill="#FFFFFF" stroke="#D9C7A6" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="113" cy="44" r="9" fill="#F7E3EA" stroke="#E2B9C6" stroke-width="1.2"/>
      <path d="M113 35 V53 M104 44 H122" stroke="#E2B9C6" stroke-width="1"/>
      <path d="M104 86 V70 a9 9 0 0 1 18 0 V86 Z" fill="#E9DCC6"/>
      ${[84, 138].map((x) => `<path d="M${x} 74 V62 a5 5 0 0 1 10 0 V74 Z" fill="#CFE0F3"/>`).join('')}
    </g>
    <path d="M0 168 C80 150 150 164 220 170 C290 176 340 160 400 164 V210 H0 Z" fill="url(#${hill})"/>
    <g fill="none" stroke="#A9B8C9" stroke-width="1.6" stroke-linecap="round">
      <path d="M70 58 q6 -6 12 0 q6 -6 12 0"/><path d="M98 44 q4 -4 8 0 q4 -4 8 0"/>
    </g>
  </svg>`;
}

// Vela acesa para o fechamento da sessão.
export function candleArt() {
  const f = nid('cf'), gl = nid('cg');
  return `<svg class="candle-art" viewBox="0 0 120 140" role="img" aria-label="Vela acesa" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="${gl}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE9B8" stop-opacity=".9"/><stop offset="1" stop-color="#FFE9B8" stop-opacity="0"/></radialGradient>
      <linearGradient id="${f}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#F2A65A"/><stop offset=".6" stop-color="#FFD27A"/><stop offset="1" stop-color="#FFF3CF"/></linearGradient>
    </defs>
    <circle cx="60" cy="40" r="40" fill="url(#${gl})"/>
    <path d="M60 18 C70 32 68 44 60 50 C52 44 50 32 60 18 Z" fill="url(#${f})"/>
    <path d="M60 50 V56" stroke="#6B5B45" stroke-width="2" stroke-linecap="round"/>
    <rect x="44" y="56" width="32" height="62" rx="6" fill="#FFFDF8" stroke="#E5D6BC" stroke-width="2"/>
    <path d="M50 64 C50 70 54 70 54 76" stroke="#F1E6D2" stroke-width="3" stroke-linecap="round" fill="none"/>
    <rect x="30" y="116" width="60" height="10" rx="5" fill="#E9DCC6"/>
  </svg>`;
}

// ---------- Pinturas (quando houver) ----------
// "image" pode ser um arquivo seu dentro do app (ex.: "images/sao-jose.jpg") ou um link https.
// Se a imagem não carregar (por exemplo, sem internet na primeira vez), aparece o vitral no lugar.
export const HERO_PAINTING = {
  src: 'images/pantocrator.jpg',
  credit: 'Cristo Pantocrator, ícone do Sinai (século VI). Domínio público.',
};

const okImage = (u) => typeof u === 'string' && (/^https:\/\/[\w.-]+\/\S+$/i.test(u) || /^[\w][\w./-]*\.(jpe?g|png|webp)$/i.test(u));
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function saintPicture(r, small = false) {
  if (!okImage(r.image)) return saintArt(r.id, small);
  return `<img class="saint-img${small ? ' thumb' : ''}" src="${attr(r.image)}" alt="${attr(r.title)}" loading="lazy" decoding="async" data-fallback="${attr(r.id)}">`;
}

// Fundo suave e desfocado com a própria pintura, para a obra aparecer inteira, sem cortes.
function backdrop(src) {
  return `<span class="art-bg" aria-hidden="true" style="background-image:url('${attr(src).replace(/'/g, '%27')}')"></span>`;
}

export function heroPicture() {
  return `${backdrop(HERO_PAINTING.src)}<img class="hero-img" src="${attr(HERO_PAINTING.src)}" alt="Cristo Pantocrator, ícone do Sinai" decoding="async" data-fallback="hero">`;
}

// Troca pelo vitral qualquer pintura que não carregar.
export function bindFallbacks(root) {
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    const swap = () => {
      const id = img.dataset.fallback;
      if (id === 'none') { (img.closest('figure') || img).remove(); return; }
      const credit = img.closest('figure, .reading-art, .hero')?.querySelector('.credit');
      if (credit) credit.remove();
      img.parentElement?.querySelector('.art-bg')?.remove();
      img.outerHTML = id === 'hero' ? heroArt() : saintArt(id, img.classList.contains('thumb'));
    };
    img.addEventListener('error', swap, { once: true });
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) swap();
  });
}

// ---------- Acervo de arte sacra (domínio público, via Wikimedia Commons) ----------
// Imagens guardadas dentro do app, na pasta images/ (funcionam offline e na prévia).
export const PAINTINGS = {
  pantocrator: ['images/pantocrator.jpg', 'Cristo Pantocrator, ícone do Mosteiro de Santa Catarina, Sinai (século VI)', 'center 18%'],
  vladimir: ['images/vladimir.jpg', 'Virgem de Vladimir, ícone bizantino (século XII)', 'center 38%'],
  zvenigorod: ['images/zvenigorod.jpg', 'Andrei Rublev, O Salvador (ícone, c. 1410)', 'center 25%'],
  trinity: ['images/trinity.jpg', 'Andrei Rublev, A Santíssima Trindade (ícone, c. 1410)', 'center 40%'],
  ustyug: ['images/ustyug.jpg', 'A Anunciação de Ustyug, ícone (século XII)', 'center 25%'],
  angelus: ['images/angelus.jpg', 'Jean-François Millet, O Ângelus (1857–1859)', 'center 45%'],
  augustine: ['images/augustine.jpg', 'Philippe de Champaigne, Santo Agostinho (1645–1650)', 'center 30%'],
  joseph: ['images/joseph.jpg', 'Guido Reni, São José e o Menino Jesus (c. 1635)', 'center 35%'],
  anthony: ['images/anthony.jpg', 'Bartolomé Esteban Murillo, Santo Antônio de Pádua e o Menino', 'center 60%'],
  francis: ['images/francis.jpg', 'Francisco de Zurbarán, Meditação de São Francisco (século XVII)', 'center 30%'],
};

export function paintingUrl(key) {
  const p = PAINTINGS[key];
  return p ? p[0] : '';
}

// Faixa com arte sacra no alto de uma tela. Se a imagem não carregar, a faixa some sem deixar buraco.
export function banner(key, cls = '') {
  const p = PAINTINGS[key];
  if (!p) return '';
  return `<figure class="banner ${cls}"><div class="art-frame">${backdrop(p[0])}<img src="${attr(p[0])}" alt="${attr(p[1])}" decoding="async" data-fallback="none"></div><figcaption>${attr(p[1])}</figcaption></figure>`;
}

// Figura com uma imagem dada pelo conteúdo (campo "image" + "credit").
export function figure(src, credit, cls = '') {
  if (!okImage(src)) return '';
  return `<figure class="banner ${cls}"><div class="art-frame">${backdrop(src)}<img src="${attr(src)}" alt="${attr(credit || '')}" loading="lazy" decoding="async" data-fallback="none"></div>${credit ? `<figcaption>${attr(credit)}</figcaption>` : ''}</figure>`;
}
