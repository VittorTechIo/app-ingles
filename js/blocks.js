// Os blocos da sessão: revisão de cartões, escrita, aula, ditado, vídeo, speaking, leitura, oração e fechamento.
import { esc, $, $$, INPUT_ATTRS, feedbackHtml, speakBtn, toast, celebrate, floatXp, icon } from './ui.js';
import { saintArt, candleArt, saintPicture, bindFallbacks, figure } from './art.js';
import { checkAnswer } from './core/check.js';
import { shuffle } from './core/util.js';
import { schedule, buildQueue, requeue } from './core/srs.js';
import { recordTopic } from './core/store.js';
import { exerciseMap, exerciseEnglish } from './core/content.js';
import { canListen, listen, stopSpeaking } from './speech.js';
import { createPlayer, parseYouTubeId } from './youtube.js';

const PASS = 0.8;

function bindSpeak(ctx, root) {
  $$('[data-speak]', root).forEach((b) => b.addEventListener('click', () => ctx.speak(b.dataset.speak, b.dataset.slow ? 0.6 : undefined)));
}

function answerList(a) { return Array.isArray(a) ? a : [a]; }

function countAnswer(ctx, ok, tags, anchor) {
  recordTopic(ctx.state, tags, ok);
  const s = ctx.session();
  if (s) { s.answered += 1; if (ok) s.correct += 1; }
  ctx.addXp(ok ? 10 : 2, anchor);
}

// ---------- Exercícios (escrita guiada e aula) ----------
export function runExercises(ctx, exercises, el, { makeCards = true, onFinish }) {
  let i = 0, right = 0;
  function next() { i += 1; show(); }
  function show() {
    stopSpeaking();
    if (i >= exercises.length) return onFinish({ right, total: exercises.length });
    const ex = exercises[i];
    const en = exerciseEnglish(ex);
    const counter = `<div class="counter">${i + 1} de ${exercises.length}</div>`;
    if (ex.type === 'choice') {
      el.innerHTML = `${counter}<div class="card big">
        <div class="kind">Escolha a forma certa</div>
        <div class="prompt">${esc(ex.prompt).replace('___', '<span class="blank">____</span>')}</div>
        ${ex.pt ? `<div class="hint">${esc(ex.pt)}</div>` : ''}
        <div class="options">${ex.options.map((o) => `<button class="btn option" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>
        <div class="after"></div></div>`;
      $$('.option', el).forEach((b) => b.addEventListener('click', () => {
        const ok = b.dataset.o === ex.answer;
        $$('.option', el).forEach((x) => { x.disabled = true; if (x.dataset.o === ex.answer) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        if (ok) right += 1;
        countAnswer(ctx, ok, ex.tags, b);
        let extra = '';
        if (!ok && makeCards && ex.pt && en && ctx.addErrorCard(ex.pt, en, ex.tags)) extra = `<div class="newcard">${icon('layers')} Virou cartão novo no seu baralho.</div>`;
        $('.after', el).innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'} pop"><div class="fb-title">${ok ? icon('circle-check') + ' Certo!' : 'A certa é: ' + esc(ex.answer)}</div>${en ? `<div class="words">${esc(en)}</div>${speakBtn(en)}` : ''}${extra}</div><button class="btn primary wide next">Próximo →</button>`;
        bindSpeak(ctx, el);
        $('.next', el).addEventListener('click', next);
        ctx.save();
      }));
      return;
    }
    const isFill = ex.type === 'fill';
    el.innerHTML = `${counter}<form class="card big" autocomplete="off">
      <div class="kind">${isFill ? 'Complete a frase' : 'Traduza para o inglês'}</div>
      ${isFill ? `<div class="prompt en">${esc(ex.prompt).replace('___', '<span class="blank">____</span>')}</div>${ex.pt ? `<div class="hint">${esc(ex.pt)}</div>` : ''}`
               : `<div class="prompt">${esc(ex.pt)}</div>`}
      <input class="answer" type="text" ${INPUT_ATTRS} placeholder="${isFill ? 'Digite só o que falta' : 'Digite em inglês'}" aria-label="Sua resposta">
      <button class="btn primary wide check" type="submit">Conferir</button>
      <div class="after"></div></form>`;
    const form = $('form', el), input = $('.answer', el);
    setTimeout(() => input.focus(), 50);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.dataset.done) return next();
      const res = checkAnswer(input.value, ex.answer);
      form.dataset.done = '1';
      input.disabled = true;
      if (res.correct) right += 1;
      countAnswer(ctx, res.correct, ex.tags, $('.check', el));
      let extra = '';
      if (isFill && en) extra += `<div class="lbl">Frase completa</div><div class="words">${esc(en)}</div>`;
      if (en) extra += speakBtn(en);
      if (!res.correct && makeCards && ex.pt && en && ctx.addErrorCard(ex.pt, en, ex.tags)) extra += `<div class="newcard">${icon('layers')} Virou cartão novo no seu baralho.</div>`;
      if (ex.explain) extra += `<div class="explain">${icon('lightbulb')} ${esc(ex.explain)}</div>`;
      $('.after', el).innerHTML = feedbackHtml(res, extra);
      const btn = $('.check', el);
      btn.textContent = 'Próximo →';
      btn.focus();
      bindSpeak(ctx, el);
      ctx.save();
    });
  }
  show();
}

