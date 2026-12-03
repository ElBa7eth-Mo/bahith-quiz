/* تحدي الباحث — science quiz app */
(function () {
  'use strict';

  var POINTS = { 'سهل': 10, 'متوسط': 20, 'صعب': 30 };
  var QUESTION_TIME = 20;
  var LETTERS = ['أ', 'ب', 'ج', 'د'];
  var BEST_KEY = 'bahith-best.v1';

  var app = document.getElementById('app');
  var state = { screen: 'home', cat: null, questions: [], i: 0, score: 0, correct: 0, streak: 0, picked: null, timeLeft: QUESTION_TIME, timer: null, result: null };
  var deferredInstall = null;

  /* ---------- SVG icons ---------- */
  function icon(kind, size, color) {
    size = size || 24; color = color || 'currentColor';
    var open = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
    var body = '';
    if (kind === 'bolt') body = '<path d="M13 2 4.5 13.5h5L8 22l8.5-11.5h-5L13 2z" fill="' + color + '" stroke="none"/>';
    else if (kind === 'flask') body = '<path d="M9.5 3h5"/><path d="M10.5 3v5.2L5.4 17a2.3 2.3 0 0 0 2 3.4h9.2a2.3 2.3 0 0 0 2-3.4L13.5 8.2V3"/><path d="M7.5 14.5h9"/>';
    else if (kind === 'dna') body = '<path d="M8 4c8 2 8 6 0 8s-8 6 0 8"/><path d="M16 4c-8 2-8 6 0 8s8 6 0 8"/><path d="M9 8h6"/><path d="M9.6 12h4.8"/><path d="M9 16h6"/>';
    else if (kind === 'rocket') body = '<path d="M12 2.5c3 2.2 4.2 6.2 4.2 9.5l2.3 3.2-3.2-1a9.9 9.9 0 0 1-3.3 3.3A9.9 9.9 0 0 1 8.7 14.2l-3.2 1L7.8 12c0-3.3 1.2-7.3 4.2-9.5z"/><circle cx="12" cy="9.5" r="1.6"/><path d="M9 18c-.6 1.6-.4 2.8 0 3.5M15 18c.6 1.6.4 2.8 0 3.5"/>';
    else if (kind === 'target') body = '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="' + color + '" stroke="none"/>';
    else if (kind === 'timer') body = '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.4 2"/><path d="M9.5 2.5h5"/><path d="M12 2.5V6"/>';
    else body = '<path d="M4 20.5h16"/><path d="M7 20.5v-6"/><path d="M12 20.5v-9.5"/><path d="M17 20.5V7"/><path d="M4.5 6.5 9 4.8l4.5 2.4L19 4"/>';
    return open + body + '</svg>';
  }

  function medal(tone) {
    var face = tone === 'gold' ? '#fbbf24' : tone === 'silver' ? '#cbd5e1' : tone === 'bronze' ? '#d97706' : '#7c8ef8';
    var deep = tone === 'gold' ? '#b45309' : tone === 'silver' ? '#64748b' : tone === 'bronze' ? '#92400e' : '#4338ca';
    return '<svg width="72" height="72" viewBox="0 0 72 72" fill="none">' +
      '<path d="M26 6 20 26M46 6l6 20" stroke="' + deep + '" stroke-width="7" stroke-linecap="round"/>' +
      '<circle cx="36" cy="44" r="21" fill="' + face + '" stroke="' + deep + '" stroke-width="3"/>' +
      '<circle cx="36" cy="44" r="14.5" fill="none" stroke="' + deep + '" stroke-width="1.6" opacity="0.55"/>' +
      '<path d="M36 34.5l3 6 6.6.9-4.8 4.6 1.2 6.5-6-3.2-6 3.2 1.2-6.5-4.8-4.6 6.6-.9 3-6z" fill="' + deep + '"/></svg>';
  }

  /* ---------- helpers ---------- */
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function shuffleQuestion(q) {
    var tagged = q.options.map(function (text, idx) { return { text: text, correct: idx === q.answer }; });
    var mixed = shuffle(tagged);
    return { q: q.q, level: q.level, fact: q.fact, options: mixed.map(function (o) { return o.text; }), answer: mixed.findIndex(function (o) { return o.correct; }) };
  }

  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveBest(best) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) { /* private mode */ }
  }

  function medalFor(correct, total) {
    var ratio = correct / total;
    if (ratio >= 0.9) return { tone: 'gold', name: 'الميدالية الذهبية', note: 'أسطوري! أداء يليق بباحث محترف.' };
    if (ratio >= 0.7) return { tone: 'silver', name: 'الميدالية الفضية', note: 'ممتاز، خطوة واحدة تفصلك عن القمة.' };
    if (ratio >= 0.5) return { tone: 'bronze', name: 'الميدالية البرونزية', note: 'بداية كويسة، جولة تانية وهتوصل للدهب.' };
    return { tone: 'try', name: 'لسه في المحاولة', note: 'العلم بالتكرار، العب تاني وشوف الفرق.' };
  }

  function levelClass(level) {
    return level === 'سهل' ? 'bq-level--easy' : level === 'متوسط' ? 'bq-level--mid' : 'bq-level--hard';
  }

  /* ---------- screens ---------- */
  function render() {
    if (state.screen === 'home') renderHome();
    else if (state.screen === 'quiz') renderQuestion();
    else renderResult();
  }

  function renderHome() {
    var best = loadBest();
    var cards = CATEGORIES.map(function (c, ci) {
      var b = best[c.id];
      return '<button type="button" class="bq-card" data-cat="' + ci + '">' +
        '<span class="bq-card-icon" style="border-color:' + c.accent + ';box-shadow:0 0 18px ' + c.accent + '55">' + icon(c.icon, 30, c.accent) + '</span>' +
        '<span class="bq-card-name">' + c.name + '</span>' +
        '<span class="bq-card-blurb">' + c.blurb + '</span>' +
        '<span class="bq-card-meta">' + c.questions.length + ' أسئلة' + (b ? ' · أفضل نتيجة: ' + b.score + ' ⭐' : '') + '</span>' +
        '<span class="bq-card-cta">ابدأ ←</span>' +
        '</button>';
    }).join('');

    app.innerHTML =
      '<div class="bq-hero">' +
        '<span class="bq-particle bq-particle--1"></span><span class="bq-particle bq-particle--2"></span><span class="bq-particle bq-particle--3"></span><span class="bq-particle bq-particle--4"></span><span class="bq-particle bq-particle--5"></span>' +
        '<img class="bq-heroimg" src="hero.jpg" alt="رسم توضيحي لذرة متوهجة وأيقونات علمية">' +
        '<div class="bq-herooverlay">' +
          '<h1 class="bq-title">تحدي الباحث</h1>' +
          '<p class="bq-tagline">مسابقة العلوم لطلبة الثانوي. اختبر معلوماتك، اجمع النقاط، واحصل على ميداليتك.</p>' +
        '</div>' +
      '</div>' +
      (deferredInstall ? '<button type="button" id="bq-install" class="bq-install">⬇ ثبّت التطبيق على موبايلك</button>' : '') +
      '<div class="bq-howto">' +
        '<div class="bq-howto-item"><span class="bq-howto-icon">' + icon('target', 18, '#0f766e') + '</span><span>10 أسئلة في الجولة</span></div>' +
        '<div class="bq-howto-item"><span class="bq-howto-icon">' + icon('timer', 18, '#0f766e') + '</span><span>20 ثانية لكل سؤال</span></div>' +
        '<div class="bq-howto-item"><span class="bq-howto-icon">' + icon('chart', 18, '#0f766e') + '</span><span>نقاط أكتر للمستوى الأصعب</span></div>' +
      '</div>' +
      '<h2 class="bq-section">اختار قسمك وابدأ التحدي</h2>' +
      '<div class="bq-grid">' + cards + '</div>';

    Array.prototype.forEach.call(app.querySelectorAll('.bq-card'), function (btn) {
      btn.addEventListener('click', function () { startQuiz(CATEGORIES[Number(btn.getAttribute('data-cat'))]); });
    });
    var installBtn = document.getElementById('bq-install');
    if (installBtn) installBtn.addEventListener('click', function () {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      deferredInstall.userChoice.finally(function () { deferredInstall = null; render(); });
    });
  }

  function startQuiz(cat) {
    stopTimer();
    state.cat = cat;
    state.questions = shuffle(cat.questions).map(shuffleQuestion);
    state.i = 0; state.score = 0; state.correct = 0; state.streak = 0;
    state.picked = null; state.timeLeft = QUESTION_TIME;
    state.screen = 'quiz';
    render();
    startTimer();
  }

  function renderQuestion() {
    var q = state.questions[state.i];
    var total = state.questions.length;
    var opts = q.options.map(function (opt, idx) {
      return '<button type="button" class="bq-opt" data-idx="' + idx + '">' +
        '<span class="bq-opt-letter">' + LETTERS[idx] + '</span>' +
        '<span class="bq-opt-text">' + opt + '</span></button>';
    }).join('');

    app.innerHTML =
      '<div class="bq-quiz">' +
        '<div class="bq-quiztop">' +
          '<span class="bq-cattag">' + icon(state.cat.icon, 15, '#7ef0dd') + ' ' + state.cat.name + '</span>' +
          '<span class="bq-progress-text">سؤال ' + (state.i + 1) + ' من ' + total + '</span>' +
        '</div>' +
        '<div class="bq-progressbar"><div class="bq-progressfill" style="width:' + ((state.i / total) * 100) + '%"></div></div>' +
        '<div class="bq-scorerow">' +
          '<span class="bq-points">⭐ <span id="bq-score">' + state.score + '</span> نقطة</span>' +
          (state.streak >= 2 ? '<span class="bq-streak">🔥 ' + state.streak + ' إجابات ورا بعض</span>' : '') +
          '<span class="bq-timer" id="bq-timerpill">⏱ <span id="bq-timenum">' + Math.ceil(state.timeLeft) + '</span></span>' +
        '</div>' +
        '<div class="bq-timerbar"><div class="bq-timerfill" id="bq-timerfill" style="width:' + ((state.timeLeft / QUESTION_TIME) * 100) + '%"></div></div>' +
        '<div class="bq-questioncard">' +
          '<span class="bq-level ' + levelClass(q.level) + '">' + q.level + ' · ' + POINTS[q.level] + ' نقطة</span>' +
          '<h2 class="bq-question">' + q.q + '</h2>' +
        '</div>' +
        '<div class="bq-options">' + opts + '</div>' +
        '<div id="bq-factslot"></div>' +
      '</div>';

    Array.prototype.forEach.call(app.querySelectorAll('.bq-opt'), function (btn) {
      btn.addEventListener('click', function () { choose(Number(btn.getAttribute('data-idx'))); });
    });
  }

  function choose(idx) {
    if (state.picked !== null) return;
    state.picked = idx;
    stopTimer();
    var q = state.questions[state.i];
    if (idx === q.answer) {
      state.score += POINTS[q.level];
      state.correct += 1;
      state.streak += 1;
    } else {
      state.streak = 0;
    }
    reveal();
  }

  function reveal() {
    var q = state.questions[state.i];
    var progress = ((state.i + 1) / state.questions.length) * 100;
    var fill = app.querySelector('.bq-progressfill');
    if (fill) fill.style.width = progress + '%';
    var scoreEl = document.getElementById('bq-score');
    if (scoreEl) scoreEl.textContent = state.score;

    Array.prototype.forEach.call(app.querySelectorAll('.bq-opt'), function (btn, idx) {
      btn.disabled = true;
      if (idx === q.answer) btn.classList.add('bq-opt--right');
      else if (idx === state.picked) btn.classList.add('bq-opt--wrong');
      else btn.classList.add('bq-opt--dim');
    });

    var right = state.picked === q.answer;
    var verdict = state.picked === -1 ? '⏰ الوقت خلص!' : right ? '✅ إجابة صحيحة!' : '❌ إجابة غلط';
    var last = state.i === state.questions.length - 1;
    var slot = document.getElementById('bq-factslot');
    slot.innerHTML =
      '<div class="bq-factbox ' + (right ? 'bq-factbox--right' : 'bq-factbox--wrong') + '">' +
        '<p class="bq-factverdict">' + verdict + '</p>' +
        '<p class="bq-facttext">' + q.fact + '</p>' +
        '<button type="button" class="bq-next" id="bq-next">' + (last ? 'شوف النتيجة 🏁' : 'السؤال التالي ⬅') + '</button>' +
      '</div>';
    document.getElementById('bq-next').addEventListener('click', next);
  }

  function next() {
    if (state.i === state.questions.length - 1) { finish(); return; }
    state.i += 1;
    state.picked = null;
    state.timeLeft = QUESTION_TIME;
    renderQuestion();
    startTimer();
  }

  function finish() {
    var best = loadBest();
    var prev = best[state.cat.id];
    var record = !prev || state.score > prev.score;
    if (record) { best[state.cat.id] = { score: state.score, correct: state.correct }; saveBest(best); }
    state.result = { score: state.score, correct: state.correct, total: state.questions.length, record: record };
    state.screen = 'result';
    render();
  }

  function renderResult() {
    var r = state.result;
    var m = medalFor(r.correct, r.total);
    var best = loadBest();
    var bestScore = best[state.cat.id] ? best[state.cat.id].score : r.score;
    app.innerHTML =
      '<div class="bq-result">' +
        '<span class="bq-medal">' + medal(m.tone) + '</span>' +
        '<h2 class="bq-medalname">' + m.name + '</h2>' +
        '<p class="bq-medalnote">' + m.note + '</p>' +
        '<div class="bq-stats">' +
          '<div class="bq-stat"><span class="bq-stat-value">' + r.score + '</span><span class="bq-stat-label">نقطة</span></div>' +
          '<div class="bq-stat"><span class="bq-stat-value">' + r.correct + ' / ' + r.total + '</span><span class="bq-stat-label">إجابة صح</span></div>' +
          '<div class="bq-stat"><span class="bq-stat-value">' + bestScore + '</span><span class="bq-stat-label">أفضل نتيجة</span></div>' +
        '</div>' +
        (r.record ? '<p class="bq-record">🎉 رقم قياسي جديد في قسم ' + state.cat.name + '!</p>' : '') +
        '<div class="bq-resultbtns">' +
          '<button type="button" class="bq-again" id="bq-again">العب تاني 🔁</button>' +
          '<button type="button" class="bq-home" id="bq-home">اختار قسم تاني 🏠</button>' +
        '</div>' +
      '</div>';
    document.getElementById('bq-again').addEventListener('click', function () { startQuiz(state.cat); });
    document.getElementById('bq-home').addEventListener('click', function () { state.screen = 'home'; render(); });
  }

  /* ---------- timer ---------- */
  function startTimer() {
    stopTimer();
    state.timer = setInterval(function () {
      state.timeLeft = Math.max(0, state.timeLeft - 0.1);
      var num = document.getElementById('bq-timenum');
      var fill = document.getElementById('bq-timerfill');
      var pill = document.getElementById('bq-timerpill');
      if (num) num.textContent = Math.ceil(state.timeLeft);
      if (fill) fill.style.width = ((state.timeLeft / QUESTION_TIME) * 100) + '%';
      var low = state.timeLeft <= 5;
      if (fill) fill.classList.toggle('bq-timerfill--low', low);
      if (pill) pill.classList.toggle('bq-timer--low', low);
      if (state.timeLeft <= 0 && state.picked === null) {
        state.picked = -1;
        state.streak = 0;
        stopTimer();
        reveal();
      }
    }, 100);
  }
  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
  }

  /* ---------- install prompt + service worker ---------- */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredInstall = e;
    if (state.screen === 'home') render();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline caching unavailable */ });
  }

  render();
})();
