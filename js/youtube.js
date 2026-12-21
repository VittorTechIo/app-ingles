// Vídeo do YouTube incorporado só pelo ID (nada é baixado).
let apiPromise = null;

function loadApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiPromise = null; reject(new Error('sem internet')); };
    document.head.appendChild(s);
  });
  return apiPromise;
}

// Aceita o ID puro ou um link inteiro do YouTube e devolve só o ID.
export function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export async function createPlayer(el, videoId, start = 0) {
  const YT = await loadApi();
  return new Promise((resolve) => {
    const p = new YT.Player(el, {
      host: 'https://www.youtube-nocookie.com',
      videoId,
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0, ...(start ? { start } : {}) },
      events: { onReady: () => resolve(p) },
    });
  });
}
