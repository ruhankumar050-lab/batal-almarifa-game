(function () {
  'use strict';
  /* شاشة الترحيب (مرة واحدة لكل جلسة) */
  try {
    if (!sessionStorage.getItem('bmWelcomeSeen')) {
      /* بتظهر مرة واحدة أول ما اللعبة تفتح (بعد شاشة التحميل)، ومش في نص التنقل */
      var show = function () {
        if (document.getElementById('bmWelcome')) return;
        var w = document.createElement('div');
        w.id = 'bmWelcome';
        w.setAttribute('role', 'dialog');
        w.innerHTML = '<button class="bm-skip" id="bmSkip">تخطي ✕</button><div class="bm-card"><div class="bm-kicker">✦ مرحبًا بك في لعبة ✦</div><h1 class="bm-title">بطل المعرفة</h1><div class="bm-sub">مغامرة أسئلة التاريخ والدراسات الاجتماعية كبطل مقاتل</div><div class="bm-author">أنشأها <b>مستر محمد المصطفى</b><br><span>مدرس الدراسات الاجتماعية والتاريخ</span></div><a class="bm-wa" href="https://wa.me/201125244998?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85%20%D8%B9%D9%84%D9%8A%D9%83%D9%85%20%D9%85%D8%B3%D8%AA%D8%B1%20%D9%85%D8%AD%D9%85%D8%AF%20%D8%A7%D9%84%D9%85%D8%B5%D8%B7%D9%81%D9%89%D8%8C%20%D8%A3%D8%AA%D9%88%D8%A7%D8%B5%D9%84%20%D9%85%D8%B9%D9%83%20%D9%85%D9%86%20%D9%84%D8%B9%D8%A8%D8%A9%20%D8%A8%D8%B7%D9%84%20%D8%A7%D9%84%D9%85%D8%B9%D8%B1%D9%81%D8%A9" target="_blank" rel="noopener">💬 تواصل واتساب: 01125244998</a><button class="bm-cta" data-action="begin">ابدأ المغامرة ←</button></div>';
        document.body.appendChild(w);
        try { sessionStorage.setItem('bmWelcomeSeen', '1'); } catch (_) {}
        var bye = function () { try { sessionStorage.setItem('bmWelcomeSeen', '1'); } catch (_) {} var n = document.getElementById('bmWelcome'); if (n) { n.classList.add('bm-hide'); setTimeout(function () { try { n.remove(); } catch (_) {} }, 600); } };
        w.addEventListener('click', function (ev) { if (ev.target && (ev.target.id === 'bmSkip' || (ev.target.closest && ev.target.closest('.bm-cta')))) bye(); }, true);
        setTimeout(bye, 6000);
      };
      window.addEventListener('menu-ready', show, { once: true });
    }
  } catch (_) {}
})();
