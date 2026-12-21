/* ===== المرحلة 3–4 (4.0): نظام القدرات + التقدم (XP) — وحدة مستقلة فوق المحرك ===== */
(function () {
  'use strict';
  window.PH3 = window.PH3 || { training: { active: false }, boss: { active: false } };
  const KG = () => window.KnowledgeGame, C = () => window.__core;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toast = t => { try { KG().UI.toast(t); } catch (e) { } };

  /* ---------------- إعدادات موحدة (قابلة للتعديل من مكان واحد) ---------------- */
  const XP_RULES = { correct: 10, streakEvery: 5, streakBonus: 5, levelClear: 40, perStar: 10, bossWin: 120, exam: 30, examPerfect: 30, matchPlayed: 0 };
  const RANKS = [[1, 'مبتدئ المعرفة'], [3, 'متعلم نشيط'], [5, 'مقاتل المعرفة'], [8, 'فارس المعرفة'], [12, 'بطل المعرفة'], [16, 'قائد الأبطال'], [20, 'أسطورة المعرفة']];
  const needFor = n => 100 + 50 * (n - 1);
  const ACH = [
    { id: 'first', n: 'أول إجابة صحيحة', d: 'أجب سؤالًا واحدًا بصورة صحيحة في اللعب الفردي.', ok: s => s.stats.correct >= 1 },
    { id: 'c50', n: '٥٠ إجابة صحيحة', d: 'اجمع ٥٠ إجابة صحيحة في اللعب الفردي.', ok: s => s.stats.correct >= 50 },
    { id: 'c200', n: '٢٠٠ إجابة صحيحة', d: 'اجمع ٢٠٠ إجابة صحيحة في اللعب الفردي.', ok: s => s.stats.correct >= 200 },
    { id: 's5', n: 'سلسلة ٥', d: 'أجب ٥ أسئلة متتالية بصورة صحيحة.', ok: s => s.stats.bestStreak >= 5 },
    { id: 's10', n: 'سلسلة ١٠', d: 'أجب ١٠ أسئلة متتالية بصورة صحيحة.', ok: s => s.stats.bestStreak >= 10 },
    { id: 'lvl', n: 'إنهاء فصل', d: 'أنهِ فصلًا كاملًا بالفوز على زعيمه.', ok: s => s.stats.levelsCleared >= 1 },
    { id: 'boss', n: 'قاهر الزعماء', d: 'اهزم زعيمًا في «تحديات الزعماء».', ok: s => s.stats.bossWins >= 1 },
    { id: 'modes3', n: 'جرّب ٣ أوضاع', d: 'العب ثلاثة أوضاع مختلفة على الأقل.', ok: s => Object.keys(s.stats.modes).length >= 3 },
    { id: 'abil', n: 'القدرة الأولى', d: 'استخدم قدرة بطلك مرة واحدة في اللعب الفردي أو الزعماء.', ok: s => s.stats.abilities >= 1 },
    { id: 'train', n: 'متدرب', d: 'أكمل جلسة في ساحة التدريب (هجوم واحد على الأقل).', ok: s => s.training.hits >= 1 },
    { id: 'exam', n: 'ممتحن', d: 'أنهِ امتحانًا واحدًا.', ok: s => s.stats.exams >= 1 },
    { id: 'lv5', n: 'المستوى ٥', d: 'اصل إلى المستوى الخامس.', ok: s => levelInfo(s.xp).level >= 5 }
  ];
  function fresh() { return { v: 1, xp: 0, stats: { matches: 0, wins: 0, losses: 0, correct: 0, wrong: 0, bestStreak: 0, bestScore: 0, levelsCleared: 0, bossWins: 0, exams: 0, abilities: 0, modes: {} }, training: { sessions: 0, hits: 0, taken: 0, correct: 0, wrong: 0 }, bossBest: {}, ach: {} }; }
  function levelInfo(xp) { let n = 1, r = Math.max(0, xp | 0); while (r >= needFor(n)) { r -= needFor(n); n++; if (n > 99) break; } return { level: n, cur: r, need: needFor(n) }; }
  function rankOf(level) { let t = RANKS[0][1]; for (const [l, nm] of RANKS) if (level >= l) t = nm; return t; }

  const PROG = {
    XP_RULES, RANKS, ACH, levelInfo, rankOf, needFor, streak: 0,
    data() {
      const c = C(); const p = c && c.app && c.app.profile; if (!p) return null;
      try {
        if (!p.ph3 || typeof p.ph3 !== 'object' || p.ph3.v !== 1) { const old = p.ph3; p.ph3 = fresh(); if (old && typeof old === 'object') { try { p.ph3Backup = old; } catch (e) { } } }
        const d = p.ph3, f = fresh();
        d.stats = Object.assign({}, f.stats, d.stats || {}); d.stats.modes = d.stats.modes || {}; d.training = Object.assign({}, f.training, d.training || {}); d.ach = d.ach || {}; d.bossBest = d.bossBest || {};
        d.xp = Math.max(0, Number(d.xp) || 0);
      } catch (e) { p.ph3 = fresh(); }
      return p.ph3;
    },
    save() { try { C().saveProfile(); } catch (e) { } },
    check() {
      const d = this.data(); if (!d) return;
      for (const a of ACH) { if (!d.ach[a.id] && a.ok(d)) { d.ach[a.id] = new Date().toISOString(); toast('🏆 إنجاز جديد: ' + a.n); } }
    },
    addXP(n, why) {
      const d = this.data(); if (!d || !(n > 0)) return 0;
      const before = levelInfo(d.xp).level; d.xp += Math.round(n);
      const after = levelInfo(d.xp).level;
      if (after > before) toast('⬆ مستوى جديد: ' + after + ' — ' + rankOf(after));
      this.check(); this.save(); return n;
    },
    /* مصدر الخبرة: إجابات اللعب الفردي والزعماء فقط (لا وضع جماعي يخلط لاعبين، ولا تدريب، ولا مراجعة) */
    counts() { const K = KG(), c = C(); return !!(K && c && c.app && c.app.profile && c.app.gameInCore && K.Game.mode === 'sp' && !(window.PH3 && window.PH3.training.active)); },
    answer(right) {
      if (!this.counts()) return; const d = this.data(); if (!d) return;
      if (right) {
        d.stats.correct++; this.streak++; d.stats.bestStreak = Math.max(d.stats.bestStreak, this.streak);
        let x = XP_RULES.correct; if (this.streak % XP_RULES.streakEvery === 0) x += XP_RULES.streakBonus; this.addXP(x, 'correct');
      } else { d.stats.wrong++; this.streak = 0; this.check(); this.save(); }
    },
    mode(m) { const d = this.data(); if (!d) return; d.stats.modes[m] = (d.stats.modes[m] || 0) + 1; this.check(); this.save(); },
    levelClear(level, stars, isBossChallenge, score) {
      if (!this.counts()) return; const d = this.data(); if (!d) return;
      d.stats.matches++; d.stats.wins++; d.stats.levelsCleared++; if (score > d.stats.bestScore) d.stats.bestScore = score;
      let x = XP_RULES.levelClear + XP_RULES.perStar * (stars || 0);
      if (isBossChallenge) { d.stats.bossWins++; x += XP_RULES.bossWin; const b = d.bossBest[level] || { wins: 0, stars: 0 }; b.wins++; b.stars = Math.max(b.stars, stars || 0); d.bossBest[level] = b; }
      this.addXP(x, 'level');
    },
    heroDown() { if (!this.counts()) return; const d = this.data(); if (!d) return; d.stats.matches++; d.stats.losses++; this.check(); this.save(); },
    exam(r) {
      const d = this.data(); if (!d || !r) return; d.stats.exams++; this.mode('exam');
      let x = XP_RULES.exam; if (r.percent === 100) x += XP_RULES.examPerfect; this.addXP(x, 'exam');
    },
    reset() { const c = C(); if (!c || !c.app.profile) return false; c.app.profile.ph3 = fresh(); this.streak = 0; this.save(); return true; },
    html() {
      const d = this.data(); if (!d) return '';
      const li = levelInfo(d.xp), pct = Math.round(100 * li.cur / li.need), esc = C().esc, s = d.stats, t = d.training;
      const acc = (s.correct + s.wrong) ? Math.round(100 * s.correct / (s.correct + s.wrong)) : null;
      const modes = Object.keys(s.modes).map(k => esc(MODE_NAMES[k] || k) + ' ×' + s.modes[k]).join('، ') || 'لم تُلعب أوضاع بعد';
      return '<div class="panel ph3-xp"><h2>المستوى والرتبة</h2>' +
        '<div class="ph3-lvl"><b>المستوى ' + li.level + '</b><span>' + esc(rankOf(li.level)) + '</span></div>' +
        '<div class="ph3-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + li.need + '" aria-valuenow="' + li.cur + '" aria-label="التقدم إلى المستوى التالي"><i style="width:' + pct + '%"></i></div>' +
        '<small>' + li.cur + ' / ' + li.need + ' خبرة إلى المستوى التالي — الإجمالي ' + d.xp + '</small>' +
        '<p class="muted">الخبرة تأتي من إجابات اللعب الفردي وتحديات الزعماء وإنهاء الفصول والامتحانات فقط. الأوضاع الجماعية والتدريب لا تضيف خبرة حتى لا تختلط نتائج اللاعبين.</p></div>' +
        '<div class="panel"><h2>إحصائيات اللعب الفردي</h2><div class="progress-cards">' +
        '<div><b>' + s.matches + '</b><span>مباريات (فصول)</span></div><div><b>' + s.wins + '</b><span>فوز</span></div><div><b>' + s.losses + '</b><span>خسارة</span></div>' +
        '<div><b>' + (acc === null ? '—' : acc + '%') + '</b><span>الدقة</span></div><div><b>' + s.correct + '</b><span>صحيحة</span></div><div><b>' + s.wrong + '</b><span>خاطئة</span></div>' +
        '<div><b>' + s.bestStreak + '</b><span>أفضل سلسلة</span></div><div><b>' + s.bestScore + '</b><span>أفضل نتيجة</span></div><div><b>' + s.bossWins + '</b><span>زعماء مهزومون</span></div></div>' +
        '<p>الأوضاع التي لعبتها: ' + modes + '</p></div>' +
        '<div class="panel"><h2>إنجازات اللعب (' + Object.keys(d.ach).length + ' / ' + ACH.length + ')</h2><div class="ph3-ach">' +
        ACH.map(a => '<div class="ph3-a ' + (d.ach[a.id] ? 'on' : 'off') + '"><b>' + (d.ach[a.id] ? '🏆 ' : '🔒 ') + esc(a.n) + '</b><small>' + esc(a.d) + '</small><em>' + (d.ach[a.id] ? 'مفتوح' : 'مقفل') + '</em></div>').join('') + '</div></div>' +
        '<div class="panel"><h2>ساحة التدريب (منفصلة عن النتائج الرسمية)</h2><p>جلسات: ' + t.sessions + ' • هجمات تدريبية: ' + t.hits + ' • هجمات الدمية: ' + t.taken + ' • أسئلة تدريبية: ' + t.correct + ' صحيحة / ' + t.wrong + ' خاطئة</p></div>' +
        '<div class="panel"><h2>إدارة التقدم</h2><p class="muted">إعادة الضبط تمسح الخبرة والرتبة والإحصائيات والإنجازات لهذا الملف فقط، ولا تمسّ أسئلة أو حفظ الحملة.</p>' +
        '<button class="btn btn-outline danger" type="button" data-action="prog-reset">إعادة ضبط التقدم…</button></div>';
    }
  };
  const MODE_NAMES = { solo: 'فردي', boss: 'تحدي الزعيم', bottle: 'الزجاجة', free: 'مواجهة حرة', teams: 'قتال الفرق', exam: 'امتحان', training: 'تدريب' };
  PROG.MODE_NAMES = MODE_NAMES;

  /* ---------------- نظام قدرات الأبطال ---------------- */
  /* كل بطل: قدرة واحدة مميزة (معرّف، اسم، وصف، نوع، تكلفة طاقة، تبريد، حد استخدام لكل مباراة/فصل، مدة).
     الطاقة = طاقة اللعب الفردي الموجودة (Game.power، +17 لكل إجابة صحيحة). لا قدرة تكشف الإجابة الصحيحة. */
  const D = (kind, name, icon, desc, cost, cd, limit, o) => Object.assign({ kind, name, icon, desc, cost, cd, limit }, o || {});
  const ABIL = {
    spider: D('hint', 'حاسة العنكبوت', '🕷', 'تستبعد خيارًا خاطئًا واحدًا من أسئلة الاختيار من متعدد.', 25, 20, 4),
    black: D('rattle', 'ظل مربك', '🌑', 'تقلّل قوة هجمتي الخصم التاليتين بنسبة ٣٠٪.', 30, 40, 3, { pct: .30, n: 2, dur: 45 }),
    hulk: D('shield', 'جلد غاما', '🟢', 'درع يخفض الهجمة التالية للخصم ٥٥٪ (٣٠ ثانية).', 35, 35, 3, { pct: .55, dur: 30 }),
    goku: D('focus', 'كايوكين', '🔴', 'ضربتك التالية بعد إجابة صحيحة أقوى ٤٠٪ (٣٠ ثانية).', 40, 40, 2, { pct: .40, dur: 30 }),
    vegeta: D('focus', 'كبرياء الأمير', '🔵', 'ضربتك التالية بعد إجابة صحيحة أقوى ٤٠٪ (٣٠ ثانية).', 40, 40, 2, { pct: .40, dur: 30 }),
    thor: D('focus', 'صاعقة التركيز', '⚡', 'ضربتك التالية بعد إجابة صحيحة أقوى ٣٥٪ (٣٠ ثانية).', 35, 35, 3, { pct: .35, dur: 30 }),
    salah: D('heal', 'حكمة القائد', '🛡', 'تستعيد ١٤ نقطة صحة.', 40, 45, 2, { amt: 14 }),
    qutuz: D('shield', 'ثبات عين جالوت', '🛡', 'درع يخفض الهجمة التالية للخصم ٥٠٪ (٣٠ ثانية).', 30, 30, 3, { pct: .5, dur: 30 }),
    baybars: D('focus', 'رمية الفارس', '🏹', 'ضربتك التالية بعد إجابة صحيحة أقوى ٣٠٪ (٣٠ ثانية).', 30, 30, 3, { pct: .30, dur: 30 }),
    mehmed: D('charge', 'عزم الفاتح', '🏰', 'تضيف شحنة إلى القوة الجبارة.', 45, 50, 2),
    osman: D('time', 'صبر المؤسس', '⏳', 'تمنحك ٨ ثوانٍ إضافية للسؤال الحالي.', 15, 20, 5, { sec: 8 }),
    alparslan: D('hint', 'رماية دقيقة', '🎯', 'تستبعد خيارًا خاطئًا واحدًا من أسئلة الاختيار من متعدد.', 25, 25, 4),
    tariq: D('mercy', 'حرق السفن', '🔥', 'أول إجابة خاطئة بعد التفعيل لا تستدعي هجمة (مرة واحدة في الفصل).', 60, 90, 1),
    tashfin: D('rattle', 'كمين المرابطين', '🏜', 'تقلّل قوة هجمة الخصم التالية بنسبة ٣٥٪.', 25, 35, 3, { pct: .35, n: 1, dur: 40 }),
    ironman: D('focus', 'نظام الاستهداف', '🎛', 'ضربتك التالية بعد إجابة صحيحة أقوى ٤٠٪ (٣٠ ثانية).', 40, 40, 2, { pct: .40, dur: 30 }),
    batman: D('rattle', 'قنبلة دخان', '💨', 'تقلّل قوة هجمة الخصم التالية بنسبة ٤٠٪.', 30, 35, 3, { pct: .40, n: 1, dur: 40 }),
    superman: D('heal', 'طاقة الشمس', '☀', 'تستعيد ١٦ نقطة صحة.', 45, 50, 2, { amt: 16 }),
    venom: D('shield', 'الدرع العضوي', '🕸', 'درع يخفض الهجمة التالية للخصم ٤٥٪ (٣٠ ثانية).', 30, 30, 3, { pct: .45, dur: 30 }),
    thanos: D('charge', 'حجر القوة', '💎', 'تضيف شحنة إلى القوة الجبارة.', 50, 60, 1),
    joker: D('hint', 'خدعة الأوراق', '🃏', 'تستبعد خيارًا خاطئًا واحدًا من أسئلة الاختيار من متعدد.', 25, 25, 4),
    goblin: D('rattle', 'ضحكة مشتتة', '🎃', 'تقلّل قوة هجمتي الخصم التاليتين بنسبة ٣٠٪.', 30, 40, 3, { pct: .30, n: 2, dur: 45 }),
    doom: D('shield', 'درع الدكتاتور', '⚙', 'درع يخفض الهجمة التالية للخصم ٦٠٪ (٣٠ ثانية).', 40, 45, 2, { pct: .60, dur: 30 }),
    flash: D('time', 'وقت مبطّأ', '⚡', 'تمنحك ١٠ ثوانٍ إضافية للسؤال الحالي.', 20, 25, 5, { sec: 10 }),
    magneto: D('shield', 'مجال مغناطيسي', '🧲', 'درع يخفض الهجمة التالية للخصم ٥٠٪ (٣٠ ثانية).', 35, 35, 3, { pct: .5, dur: 30 })
  };
  const FALLBACK = D('hint', 'تركيز', '✨', 'تستبعد خيارًا خاطئًا.', 25, 25, 4);

  const AB = {
    DEFS: ABIL, st: { key: '', cd: 0, uses: 0, qid: null, usedQ: false, shield: 0, shieldT: 0, focus: 0, focusT: 0, rattle: 0, rattleT: 0, rattlePct: 0, mercy: 0, used: 0 }, busy: false, btn: null, last: 0,
    def(k) { const K = KG(); const key = k || this.heroKey(); return ABIL[key] || FALLBACK; },
    heroKey() { const K = KG(); const T = window.PH3 && window.PH3.training; if (T && T.active && T.hero) return T.hero.kind; return (K.Game.hero && K.Game.hero.kind) || K.Save.data.hero; },
    active() {
      const K = KG(); if (!K) return false; const G = K.Game;
      if (window.PH3 && window.PH3.training.active) return true;
      return G.mode === 'sp' && G.state === 'play' && (G.phase === 'soldiers' || G.phase === 'boss');
    },
    resetState() { const s = this.st; s.cd = 0; s.uses = 0; s.qid = null; s.usedQ = false; s.shield = s.focus = s.rattle = s.mercy = 0; s.shieldT = s.focusT = s.rattleT = 0; },
    key() { const K = KG(), G = K.Game; return [G.mode, G.level, G.phase, this.heroKey(), window.PH3 && window.PH3.training.active ? 'T' : ''].join('|'); },
    can() {
      const K = KG(), G = K.Game, s = this.st, d = this.def(), train = !!(window.PH3 && window.PH3.training.active);
      if (!this.active()) return { ok: false, why: 'القدرة متاحة أثناء القتال فقط.' };
      if (G.userPause || G.paused) return { ok: false, why: 'المباراة متوقفة.' };
      if (K.Combat.active || G.manualPhase) return { ok: false, why: 'انتظر انتهاء الحركة الحالية.' };
      if (s.cd > 0) return { ok: false, why: 'قيد التبريد: ' + Math.ceil(s.cd) + ' ث', cool: true };
      if (s.uses >= d.limit) return { ok: false, why: 'استُنفدت مرات القدرة في هذه المباراة (' + d.limit + ').', spent: true };
      if ((G.power || 0) < d.cost) return { ok: false, why: 'الطاقة لا تكفي (' + d.cost + ' مطلوبة).', low: true };
      if (!train && (d.kind === 'hint' || d.kind === 'time')) {
        if (G.answerLock || !G.q) return { ok: false, why: 'تُستخدم هذه القدرة أثناء السؤال.' };
        if (s.usedQ && s.qid === G.q.id) return { ok: false, why: 'استُخدمت قدرة على هذا السؤال بالفعل.' };
        if (d.kind === 'hint' && G.q.type !== 'mcq') return { ok: false, why: 'تعمل مع أسئلة الاختيار من متعدد فقط.' };
        if (d.kind === 'time' && (!G.timerOn || G.timer >= 45)) return { ok: false, why: 'لا يمكن زيادة الوقت الآن (الحد ٤٥ ث).' };
      }
      if (d.kind === 'heal' && !train && G.heroHp >= G.maxHeroHp) return { ok: false, why: 'صحتك كاملة.' };
      if (d.kind === 'charge' && !train) { try { if (K.Power.ready(K.Power.currentKind())) return { ok: false, why: 'القوة الجبارة جاهزة بالفعل.' }; } catch (e) { } }
      if (d.kind === 'shield' && s.shield) return { ok: false, why: 'الدرع فعّال بالفعل.' };
      if (d.kind === 'focus' && s.focus) return { ok: false, why: 'التركيز فعّال بالفعل.' };
      if (d.kind === 'rattle' && s.rattle > 0) return { ok: false, why: 'الإرباك فعّال بالفعل.' };
      if (d.kind === 'mercy' && s.mercy) return { ok: false, why: 'فرصة الخطأ مفعّلة بالفعل.' };
      return { ok: true };
    },
    use() {
      if (this.busy) return false; const c = this.can(); if (!c.ok) { toast(c.why); this.sync(true); return false; }
      this.busy = true;
      try {
        const K = KG(), G = K.Game, s = this.st, d = this.def(), train = !!(window.PH3 && window.PH3.training.active); let msg = '';
        switch (d.kind) {
          case 'hint': {
            const bs = [...K.UI.el.answers.querySelectorAll('[data-answer]')], el = bs.filter(b => !b.disabled && +b.dataset.answer !== G.q.c);
            if (el.length < 1 || bs.filter(b => !b.disabled).length - 1 < 2) { toast('لا يوجد خيار يمكن استبعاده.'); return false; }
            const b = el[Math.floor(Math.random() * el.length)]; b.disabled = true; b.classList.add('out'); b.setAttribute('aria-label', 'اختيار مستبعد'); G.helpUsed = G.helpUsed || {}; G.helpUsed.eliminate = true; s.usedQ = true; s.qid = G.q.id; msg = 'استُبعد اختيار خاطئ واحد.'; break;
          }
          case 'time': { const add = Math.min(d.sec, 45 - G.timer); G.timer += add; G.timerMax = Math.max(G.timerMax, G.timer); s.usedQ = true; s.qid = G.q.id; msg = 'أضيفت ' + Math.round(add) + ' ثوانٍ.'; break; }
          case 'shield': s.shield = d.pct; s.shieldT = d.dur; msg = 'الدرع فعّال: الهجمة التالية للخصم أضعف ' + Math.round(d.pct * 100) + '٪.'; break;
          case 'focus': s.focus = d.pct; s.focusT = d.dur; msg = 'التركيز فعّال: ضربتك التالية أقوى ' + Math.round(d.pct * 100) + '٪.'; break;
          case 'rattle': s.rattle = d.n; s.rattlePct = d.pct; s.rattleT = d.dur; msg = 'الخصم مرتبك: هجماته القادمة أضعف ' + Math.round(d.pct * 100) + '٪.'; break;
          case 'mercy': s.mercy = 1; msg = 'أول خطأ قادم لن يستدعي هجمة.'; break;
          case 'heal': if (train) { const h = G.hero; if (h) { h.hp = Math.min(60, (h.hp || 0) + d.amt); if (h.member) h.member.hp = h.hp; } } else { G.heroHp = Math.min(G.maxHeroHp, G.heroHp + d.amt); } msg = 'استعدت ' + d.amt + ' صحة.'; break;
          case 'charge': try { K.Power.add(K.Power.currentKind(), 1); } catch (e) { } msg = 'زادت شحنة القوة الجبارة.'; break;
        }
        G.power = clamp((G.power || 0) - d.cost, 0, 100); s.uses++; s.cd = d.cd; s.used++;
        try { K.UI.syncStatus(); } catch (e) { }
        toast(d.icon + ' ' + d.name + ' — ' + msg);
        if (!train) { PROG.data() && (PROG.data().stats.abilities++, PROG.check(), PROG.save()); }
        else if (window.PH3) window.PH3.training.abilityUsed = (window.PH3.training.abilityUsed || 0) + 1;
        this.sync(true); return true;
      } finally { this.busy = false; }
    },
    /* تعديل ميزانية الهجمات: يُستدعى من Combat.start */
    scale(kind, a, budget) {
      const K = KG(), G = K.Game, s = this.st, T = window.PH3 && window.PH3.training; let b = budget;
      const enemySide = (kind === 'enemy') || (T && T.active && a === T.dummy);
      const heroSide = (kind === 'hero') || (T && T.active && a === T.hero);
      if (enemySide && b > 0) {
        if (s.mercy && !(T && T.active)) { s.mercy = 0; b = 0; toast('🔥 فرصة الخطأ: لا هجمة هذه المرة.'); }
        if (s.shield) { b = b * (1 - s.shield); s.shield = 0; s.shieldT = 0; }
        if (s.rattle > 0) { b = b * (1 - s.rattlePct); s.rattle--; if (s.rattle <= 0) s.rattleT = 0; }
      } else if (heroSide && s.focus) { b = b * (1 + s.focus); s.focus = 0; s.focusT = 0; }
      return Math.max(0, b);
    },
    onWrong() { },
    tick(dt) {
      const K = KG(); if (!K) return; const G = K.Game, s = this.st;
      const k = this.key(); if (k !== s.key) { s.key = k; if (!(G.state === 'menu')) this.resetState(); }
      if (G.state === 'menu' || G.state === 'over' || G.state === 'report') { if (s.shield || s.focus || s.rattle || s.mercy) { s.shield = s.focus = s.rattle = s.mercy = 0; } }
      if (G.userPause || G.paused || !this.active()) return;
      if (s.cd > 0) s.cd = Math.max(0, s.cd - dt);
      for (const f of [['shield', 'shieldT'], ['focus', 'focusT'], ['rattle', 'rattleT']]) { if (s[f[1]] > 0) { s[f[1]] -= dt; if (s[f[1]] <= 0) { s[f[0]] = 0; s[f[1]] = 0; } } }
    },
    ensureBtn() {
      if (this.btn && document.body.contains(this.btn)) return this.btn;
      const u = document.getElementById('ultbtn'); if (!u || !u.parentNode) return null;
      const b = document.createElement('button'); b.id = 'abbtn'; b.type = 'button'; b.className = 'abbtn hidden'; b.innerHTML = '<span class="aic" aria-hidden="true">✨</span><span class="anm"></span><span class="ast"></span>';
      u.parentNode.insertBefore(b, u.nextSibling); b.addEventListener('click', () => this.use()); this.btn = b; return b;
    },
    sync(force) {
      const b = this.ensureBtn(); if (!b) return; const on = this.active() && !KG().Game.manualPhase; b.classList.toggle('hidden', !on); if (!on) return;
      const d = this.def(), c = this.can(), s = this.st;
      let st = c.ok ? 'جاهزة' : c.cool ? 'تبريد ' + Math.ceil(s.cd) + ' ث' : c.low ? 'طاقة ' + Math.round(KG().Game.power || 0) + '/' + d.cost : c.spent ? 'استُنفدت' : 'غير متاحة';
      const act = s.shield || s.focus || s.rattle > 0 || s.mercy ? ' • فعّالة' : '';
      const cls = 'abbtn' + (c.ok ? ' ready' : '') + (c.cool ? ' cool' : '') + (c.low ? ' low' : '');
      const txt = st + act + ' · ' + d.cost, nm = d.name, ic = d.icon;
      if (force || b._t !== txt || b._n !== nm) {
        b._t = txt; b._n = nm; b.className = cls; b.querySelector('.anm').textContent = nm; b.querySelector('.ast').textContent = txt; b.querySelector('.aic').textContent = ic;
        b.setAttribute('aria-disabled', c.ok ? 'false' : 'true');
        b.title = d.name + ' — ' + d.desc + ' (تكلفة ' + d.cost + ' طاقة، تبريد ' + d.cd + ' ث، حتى ' + d.limit + ' مرات للمباراة) — مفتاح E';
        b.setAttribute('aria-label', d.name + ': ' + d.desc + ' الحالة: ' + st);
      } else if (b.className !== cls) b.className = cls;
    }
  };

  let last = 0;
  function loop(t) {
    const dt = Math.min(.25, Math.max(0, (t - last) / 1000)); last = t;
    try { AB.tick(dt); if (!AB.last || t - AB.last > 150) { AB.last = t; AB.sync(); } } catch (e) { }
    requestAnimationFrame(loop);
  }

  function install() {
    const K = KG(); if (!K || !K.Combat || !K.Learner || AB.installed) return !!AB.installed;
    AB.installed = true;
    const oS = K.Combat.start;
    K.Combat.start = function (a, b, atk, budget, kind, done) {
      let bud = budget;
      try { if (typeof budget === 'number') bud = AB.scale(kind, a, budget); } catch (e) { bud = budget; }
      return oS.call(this, a, b, atk, bud, kind, done);
    };
    const oR = K.Learner.record;
    K.Learner.record = function (card, resp, right) { const x = oR.apply(this, arguments); try { PROG.answer(!!right); } catch (e) { } return x; };
    const G = K.Game;
    const oLC = G.levelClear; G.levelClear = function () {
      const was = this.state; const r = oLC.apply(this, arguments);
      try { if (was === 'play') { const st = (K.Save.data.stars || {})[this.level] || 0; PROG.levelClear(this.level, st, !!(window.PH3 && window.PH3.boss.active), this.score); } } catch (e) { } return r;
    };
    const oHD = G.heroDefeat; G.heroDefeat = function () { const was = this.state; const r = oHD.apply(this, arguments); try { if (was === 'play') PROG.heroDown(); } catch (e) { } return r; };
    document.addEventListener('keydown', e => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return;
      if (e.key === 'e' || e.key === 'E') { if (AB.active()) { e.preventDefault(); AB.use(); } }
    });
    requestAnimationFrame(loop);
    return true;
  }
  window.PH3_AB = AB; window.PH3_PROG = PROG; window.PH3_INSTALL_A = install;
  const iv = setInterval(() => { try { if (install()) clearInterval(iv); } catch (e) { } }, 300);
})();