// ---------- Revisão de cartões (repetição espaçada) ----------
function previewDays(n) { return n === 0 ? 'hoje' : n === 1 ? '1 dia' : n < 30 ? `${n} dias` : `${Math.round(n / 30)} mês(es)`; }

function anki(ctx, block, el, finish, timer) {
  const today = ctx.today();
  const st = ctx.state;
  st.newCount = st.newCount && st.newCount.date === today ? st.newCount : { date: today, n: 0 };
  const remainingNew = Math.max(0, st.settings.newCardsPerDay - st.newCount.n);
  let queue = buildQueue(ctx.allCards(), st.cards, today, remainingNew);
  let done = 0;
  let askedTime = false;

  function show() {
    stopSpeaking();
    if (!queue.length) {
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('party-popper')}</div><h2>Revisão em dia!</h2><p>${done ? `Você revisou ${done} cartões.` : 'Nenhum cartão para hoje.'}</p><button class="btn primary wide fin">Concluir bloco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
      return;
    }
    if (!askedTime && timer.elapsed() >= timer.target()) {
      askedTime = true;
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('hourglass')}</div><h2>O tempo do bloco acabou</h2><p>Ainda tem ${queue.length} cartão(ões) na fila. Eles continuam guardados para depois, sem problema.</p>
        <button class="btn primary wide fin">Concluir bloco</button><button class="btn ghost wide more">Continuar mais um pouco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
      $('.more', el).addEventListener('click', show);
      return;
    }
    const card = queue[0];
    const isNew = !st.cards[card.id] || !st.cards[card.id].due;
    el.innerHTML = `<div class="counter">${queue.length} na fila${isNew ? ' · <span class="tag new">novo</span>' : ''}</div>
      <form class="card big flash" autocomplete="off">
        <div class="kind">Escreva em inglês</div>
        <div class="prompt">${esc(card.front)}</div>
        <input class="answer" type="text" ${INPUT_ATTRS} placeholder="Digite em inglês" aria-label="Sua resposta">
        <button class="btn primary wide check" type="submit">Conferir</button>
        <button class="btn ghost wide dunno" type="button">Não sei</button>
        <div class="after"></div>
      </form>`;
    const form = $('form', el), input = $('.answer', el);
    setTimeout(() => input.focus(), 50);
    const reveal = (res) => {
      input.disabled = true;
      $('.check', el).remove(); $('.dunno', el).remove();
      countAnswer(ctx, res.correct, card.tags, form);
      const s = st.cards[card.id];
      const opts = [['again', 'Errei'], ['hard', 'Difícil'], ['good', 'Bom'], ['easy', 'Fácil']];
      const suggest = res.correct ? 'good' : 'again';
      $('.after', el).innerHTML = feedbackHtml(res, `${speakBtn(res.best)}${card.note ? `<div class="explain">${icon('lightbulb')} ${esc(card.note)}</div>` : ''}`) +
        `<div class="grades">${opts.map(([g, label]) => `<button type="button" class="btn grade g-${g} ${g === suggest ? 'suggest' : ''}" data-g="${g}">${label}<small>${previewDays(schedule(s, g, today).interval)}</small></button>`).join('')}</div>`;
      bindSpeak(ctx, el);
      if (res.correct) ctx.speak(res.best);
      $$('.grade', el).forEach((b) => b.addEventListener('click', () => {
        const g = b.dataset.g;
        if (isNew) st.newCount.n += 1;
        st.cards[card.id] = schedule(st.cards[card.id], g, today);
        st.stats.reviews += 1;
        done += 1;
        queue = g === 'again' ? requeue(queue.slice(1), card, 3) : queue.slice(1);
        ctx.save();
        show();
      }));
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!input.disabled) reveal(checkAnswer(input.value, card.back)); });
    $('.dunno', el).addEventListener('click', () => reveal(checkAnswer('', [answerList(card.back)[0]])));
  }
  show();
}

