// Correção da resposta digitada.
// Regras: ignora maiúsculas, espaços extras, vírgulas e a pontuação final.
// Aspas/apóstrofos "curvos" do iPhone contam como apóstrofo normal.
// Contrações comuns valem igual à forma longa (I'm = I am, didn't = did not).

const CONTRACTIONS = [
  [/\bwon't\b/g, 'will not'],
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bshan't\b/g, 'shall not'],
  [/\b(\w+)n't\b/g, '$1 not'],
  [/\bi'm\b/g, 'i am'],
  [/\b(\w+)'re\b/g, '$1 are'],
  [/\b(\w+)'ve\b/g, '$1 have'],
  [/\b(\w+)'ll\b/g, '$1 will'],
  [/\b(he|she|it|that|there|what|who|where)'s\b/g, '$1 is'],
  [/\blet's\b/g, 'let us'],
];

export function normalize(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/[\u2018\u2019\u201B\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?…;:,]+$/u, '')
    .trim();
}

function tokenKey(tok) {
  return normalize(tok).replace(/^["'(]+|[,"')]+$/g, '').replace(/,/g, '');
}

function expand(s) {
  let t = ' ' + normalize(s).replace(/,/g, ' ') + ' ';
  for (const [re, rep] of CONTRACTIONS) t = t.replace(re, rep);
  return t.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isCorrect(input, expected) {
  return expand(input) === expand(expected) && expand(input) !== '';
}

function tokens(s) {
  return String(s ?? '').trim().split(/\s+/).filter(Boolean);
}

// Diferença palavra por palavra (LCS).
export function diffWords(input, expected) {
  const a = tokens(input);
  const b = tokens(expected).map((t, i, arr) => (i === arr.length - 1 ? t.replace(/[.!?…]+$/u, '') : t)).filter(Boolean);
  const ka = a.map(tokenKey);
  const kb = b.map(tokenKey);
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      L[i][j] = ka[i] === kb[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);

  const user = [], exp = [], fixes = [];
  let i = 0, j = 0;
  let pendW = [], pendR = [];
  const flush = () => {
    if (pendW.length || pendR.length) fixes.push({ wrote: pendW.join(' '), right: pendR.join(' ') });
    pendW = []; pendR = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && ka[i] === kb[j]) {
      flush();
      user.push({ text: a[i], ok: true });
      exp.push({ text: b[j], ok: true });
      i++; j++;
    } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) {
      exp.push({ text: b[j], ok: false });
      pendR.push(b[j]);
      j++;
    } else {
      user.push({ text: a[i], ok: false });
      pendW.push(a[i]);
      i++;
    }
  }
  flush();
  return { user, expected: exp, fixes, common: L[0][0] };
}

// expected pode ser uma string ou uma lista de respostas aceitas.
export function checkAnswer(input, expected) {
  const list = (Array.isArray(expected) ? expected : [expected]).filter((x) => String(x ?? '').trim() !== '');
  if (!list.length) throw new Error('Sem resposta esperada');
  for (const e of list) {
    if (isCorrect(input, e)) {
      const d = diffWords(input, e);
      return { correct: true, best: e, ...d, fixes: [] };
    }
  }
  let best = list[0], bestD = diffWords(input, list[0]);
  for (const e of list.slice(1)) {
    const d = diffWords(input, e);
    if (d.common > bestD.common) { best = e; bestD = d; }
  }
  return { correct: false, best, ...bestD };
}
