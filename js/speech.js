// Voz só com recursos do navegador (grátis): ouvir com speechSynthesis e, se o Safari deixar, falar com reconhecimento de voz.

let cachedVoice = null;

export function voices() {
  if (!('speechSynthesis' in window)) return [];
  return speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
}

function pickVoice(uri) {
  const list = voices();
  if (uri) { const v = list.find((x) => x.voiceURI === uri); if (v) return v; }
  if (cachedVoice && list.includes(cachedVoice)) return cachedVoice;
  cachedVoice = list.find((v) => v.lang.replace('_', '-') === 'en-US' && /samantha|enhanced|premium/i.test(v.name))
    || list.find((v) => v.lang.replace('_', '-') === 'en-US')
    || list[0] || null;
  return cachedVoice;
}

export function canSpeak() { return 'speechSynthesis' in window; }

export function speak(text, { rate = 0.9, voiceURI = null } = {}) {
  return new Promise((resolve) => {
    if (!canSpeak()) return resolve(false);
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    const v = pickVoice(voiceURI);
    if (v) u.voice = v;
    u.rate = rate;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() { if (canSpeak()) speechSynthesis.cancel(); }

export function canListen() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

// Escuta uma resposta falada. Se não der, quem chamou mostra o campo para digitar.
export function listen({ onText, onEnd, onError }) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!R) { onError && onError('sem-suporte'); return null; }
  const rec = new R();
  rec.lang = 'en-US';
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    let t = '';
    for (const r of e.results) t += r[0].transcript;
    onText && onText(t);
  };
  rec.onerror = (e) => onError && onError(e.error || 'erro');
  rec.onend = () => onEnd && onEnd();
  try { rec.start(); } catch (e) { onError && onError('erro'); return null; }
  return rec;
}