// ---------- Escrita guiada ----------
function escrita(ctx, block, el, finish) {
  const map = exerciseMap(ctx.content);
  const list = (block.ref.exerciseIds || []).map((id) => map.get(id)).filter(Boolean);
  if (!list.length) { el.innerHTML = '<div class="card">Sem exercícios disponíveis.</div><button class="btn primary wide fin">Concluir</button>'; $('.fin', el).onclick = () => finish(); return; }
  el.innerHTML = '<div class="intro card soft">Exercícios curtos sobre os seus pontos fracos. Cada erro vira um cartão novo automaticamente.</div><div class="ex"></div>';
  runExercises(ctx, list, $('.ex', el), {
    onFinish: ({ right, total }) => {
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('pen-line')}</div><h2>${right} de ${total} certas</h2><p>${right === total ? 'Perfeito!' : 'Os erros já estão no seu baralho para revisar.'}</p><button class="btn primary wide fin">Concluir bloco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
    },
  });
}

// ---------- Aula de gramática ----------
export function lessonHtml(unit) {
  const L = unit.lesson || {};
  return `<div class="card lesson">
    <div class="tag lvl">${esc(unit.level)}</div>
    <h2 class="serif">${esc(unit.title)}</h2>
    <p>${esc(L.intro)}</p>
    ${(L.points || []).length ? `<ul class="points">${L.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    ${(L.table || []).length ? `<div class="table">${L.table.map((r) => `<div class="tr">${r.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`).join('')}</div>` : ''}
    ${(L.examples || []).length ? `<div class="examples">${L.examples.map((x) => `<div class="example"><div class="en">${esc(x.en)}</div><div class="pt">${esc(x.pt)}</div>${speakBtn(x.en)}</div>`).join('')}</div>` : ''}
    ${L.tip ? `<div class="explain">${icon('lightbulb')} ${esc(L.tip)}</div>` : ''}
  </div>`;
}

export function runUnit(ctx, unit, el, onDone) {
  el.innerHTML = `${lessonHtml(unit)}<button class="btn primary wide go">Fazer os exercícios (${unit.exercises.length}) →</button>`;
  bindSpeak(ctx, el);
  $('.go', el).addEventListener('click', () => {
    window.scrollTo(0, 0);
    runExercises(ctx, unit.exercises, el, {
      onFinish: ({ right, total }) => {
        const score = total ? right / total : 0;
        const prev = ctx.state.units[unit.id] || { best: 0, passed: false, attempts: 0 };
        const passed = prev.passed || score >= PASS;
        const first = passed && !prev.passed;
        ctx.state.units[unit.id] = { best: Math.max(prev.best, score), passed, attempts: prev.attempts + 1, last: score };
        if (first) { ctx.addXp(100); celebrate(); }
        ctx.checkMedals();
        ctx.save();
        const pct = Math.round(score * 100);
        el.innerHTML = `<div class="card big center">
          <div class="big-ic">${icon(score >= PASS ? 'award' : 'leaf')}</div>
          <h2>${pct}% de acerto</h2>
          <p>${score >= PASS ? (first ? 'Unidade concluída! A próxima unidade foi liberada.' : 'Muito bem, unidade revisada.') : 'Faltou pouco para os 80%. Na próxima aula a gente revisa esta unidade com calma. Os erros já viraram cartões.'}</p>
          <button class="btn primary wide fin">Concluir</button></div>`;
        $('.fin', el).addEventListener('click', () => onDone({ score, passed }));
      },
    });
  });
}

function aula(ctx, block, el, finish) {
  const unit = ctx.content.units.find((u) => u.id === block.ref.unitId);
  if (!unit) { el.innerHTML = '<div class="card">Você já passou por todas as unidades disponíveis. Importe um pacote novo de conteúdo em Mais → Importar conteúdo.</div><button class="btn primary wide fin">Concluir</button>'; $('.fin', el).onclick = () => finish(); return; }
  runUnit(ctx, unit, el, () => finish());
}

// ---------- Ditado ----------
function ditado(ctx, block, el, finish) {
  let items = [];
  if (block.ref.prayerId) {
    const p = ctx.content.prayers.find((x) => x.id === block.ref.prayerId);
    if (p) items = p.lines.map((l) => ({ en: l }));
  } else {
    const map = exerciseMap(ctx.content);
    items = (block.ref.exerciseIds || []).map((id) => map.get(id)).filter(Boolean).map((ex) => ({ en: exerciseEnglish(ex), pt: ex.pt, tags: ex.tags })).filter((x) => x.en);
  }
  let i = 0;
  function show() {
    if (i >= items.length) {
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('ear')}</div><h2>Ditado concluído</h2><button class="btn primary wide fin">Concluir bloco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
      return;
    }
    const it = items[i];
    el.innerHTML = `<div class="counter">${i + 1} de ${items.length}</div>
      <form class="card big" autocomplete="off">
        <div class="kind">Ouça e escreva o que ouviu</div>
        <div class="row"><button type="button" class="btn primary play">${icon('volume-2')} Ouvir</button><button type="button" class="btn ghost slow">${icon('snail')} Devagar</button></div>
        <input class="answer" type="text" ${INPUT_ATTRS} placeholder="Escreva a frase em inglês" aria-label="O que você ouviu">
        <button class="btn primary wide check" type="submit">Conferir</button>
        <div class="after"></div></form>`;
    const form = $('form', el), input = $('.answer', el);
    $('.play', el).addEventListener('click', () => ctx.speak(it.en));
    $('.slow', el).addEventListener('click', () => ctx.speak(it.en, 0.55));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (form.dataset.done) { i += 1; return show(); }
      form.dataset.done = '1';
      input.disabled = true;
      const res = checkAnswer(input.value, it.en);
      countAnswer(ctx, res.correct, it.tags || ['listening'], form);
      let extra = it.pt ? `<div class="hint">${esc(it.pt)}</div>` : '';
      if (!res.correct && it.pt && ctx.addErrorCard(it.pt, it.en, it.tags)) extra += `<div class="newcard">${icon('layers')} Virou cartão novo no seu baralho.</div>`;
      $('.after', el).innerHTML = feedbackHtml(res, extra);
      $('.check', el).textContent = 'Próximo →';
      ctx.save();
    });
  }
  show();
}

// ---------- Perguntas (vídeo e leitura) ----------
export function runQuestions(ctx, questions, el, onFinish) {
  let i = 0, right = 0, counted = 0;
  function show() {
    if (i >= questions.length) return onFinish({ right, total: counted });
    const q = questions[i];
    const counter = `<div class="counter">Pergunta ${i + 1} de ${questions.length}</div>`;
    const nextBtn = '<button type="button" class="btn primary wide next">Próximo →</button>';
    if (q.type === 'mc') {
      el.innerHTML = `${counter}<div class="card big"><div class="prompt en">${esc(q.q)}</div>
        <div class="options">${shuffle(q.options.map((o, k) => ({ o, k }))).map(({ o, k }) => `<button class="btn option" data-k="${k}">${esc(o)}</button>`).join('')}</div><div class="after"></div></div>`;
      $$('.option', el).forEach((b) => b.addEventListener('click', () => {
        const ok = Number(b.dataset.k) === q.answer;
        $$('.option', el).forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === q.answer) x.classList.add('right'); });
        if (!ok) b.classList.add('wrong');
        counted += 1; if (ok) right += 1;
        countAnswer(ctx, ok, q.tags || ['compreensao'], b);
        $('.after', el).innerHTML = (q.explain ? `<div class="explain">${icon('lightbulb')} ${esc(q.explain)}</div>` : '') + nextBtn;
        $('.next', el).addEventListener('click', () => { i += 1; show(); });
        ctx.save();
      }));
    } else if (q.type === 'short') {
      el.innerHTML = `${counter}<form class="card big" autocomplete="off"><div class="prompt en">${esc(q.q)}</div>
        <input class="answer" type="text" ${INPUT_ATTRS} placeholder="Resposta curta em inglês">
        <button class="btn primary wide check" type="submit">Conferir</button><div class="after"></div></form>`;
      const form = $('form', el), input = $('.answer', el);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (form.dataset.done) { i += 1; return show(); }
        form.dataset.done = '1'; input.disabled = true;
        const res = checkAnswer(input.value, q.answers);
        counted += 1; if (res.correct) right += 1;
        countAnswer(ctx, res.correct, q.tags || ['compreensao'], form);
        $('.after', el).innerHTML = feedbackHtml(res);
        $('.check', el).textContent = 'Próximo →';
        ctx.save();
      });
    } else { // open: resposta livre, comparada com um modelo
      el.innerHTML = `${counter}<div class="card big"><div class="prompt en">${esc(q.q)}</div>
        <textarea class="answer" rows="3" ${INPUT_ATTRS} placeholder="Escreva em inglês"></textarea>
        <button type="button" class="btn primary wide reveal">Ver resposta-modelo</button><div class="after"></div></div>`;
      $('.reveal', el).addEventListener('click', () => {
        $('.reveal', el).remove();
        $('.after', el).innerHTML = `<div class="fb neutral pop"><div class="lbl">Resposta-modelo</div><div class="words">${esc(q.model)}</div>${speakBtn(q.model)}</div>
          <p class="small">A sua resposta passou a mesma ideia?</p>
          <div class="row"><button class="btn ok-btn yes">${icon('check')} Sim</button><button class="btn ghost no">Ainda não</button></div>`;
        bindSpeak(ctx, el);
        const go = (ok) => { counted += 1; if (ok) right += 1; countAnswer(ctx, ok, q.tags || ['compreensao']); ctx.save(); i += 1; show(); };
        $('.yes', el).addEventListener('click', () => go(true));
        $('.no', el).addEventListener('click', () => go(false));
      });
    }
  }
  show();
}

// ---------- Listening com vídeo ----------
export function runVideo(ctx, video, el, onDone, tm) {
  const ytId = video.youtubeId || ctx.state.videoIds[video.id];
  if (!ytId) {
    const q = encodeURIComponent(video.searchHint || `Ascension Presents ${video.title}`);
    el.innerHTML = `<div class="card">
      <h2>${esc(video.title)}</h2>
      <p>Este vídeo ainda não tem o ID do YouTube. Procure um vídeo do Ascension Presents sobre <b>${esc(video.topic || video.title)}</b>, copie o link e cole aqui.</p>
      <a class="btn ghost wide" href="https://www.youtube.com/results?search_query=${q}" target="_blank" rel="noopener">${icon('search')} Procurar no YouTube</a>
      <input class="answer" type="text" ${INPUT_ATTRS} placeholder="Cole o link ou o ID do vídeo">
      <button class="btn primary wide save">Salvar vídeo</button>
      <button class="btn ghost wide skip">Pular o vídeo e ir às perguntas do tema</button></div>`;
    $('.save', el).addEventListener('click', () => {
      const id = parseYouTubeId($('.answer', el).value);
      if (!id) return toast('Não reconheci esse link. Cole o link inteiro do vídeo.');
      ctx.state.videoIds[video.id] = id;
      ctx.save();
      runVideo(ctx, video, el, onDone, tm);
    });
    $('.skip', el).addEventListener('click', () => questionsStep());
    return;
  }
  // 1) Antes: palavras-chave
  const meta = [video.speaker || video.channel, video.duration, video.level].filter(Boolean).map(esc).join(' · ');
  el.innerHTML = `<div class="card"><div class="kind">Antes do vídeo: palavras-chave</div><h2>${esc(video.title)}</h2>
      ${meta ? `<p class="small">${meta}</p>` : ''}${video.tip ? `<p class="small">${icon('info')} ${esc(video.tip)}</p>` : ''}
      <div class="keywords">${(video.keywords || []).map((k) => `<div class="kw"><b>${esc(k.en)}</b><span>${esc(k.pt)}</span>${speakBtn(k.en, '')}</div>`).join('')}</div></div>
    <button class="btn primary wide go">Assistir ao vídeo →</button>`;
  bindSpeak(ctx, el);
  $('.go', el).addEventListener('click', watchStep);

  function watchStep() {
    el.innerHTML = `<div class="video-wrap"><div id="yt-player"></div></div>
      <div class="card"><div class="kind">Controles</div>
        <div class="row wrap speeds">${[0.5, 0.75, 1].map((r) => `<button class="btn ghost small speed ${r === 1 ? 'on' : ''}" data-r="${r}">${r}x</button>`).join('')}</div>
        <div class="row wrap"><button class="btn ghost small back" data-s="10">${icon('rewind')} 10 s</button><button class="btn ghost small back" data-s="30">${icon('rewind')} 30 s</button><button class="btn ghost small cc">Legenda</button></div>
        <p class="small">Dica: assista uma vez inteiro, depois volte nos trechos difíceis em 0.75x. Para legenda em inglês, use o botão CC do próprio vídeo.</p>
        <a class="btn ghost small yt-out" href="https://www.youtube.com/watch?v=${encodeURIComponent(ytId)}${video.start ? `&t=${Number(video.start)}s` : ''}" target="_blank" rel="noopener">${icon('external-link')} Abrir no YouTube</a>
      </div>
      <button class="btn primary wide go">Já assisti → perguntas</button>`;
    let player = null;
    // Se você assistir no app do YouTube, o tempo fora conta também (até a duração do vídeo e mais 5 minutos).
    let outAt = null;
    const maxOut = durationSeconds(video.duration) + 300;
    const onBack = () => {
      if (!el.isConnected) return document.removeEventListener('visibilitychange', onBack);
      if (document.visibilityState !== 'visible' || !outAt) return;
      const secs = Math.min((Date.now() - outAt) / 1000, maxOut);
      outAt = null;
      if (secs >= 30 && tm && tm.add) { tm.add(secs); toast(`Contei ${Math.round(secs / 60)} min de vídeo no YouTube.`); }
    };
    $('.yt-out', el).addEventListener('click', () => { outAt = Date.now(); });
    document.addEventListener('visibilitychange', onBack);
    const stopBack = () => document.removeEventListener('visibilitychange', onBack);
    createPlayer($('#yt-player', el), ytId, Number(video.start) || 0).then((p) => { player = p; }).catch(() => {
      $('#yt-player', el).outerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?playsinline=1&rel=0${video.start ? `&start=${Number(video.start)}` : ''}" allowfullscreen allow="encrypted-media; picture-in-picture" title="Vídeo"></iframe>`;
      toast('Os controles de velocidade precisam de internet. Use os do próprio vídeo.');
    });
    $$('.speed', el).forEach((b) => b.addEventListener('click', () => {
      if (!player) return;
      player.setPlaybackRate(Number(b.dataset.r));
      $$('.speed', el).forEach((x) => x.classList.toggle('on', x === b));
    }));
    $$('.back', el).forEach((b) => b.addEventListener('click', () => { if (player) player.seekTo(Math.max(0, player.getCurrentTime() - Number(b.dataset.s)), true); }));
    $('.cc', el).addEventListener('click', () => { try { player && player.loadModule('captions'); player && player.setOption('captions', 'track', { languageCode: 'en' }); } catch { /* sem legenda */ } });
    $('.go', el).addEventListener('click', () => { stopBack(); try { player && player.pauseVideo(); } catch { /* */ } questionsStep(); });
  }

  function questionsStep() {
    window.scrollTo(0, 0);
    const qs = [...video.questions];
    qs.push({ type: 'open', q: 'Summarize the video in one sentence in English.', model: video.summaryModel || 'The video talks about ' + (video.topic || 'faith') + '.' });
    runQuestions(ctx, qs, el, ({ right, total }) => {
      ctx.state.videosDone[video.id] = ctx.today();
      ctx.save();
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('clapperboard')}</div><h2>${right} de ${total}</h2><p>Ótimo treino de ouvido.</p><button class="btn primary wide fin">Concluir</button></div>`;
      $('.fin', el).addEventListener('click', () => onDone());
    });
  }
}

// "8:46" -> 526 segundos (sem duração: 15 minutos).
export function durationSeconds(txt) {
  const p = String(txt || '').split(':').map(Number);
  if (!p.length || p.some((n) => !Number.isFinite(n))) return 900;
  return p.reduce((a, n) => a * 60 + n, 0) || 900;
}

function video(ctx, block, el, finish, tm) {
  // Se o vídeo da sessão saiu do app (conteúdo já feito), usa o próximo que você ainda não viu.
  const v = ctx.content.videos.find((x) => x.id === block.ref.videoId)
    || ctx.content.videos.find((x) => !ctx.state.videosDone[x.id]);
  if (!v) { el.innerHTML = '<div class="card">Sem vídeo disponível.</div><button class="btn primary wide fin">Concluir</button>'; $('.fin', el).onclick = () => finish(); return; }
  runVideo(ctx, v, el, () => finish(), tm);
}

// ---------- Speaking ----------
function speaking(ctx, block, el, finish) {
  const items = (block.ref.speakingIds || []).map((id) => ctx.content.speaking.find((s) => s.id === id)).filter(Boolean);
  const used = ctx.state.speakingUsed || (ctx.state.speakingUsed = {});
  let i = 0;
  function next() { used[items[i].id] = (used[items[i].id] || 0) + 1; ctx.save(); i += 1; show(); }
  function show() {
    stopSpeaking();
    if (i >= items.length) {
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('mic')}</div><h2>Speaking concluído</h2><p>Falar em voz alta é o que mais destrava a conversa. Muito bem!</p><button class="btn primary wide fin">Concluir bloco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
      return;
    }
    const it = items[i];
    const counter = `<div class="counter">${i + 1} de ${items.length}</div>`;
    if (it.type === 'shadow') {
      let reps = 0;
      el.innerHTML = `${counter}<div class="card big"><div class="kind">Shadowing: ouça e repita junto</div>
        <p class="small">Ouça e repita imitando o ritmo e a entonação. Faça 3 vezes.</p>
        <div class="row"><button class="btn primary play">${icon('volume-2')} Ouvir</button><button class="btn ghost slow">${icon('snail')} Devagar</button></div>
        <button class="btn ghost small show">Mostrar a frase</button><div class="shadow-text hidden">${esc(it.text)}${it.pt ? `<div class="hint">${esc(it.pt)}</div>` : ''}</div>
        <button class="btn ok-btn wide rep">Repeti (0/3)</button></div>`;
      $('.play', el).addEventListener('click', () => ctx.speak(it.text));
      $('.slow', el).addEventListener('click', () => ctx.speak(it.text, 0.6));
      $('.show', el).addEventListener('click', () => $('.shadow-text', el).classList.remove('hidden'));
      $('.rep', el).addEventListener('click', (e) => {
        reps += 1;
        e.target.textContent = `Repeti (${reps}/3)`;
        if (reps >= 3) { ctx.addXp(5, e.target); next(); }
      });
      ctx.speak(it.text);
      return;
    }
    el.innerHTML = `${counter}<div class="card big"><div class="kind">Responda falando (ou digitando)</div>
      <div class="row"><button class="btn primary play">${icon('volume-2')} Ouvir a pergunta</button></div>
      <button class="btn ghost small show">Mostrar o texto</button>
      <div class="prompt en hidden qtext">${esc(it.q)}${it.pt ? `<div class="hint">${esc(it.pt)}</div>` : ''}</div>
      ${canListen() ? `<button class="btn mic wide">${icon('mic')} <span>Responder falando</span></button>` : '<p class="small">Seu navegador não aceita resposta falada aqui. Fale em voz alta e, se quiser, digite.</p>'}
      <textarea class="answer" rows="3" ${INPUT_ATTRS} placeholder="Sua resposta em inglês (opcional)"></textarea>
      <button class="btn primary wide reveal">Ver resposta-modelo</button><div class="after"></div></div>`;
    $('.play', el).addEventListener('click', () => ctx.speak(it.q));
    $('.show', el).addEventListener('click', () => $('.qtext', el).classList.remove('hidden'));
    const mic = $('.mic', el);
    if (mic) {
      let rec = null;
      mic.addEventListener('click', () => {
        if (rec) { rec.stop(); return; }
        stopSpeaking();
        mic.innerHTML = `${icon('square')} <span>Parar</span>`;
        mic.classList.add('on');
        rec = listen({
          onText: (t) => { $('.answer', el).value = t; },
          onEnd: () => { rec = null; mic.innerHTML = `${icon('mic')} <span>Responder falando</span>`; mic.classList.remove('on'); },
          onError: () => { rec = null; mic.innerHTML = `${icon('mic')} <span>Responder falando</span>`; mic.classList.remove('on'); toast('O microfone não funcionou aqui. Pode digitar a resposta.'); },
        });
      });
    }
    $('.reveal', el).addEventListener('click', () => {
      $('.reveal', el).remove();
      $('.after', el).innerHTML = `<div class="fb neutral pop"><div class="lbl">Resposta-modelo</div><div class="words">${esc(it.model)}</div>${speakBtn(it.model)}</div>
        <p class="small">Agora ouça a resposta-modelo e repita em voz alta.</p>
        <button class="btn ok-btn wide done">${icon('check')} Repeti em voz alta</button>`;
      bindSpeak(ctx, el);
      ctx.speak(it.model);
      $('.done', el).addEventListener('click', (e) => { ctx.addXp(5, e.target); next(); });
    });
    ctx.speak(it.q);
  }
  show();
}

// ---------- Leitura: santos ----------
export function runReading(ctx, r, el, onDone) {
  const paras = Array.isArray(r.text) ? r.text : [r.text];
  el.innerHTML = `<article class="card reading">
      <div class="reading-art${r.image ? ' has-painting' : ''}">${saintPicture(r)}${r.image && r.credit ? `<p class="small center credit">${esc(r.credit)}</p>` : ''}</div>
      <div class="row between"><span class="tag lvl">${esc(r.level || '')}</span>${r.feast ? `<span class="small">Festa: ${esc(r.feast)}</span>` : ''}</div>
      <h2 class="serif">${esc(r.title)}</h2>
      ${(r.glossary || []).length ? `<div class="glossary">${r.glossary.map((g) => `<span class="chip"><b>${esc(g.en)}</b> ${esc(g.pt)}</span>`).join('')}</div>` : ''}
      ${paras.map((p) => `<p class="en-text">${esc(p)} ${speakBtn(p, '')}</p>`).join('')}
      <button class="btn ghost small all">${icon('volume-2')} Ouvir o texto todo</button>
    </article>
    <button class="btn primary wide go">${(r.questions || []).length ? 'Responder às perguntas →' : 'Terminei a leitura'}</button>`;
  bindFallbacks(el);
  bindSpeak(ctx, el);
  $('.all', el).addEventListener('click', () => ctx.speak(paras.join(' ')));
  $('.go', el).addEventListener('click', () => {
    stopSpeaking();
    const done = () => { ctx.state.readingsDone[r.id] = ctx.today(); ctx.save(); onDone(); };
    if (!(r.questions || []).length) return done();
    window.scrollTo(0, 0);
    runQuestions(ctx, r.questions, el, done);
  });
}

function leitura(ctx, block, el, finish) {
  let list = (block.ref.readingIds || []).map((id) => ctx.content.readings.find((r) => r.id === id)).filter(Boolean);
  if (!list.length) list = ctx.content.readings.filter((r) => !ctx.state.readingsDone[r.id]).slice(0, 2);
  let i = 0;
  const show = () => {
    if (i >= list.length) {
      el.innerHTML = `<div class="card big center"><div class="big-ic">${icon('book-heart')}</div><h2>Leitura concluída</h2><button class="btn primary wide fin">Concluir bloco</button></div>`;
      $('.fin', el).addEventListener('click', () => finish());
      return;
    }
    window.scrollTo(0, 0);
    runReading(ctx, list[i], el, () => { i += 1; show(); });
  };
  show();
}

// ---------- Oração ----------
function hideWords(line, level) {
  if (level === 0) return esc(line);
  return line.split(' ').map((w, k) => {
    const hide = level === 2 || k % 2 === 1;
    if (!hide) return esc(w);
    const m = w.match(/^([^A-Za-z]*)([A-Za-z])([A-Za-z'’-]*)(.*)$/);
    if (!m) return esc(w);
    return esc(m[1] + m[2]) + `<span class="hidden-word">${'_'.repeat(m[3].length)}</span>` + esc(m[4]);
  }).join(' ');
}

export function runPrayer(ctx, p, el, onDone) {
  let level = 0;
  const labels = ['Texto completo', 'Metade escondida', 'Só as iniciais'];
  const render = () => {
    el.innerHTML = `${figure(p.image, p.credit, 'prayer-art')}<article class="card prayer">${p.image ? '' : `<div class="prayer-ic">${icon('church')}</div>`}<div class="kind">Leia em voz alta, ouça e memorize</div><h2 class="serif">${esc(p.title)}</h2>
      ${p.pt ? `<p class="small">${esc(p.pt)}</p>` : ''}
      <div class="lines">${p.lines.map((l) => `<p class="en-text">${hideWords(l, level)} ${speakBtn(l, '')}</p>`).join('')}</div>
      <div class="row wrap"><button class="btn ghost small all">${icon('volume-2')} Ouvir tudo</button><button class="btn ghost small mem">${icon('brain')} ${labels[(level + 1) % 3]}</button></div>
      </article><button class="btn ok-btn wide fin">${icon('check')} Rezei / li em voz alta</button>`;
    bindFallbacks(el);
    bindSpeak(ctx, el);
    $('.all', el).addEventListener('click', () => ctx.speak(p.lines.join(' ')));
    $('.mem', el).addEventListener('click', () => { level = (level + 1) % 3; render(); });
    $('.fin', el).addEventListener('click', (e) => { stopSpeaking(); ctx.addXp(5, e.target); onDone(); });
  };
  render();
}

function oracao(ctx, block, el, finish) {
  const p = ctx.content.prayers.find((x) => x.id === block.ref.prayerId);
  if (!p) { el.innerHTML = '<div class="card">Sem oração disponível.</div><button class="btn primary wide fin">Concluir</button>'; $('.fin', el).onclick = () => finish(); return; }
  runPrayer(ctx, p, el, () => finish());
}

// ---------- Fechamento ----------
const PRAISES = [
  'Você apareceu hoje, e isso é o que mais conta.',
  'Mais um passo firme rumo ao B1. Muito bem!',
  'Seu inglês de hoje ficou um pouco melhor que o de ontem.',
  'Constância vence talento. Hoje você foi constante!',
  'Bom trabalho! Cada erro de hoje virou aprendizado.',
  'Excelente sessão. Pode descansar com a consciência tranquila.',
  'Great job today! Keep going.',
];

function fechamento(ctx, block, el, finish) {
  const s = ctx.session();
  const today = ctx.today();
  const secs = Object.values(ctx.state.log[today] || {}).reduce((a, b) => a + b, 0);
  const pct = s && s.answered ? Math.round((s.correct / s.answered) * 100) : null;
  const praise = PRAISES[(ctx.state.stats.sessionsDone + today.length) % PRAISES.length];
  const blocks = s ? s.blocks.filter((b) => b.done && b.kind !== 'fechamento').length : 0;
  el.innerHTML = `<div class="card big center closing"><h2 class="serif">Sessão de hoje completa</h2>
    <div class="stats">
      <div><b>${Math.round(secs / 60)} min</b><span>estudados hoje</span></div>
      <div><b>${blocks}</b><span>blocos feitos</span></div>
      <div><b>${s ? s.newCards : 0}</b><span>cartões novos</span></div>
      <div><b>${pct === null ? '–' : pct + '%'}</b><span>de acerto</span></div>
    </div>
    <p class="praise">${esc(praise)}</p>
    <button class="btn primary wide fin">Finalizar a sessão (+100 XP)</button></div>`;
  $('.fin', el).addEventListener('click', (e) => { celebrate(); floatXp(100, e.target); finish({ closing: true }); });
}

export const RUNNERS = { anki, escrita, aula, ditado, video, speaking, leitura, oracao, fechamento };
