
/* v7-final: بطل المعرفة 4.0 */
(function () {
  'use strict';
  /* تسجيل الأخطاء */
  window.__bmRecordWrong = function (e) {
    try {
      if (!e || !e.q) return;
      var list = [];
      try { list = JSON.parse(localStorage.getItem('batal-maarifa-errors-v2') || '[]'); } catch (_) { list = []; }
      var __sess = '0'; try { __sess = localStorage.getItem('batal-sess') || '0'; } catch (_) {}
      list.push({ sess: __sess, q: String(e.q || '').slice(0, 600), wrong: String(e.wrong || '').slice(0, 200), correct: String(e.correct || '').slice(0, 200), e: String(e.e || '').slice(0, 400), u: String(e.u || '').slice(0, 80), grade: String(e.grade || window.__bmGrade || ''), lesson: String(e.lesson || '').slice(0, 120), lessonId: String(e.lessonId || '').slice(0, 120), subject: String(e.subject || window.__bmSubject || '').slice(0, 80), unit: String(e.unit || e.u || '').slice(0, 120), qid: String(e.qid || '').slice(0, 160), opts: Array.isArray(e.opts) ? e.opts.slice(0, 6).map(function (x) { return String(x).slice(0, 200); }) : undefined, mode: e.mode || window.__bmMode || 'solo', at: e.at || Date.now() });
      if (list.length > 600) list.splice(0, list.length - 600);
      try { localStorage.setItem('batal-maarifa-errors-v2', JSON.stringify(list)); } catch (_) {}
    } catch (_) {}
  };
  /* وسم النمط للأونلاين (أزرار data-v5) */
  document.addEventListener('click', function (ev) { try { var t = ev.target && ev.target.closest ? ev.target.closest('[data-v5]') : null; if (t && t.getAttribute('data-v5') === 'open-create') window.__bmMode = 'online'; } catch (_) {} }, true);
  /* فلاتر شاشة أخطائي */
  document.addEventListener('click', function (ev) {
    try {
      var chip = ev.target && ev.target.closest ? ev.target.closest('#bmModeFilter .bm-chip') : null;
      if (chip) {
        document.querySelectorAll('#bmModeFilter .bm-chip').forEach(function (b) { b.classList.toggle('active', b === chip); });
        applyErrFilters();
      }
    } catch (_) {}
  }, true);
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'bmUnitFilter') applyErrFilters(); }, true);
  function applyErrFilters() {
    try {
      var mode = document.querySelector('#bmModeFilter .bm-chip.active');
      var mv = mode ? mode.getAttribute('data-mode') : 'all';
      var unitSel = document.getElementById('bmUnitFilter');
      var uv = unitSel ? unitSel.value : 'all';
      document.querySelectorAll('#bmErrList .bm-err-card').forEach(function (c) {
        var okM = mv === 'all' || c.getAttribute('data-mode') === mv;
        var okU = uv === 'all' || c.getAttribute('data-unit') === uv;
        c.style.display = (okM && okU) ? '' : 'none';
      });
    } catch (_) {}
  }
})();

/* ضربات اليد الأربع: تظهر أولًا بالترتيب (جاب ← كروس ← ثقيلة ← طويلة) في بداية كل قتال، ثم تدخل في الاختيار العشوائي */
(function () {
  try {
    var K = window.KnowledgeGame; if (!K || !K.Attacks || !window.FistMoves || K.Attacks.__fistFirst) return;
    var _c = K.Attacks.choose, order = FistMoves.keys;
    K.Attacks.choose = function (a, b) {
      try {
        if (a && a.hero && !FistMoves.skip[a.kind] && b && !b.defeated && !a.held && b.state !== 'down' && !b.knocked && !b.held) {
          var pool = K.HIST_ATTACKS[a.kind] || K.ALT_ATTACKS[a.kind] || K.HERO_ATTACKS;
          if (a.__fistFor !== b) { a.__fistFor = b; a.__fistI = 0; }
          if (a.__fistI < order.length) { var m = pool[order[a.__fistI]]; if (m) { a.__fistI++; a.lastAttack = m.key; return m; } }
        }
      } catch (e) { }
      return _c.apply(this, arguments);
    };
    K.Attacks.__fistFirst = 1;
  } catch (e) { console.warn('fist first', e); }
})();
