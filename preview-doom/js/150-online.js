
/* ============================================================
   بطل المعرفة 4.0 — نظام غرف اللعب الأونلاين (الواجهات + المنطق)
   يُحقَّن داخل اللعبة بعد بنك الأسئلة مباشرة. يعتمد على:
   - window.BatalNet    (src/v5-net.js)  : الاتصال الهجين بالسيرفر الثابت
   - window.__core.V3   (يُصدَّر من اللعبة): بنك الأسئلة الكامل
   - window.PH4                    : محرك الحلبة ثلاثية الأبعاد
   - window.BatalNet / BatalOnline : التواصل والتزامن
   ============================================================ */
window.BatalOnline = (function () {
  'use strict';

  /* ================= أدوات مساعدة عامة ================= */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = () => Date.now();
  const genId = (p) => (p || 'id') + '_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  const mulberry32 = (seed) => {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const seededShuffle = (arr, seed) => {
    const a = arr.slice();
    const rnd = mulberry32(seed);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const genRoomCode = () => {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)];
    return c;
  };

  /* ================= الصفوف المدعومة (نفس بنك اللعبة) ================= */
  const GRADES = [
    { key: 'p4', subject: 'الدراسات الاجتماعية', stage: 'ابتدائي', grade: 'الصف الرابع الابتدائي', sourceGrade: 'الصف الرابع الابتدائي', icon: '📚' },
    { key: 'p5', subject: 'الدراسات الاجتماعية', stage: 'ابتدائي', grade: 'الصف الخامس الابتدائي', sourceGrade: 'الصف الخامس الابتدائي', icon: '📚' },
    { key: 'p6', subject: 'الدراسات الاجتماعية', stage: 'ابتدائي', grade: 'الصف السادس الابتدائي', sourceGrade: 'الصف السادس الابتدائي', icon: '📚' },
    { key: 'm1', subject: 'الدراسات الاجتماعية', stage: 'إعدادي', grade: 'الصف الأول الإعدادي', sourceGrade: 'الصف الأول الإعدادي', icon: '🧭' },
    { key: 'm2', subject: 'الدراسات الاجتماعية', stage: 'إعدادي', grade: 'الصف الثاني الإعدادي', sourceGrade: 'الصف الثاني الإعدادي', icon: '🧭' },
    { key: 'm3', subject: 'الدراسات الاجتماعية', stage: 'إعدادي', grade: 'الصف الثالث الإعدادي', sourceGrade: 'الصف الثالث الإعدادي', icon: '🧭' },
    { key: 's1', subject: 'التاريخ', stage: 'ثانوي', grade: 'الصف الأول الثانوي', sourceGrade: 'الصف الأول الثانوي', icon: '⌛' },
    { key: 's2', subject: 'التاريخ', stage: 'ثانوي', grade: 'الصف الثاني الثانوي', sourceGrade: 'الصف الثاني الثانوي', icon: '⌛' }
  ];

  const ARENAS = [
    { id: 'classic-2d', name: 'الحلبة الكلاسيكية', desc: 'الحلبة العتيقة بمنظورها المعهود — سريعة وتعمل على أي جهاز', ico: '🏟️', tag: 'كلاسيكية 2D', qpm: true },
    { id: '3d-geonosis', name: 'ساحة الصحراء الذهبية', desc: 'ساحة صحراوية ثلاثية الأبعاد تدور فيها الكاميرا سينمائيًا', ico: '🏜️', tag: 'ثلاثية الأبعاد' },
    { id: '3d-stadium', name: 'ملعب الأبطال الكبير', desc: 'ملعب كرة قدم ضخم بمدرجاته وهتافه — أعظم حلبة في اللعبة', ico: '⚽', tag: 'ثلاثية الأبعاد' },
    { id: '3d-arena', name: 'الحلبة القديمة 3D', desc: 'حلبة المصارعة الرومانية بأعمدتها الحجرية بين الرمال', ico: '🏛️', tag: 'ثلاثية الأبعاد' }
  ];

  const HERO_ART = {
    spider:   { ico: '🕷️', c1: '#d9202c', c2: '#1d3a8f', name: 'سبايدر مان' },
    black:    { ico: '🕸️', c1: '#161a26', c2: '#3c4357', name: 'العنكبوت الأسود' },
    hulk:     { ico: '💪', c1: '#3d8f2e', c2: '#6d3eb8', name: 'هالك' },
    goku:     { ico: '🟠', c1: '#ea7a1a', c2: '#2a5db8', name: 'غوكو' },
    vegeta:   { ico: '🔵', c1: '#2447a8', c2: '#e8ecf4', name: 'فيجيتا' },
    thor:     { ico: '🔨', c1: '#2b3a55', c2: '#c2262c', name: 'ثور' },
    ironman:  { ico: '🤖', c1: '#8c1f28', c2: '#e8c15a', name: 'أيرون مان' },
    batman:   { ico: '🦇', c1: '#1c2030', c2: '#c9a227', name: 'باتمان' },
    captain:  { ico: '🛡️', c1: '#1d4ed8', c2: '#b9202f', name: 'كابتن أمريكا' },
    superman: { ico: '🦸', c1: '#1d3a9e', c2: '#d9202c', name: 'سوبرمان' },
    flash:    { ico: '⚡', c1: '#c2262c', c2: '#facc15', name: 'فلاش' },
    venom:    { ico: '😈', c1: '#0d0d1a', c2: '#4b5563', name: 'فينوم' },
    thanos:   { ico: '🧤', c1: '#3730a3', c2: '#eab308', name: 'ثانوس' },
    goblin:   { ico: '🎃', c1: '#14532d', c2: '#7e22ce', name: 'جرين جوبلين' },
    salah:    { ico: '🗡️', c1: '#065f46', c2: '#f59e0b', name: 'صلاح الدين الأيوبي' },
    qutuz:    { ico: '🦁', c1: '#881337', c2: '#fbbf24', name: 'سيف الدين قطز' },
    baybars:  { ico: '🐎', c1: '#0f766e', c2: '#facc15', name: 'الظاهر بيبرس' },
    mehmed:   { ico: '🕌', c1: '#1e3a8a', c2: '#d97706', name: 'محمد الفاتح' },
    osman:    { ico: '🌙', c1: '#173463', c2: '#e2bd55', name: 'عثمان غازي' },
    alparslan:{ ico: '🦅', c1: '#064e3b', c2: '#f59e0b', name: 'ألب أرسلان' },
    tariq:    { ico: '🌊', c1: '#78350f', c2: '#fde047', name: 'طارق بن زياد' },
    tashfin:  { ico: '🏜️', c1: '#312e81', c2: '#eab308', name: 'يوسف بن تاشفين' }
  };
  const PLAYER_COLORS = ['#34d399', '#fb7185', '#60a5fa', '#fbbf24', '#c084fc', '#2dd4bf', '#f97316', '#a3e635'];

  function heroArt(key) {
    return HERO_ART[key] || { ico: '🛡️', c1: '#334155', c2: '#64748b', name: key };
  }
  function heroList() {
    // كل الأبطال والقادة المدعومين في المحرك (بدون أشرار الزعماء والتنين)
    const keys = ['spider', 'black', 'hulk', 'thor', 'ironman', 'batman', 'captain', 'superman', 'flash', 'venom', 'thanos', 'goblin', 'salah', 'qutuz', 'baybars', 'mehmed', 'osman', 'alparslan', 'tariq', 'tashfin', 'goku', 'vegeta'];
    return keys.map((k) => ({ id: k, ...heroArt(k) }));
  }
  function heroName(key) {
    const kg = window.KnowledgeGame;
    try {
      if (kg && kg.HUM && kg.HUM[key] && kg.HUM[key].name) return kg.HUM[key].name;
      if (kg && kg.HISTORY && kg.HISTORY[key] && kg.HISTORY[key].name) return kg.HISTORY[key].name;
    } catch (e) {}
    return heroArt(key).name;
  }

  /* ================= الهوية المحلية ================= */
  const ID_KEY = 'batal-v5-identity';
  const loadIdentity = () => {
    try {
      const d = JSON.parse(localStorage.getItem(ID_KEY) || '{}');
      if (d && typeof d === 'object') return { name: d.name || '', hero: d.hero || 'spider', color: d.color || PLAYER_COLORS[0] };
    } catch (e) {}
    return { name: '', hero: 'spider', color: PLAYER_COLORS[0] };
  };
  const saveIdentity = (id) => { try { localStorage.setItem(ID_KEY, JSON.stringify(id)); } catch (e) {} };

  /* ================= بنك الأسئلة من نطاق الغرفة ================= */
  const getV3 = () => (window.__core && window.__core.V3) ? window.__core.V3 : { questions: [] };
  const lessonKeyOf = (q) => q.lessonId || q.lesson;
  function unitsForGrade(gradeSource) {
    const map = new Map();
    for (const q of (getV3().questions || [])) {
      if (q.grade !== gradeSource) continue;
      const uid = q.unitId || 'unit-unknown';
      if (!map.has(uid)) map.set(uid, { id: uid, title: q.unit || 'وحدة', lessons: new Map() });
      const u = map.get(uid);
      const lid = lessonKeyOf(q) || 'lesson-unknown';
      if (!u.lessons.has(lid)) u.lessons.set(lid, { id: lid, title: q.lesson || 'درس', count: 0 });
      u.lessons.get(lid).count++;
    }
    return [...map.values()].map((u) => ({ id: u.id, title: u.title, lessons: [...u.lessons.values()] }));
  }
  function poolForRoom(state) {
    const src = (getV3().questions || []).filter((q) => q.grade === state.gradeSource && (q.type || 'mcq') === 'mcq');
    const allowed = Array.isArray(state.lessonIds) && state.lessonIds.length ? new Set(state.lessonIds) : null;
    const picked = allowed ? src.filter((q) => allowed.has(lessonKeyOf(q))) : src;
    return seededShuffle(picked, state.matchSeed || 1);
  }
  function cardsForRoom(state) {
    return poolForRoom(state).map((q, i) => ({
      id: i, uid: q.id || ('q' + i), num: i + 1, type: 'mcq',
      q: q.prompt, a: Array.isArray(q.options) ? q.options.slice() : [],
      c: q.answerKey, e: q.explanation || '', u: q.unit || '',
      lesson: q.lesson || '', unitId: q.unitId || '', lessonId: q.lessonId || '', g: q.grade || '', sub: q.subject || ''
    })).filter((c) => c.a.length >= 2 && typeof c.c === 'number');
  }

  /* ================= الحالة العامة للنظام ================= */
  let IDENTITY = loadIdentity();
  const S = {
    view: null,            // الشاشة الحالية: online-hub | online-create | online-join | online-lobby | online-result | online-spectate
    WIZ: null,             // حالة معالج إنشاء الغرفة
    room: null,            // { code, state } الغرفة الحالية
    joinPrefill: '',
    match: null,           // سياق المباراة الجارية
    heartbeatTimer: null,
    matchTickTimer: null,
    watchdogLast: 0,
    lastEventAt: 0,
    spectator: false,
    forfeited: new Set()
  };
  const App = () => (window.__core && window.__core.app) ? window.__core.app : null;
  const net = () => window.BatalNet;
  const myPeerId = () => net().peerId;
  const isHost = () => !!(S.room && S.room.state && S.room.state.hostPeerId === myPeerId());
  const meInRoster = () => (S.room && S.room.state && (S.room.state.players || []).find((p) => p.peerId === myPeerId())) || null;
  const matchPlayerIndex = () => (S.match && S.match.players ? S.match.players.findIndex((p) => p.peerId === myPeerId()) : -1);

  const toast = (t) => { try { window.KnowledgeGame.UI.toast(t); } catch (e) { console.log('[toast]', t); } };
  const announce = (t) => { try { window.KnowledgeGame.UI.announce(t); } catch (e) {} };

  function v5Content(html) {
    const el = document.getElementById('v3-content');
    if (el) el.innerHTML = html;
    const wrap = document.getElementById('wrap');
    if (wrap) wrap.style.display = 'none';
    const appEl = document.getElementById('v3-app');
    if (appEl) appEl.classList.remove('v3-hidden');
    document.body.classList.remove('ph4-on');
  }
  function showView(name) {
    S.view = name;
    const app = App();
    if (app) app.screen = name;
    hideMatchHud();
    document.body.classList.remove('v5-spectating-turn', 'online-2d-match');
    window.scrollTo(0, 0);
  }
  function hudEl() {
    let el = document.getElementById('v5OnlineHud');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v5OnlineHud';
      document.body.appendChild(el);
    }
    return el;
  }
  function showHud(inner) { const el = hudEl(); el.innerHTML = inner; el.classList.add('on'); }
  function hideMatchHud() { const el = document.getElementById('v5OnlineHud'); if (el) el.classList.remove('on'); }
  function refreshHud() {
    const m = S.match, r = S.room;
    if (!m || !r) { hideMatchHud(); return; }
    const me = m.players[matchPlayerIndex()];
    const meLabel = me ? esc(me.name) : 'مشاهد';
    const arenaName = (ARENAS.find((a) => a.id === m.arenaId) || {}).name || '';
    showHud(
      '<span>🏛️ ' + esc(arenaName) + '</span>' +
      '<span>•</span><span>غرفة <b>' + esc(r.code) + '</b></span>' +
      '<span>•</span><span>' + meLabel + '</span>' +
      '<span class="v5-hud-spacer"></span>' +
      '<button class="mini-emo" data-v5="hud-react" data-emoji="🔥" title="حماس">🔥</button>' +
      '<button class="mini-emo" data-v5="hud-react" data-emoji="👏">👏</button>' +
      '<button class="mini-emo" data-v5="hud-react" data-emoji="😱">😱</button>' +
      '<button class="mini-emo" data-v5="hud-react" data-emoji="💪">💪</button>' +
      '<button class="mini-emo" data-v5="hud-forfeit" title="الانسحاب من المباراة" style="border-color:#fb7185;color:#fecaca">🏳️</button>'
    );
  }

  /* ================= شريط علوي خاص بالشاشات الأونلاين ================= */
  function v5Top(title) {
    return (
      '<div class="v3-top"><button class="back-btn" data-v5="back" aria-label="رجوع">‹ <span>رجوع</span></button>' +
      '<div class="top-title">' + esc(title || 'الأونلاين مع الأصدقاء') + '</div>' +
      '<div class="top-mark">بطل المعرفة <b>4.0</b></div></div>'
    );
  }
  const netStatusHTML = () => {
    const st = net().getStatus();
    return (
      '<div class="v5-net-pill" id="v5NetPill"><span class="v5-dot ' + (st.connected ? '' : 'connecting') + '"></span><span>' + esc(st.label) + '</span></div>'
    );
  };

  /* ================= شاشة البوابة الرئيسية للأونلاين ================= */
  function renderOnlineHub() {
    showView('online-hub');
    v5Content(
      v5Top('الأونلاين مع الأصدقاء') +
      '<main class="page-wrap"><div class="section-intro"><span class="kicker">🛜 غرف لعب مباشرة</span>' +
      '<h1>العب مع أصحابك في نفس الوقت</h1>' +
      '<p>أنشئ غرفة، اختر الصف والدروس والحلبة، ثم ابعث الرابط لأصحابك — كل واحد يجاوب من جهازه، واللي يجاوب صح يضرب!</p></div>' +
      netStatusHTML() +
      '<div class="v5-portals-grid" style="margin-top:16px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">' +
        '<button class="v5-portal-card online-main" data-v5="open-create"><span class="v5-portal-ico">👑</span><strong>أنشئ غرفة جديدة</strong><small>تختار أنت: الصف والوحدات والدروس، الحلبة، عدد اللاعبين، ونمط القتال.</small><span class="v5-portal-cta">ابدأ إنشاء الغرفة ←</span></button>' +
        '<button class="v5-portal-card" data-v5="open-join"><span class="v5-portal-ico">🔗</span><strong>عندي رابط غرفة</strong><small>ادخل بكود الغرفة أو الرابط الذي أرسله لك صديقك.</small><span class="v5-portal-cta">ادخل الغرفة ←</span></button>' +
      '</div>' +
      '<div class="panel" style="margin-top:16px"><h2>كيف تلعب؟</h2><ol class="ph3-rules">' +
        '<li>المضيف يختار الصف والدروس والحلبة وعدد اللاعبين والشخصيات.</li>' +
        '<li>المضيف يأخذ رابط الغرفة ويبعته لأصحابه (واتساب أو أي وسيلة).</li>' +
        '<li>كل لاعب يدخل الرابط، يختار شخصيته، ويدوس «أنا جاهز».</li>' +
        '<li>لما يجهز الجميع، يظهر زر «ابدأ المباراة» عند المضيف — وتدخلون الحلبة كلكم في نفس اللحظة!</li>' +
      '</ol></div>' +
      '<div class="button-row">' + backToDashboardBtn() + '</div>' +
      '</main>'
    );
  }
  const backToDashboardBtn = () =>
    '<button class="btn btn-outline" data-v5="to-dashboard">رجوع</button>';

  /* ================= معالج إنشاء الغرفة ================= */
  const WIZ_STEPS = ['النطاق الدراسي', 'الحلبة والنمط', 'عدد اللاعبين', 'أنا وشخصيتي', 'المراجعة والإنشاء'];

  function chosenIds() { const a = App(); if (!a || !a.gradeKey || !window.__core.chosenSet) return null; const set = window.__core.chosenSet(); const total = window.__core.getLessons().length; return set.size && set.size < total ? [...set] : null; }
  function withGrade(source, fn) {
    const g = GRADES.find((x) => x.sourceGrade === source || x.key === source);
    if (!g || (getV3().questions || []).some((q) => q.grade === g.sourceGrade) || !window.__core.ensureGrade) return false;
    window.__core.ensureGrade(g.key).then(() => { if ((getV3().questions || []).some((q) => q.grade === g.sourceGrade)) fn(); else toast('تعذر تحميل أسئلة الصف — اتأكد من الإنترنت.'); });
    return true;
  }
  function defaultWiz() {
    const id = IDENTITY;
    return {
      step: 0,
      gradeKey: (App() && App().gradeKey) || 'p4',
      lessonIds: chosenIds(),      // null = كل دروس الصف
      arenaId: '3d-geonosis',
      style: 'classic',
      mode: 'free',
      maxPlayers: 4,
      name: id.name || '',
      hero: id.hero || 'spider',
      color: id.color || PLAYER_COLORS[0],
      editRoom: false
    };
  }
  function wizGrade() { return GRADES.find((g) => g.key === S.WIZ.gradeKey) || GRADES[0]; }
  function wizScopeCount() {
    const g = wizGrade();
    const src = (getV3().questions || []).filter((q) => q.grade === g.sourceGrade);
    if (!S.WIZ.lessonIds) return src.length;
    const set = new Set(S.WIZ.lessonIds);
    return src.filter((q) => set.has(lessonKeyOf(q))).length;
  }
  function stepsBarHTML(step) {
    return '<div class="v5-steps-bar">' + WIZ_STEPS.map((t, i) =>
      '<div class="v5-step-pill ' + (i < step ? 'done' : i === step ? 'active' : '') + '"><span class="v5-step-num">' + (i < step ? '✓' : (i + 1)) + '</span><span>' + esc(t) + '</span></div>'
    ).join('') + '</div>';
  }
  function renderWiz() {
    if (!S.WIZ) S.WIZ = defaultWiz();
    showView('online-create');
    const w = S.WIZ;
    const editMode = !!w.editRoom;
    let body = '';
    if (w.step === 0) body = wizStepScope();
    else if (w.step === 1) body = wizStepArena();
    else if (w.step === 2) body = wizStepPlayers();
    else if (w.step === 3) body = wizStepMe();
    else body = wizStepReview();
    v5Content(
      v5Top(editMode ? 'تعديل إعدادات الغرفة' : 'إنشاء غرفة أونلاين') +
      '<main class="page-wrap">' +
      stepsBarHTML(w.step) +
      '<div class="panel">' + body + '</div>' +
      '<div class="button-row" style="justify-content:space-between">' +
        (w.step > 0 ? '<button class="btn btn-outline" data-v5="wiz-prev">‹ السابق</button>' : '<span></span>') +
        (w.step < WIZ_STEPS.length - 1
          ? '<button class="btn btn-gold btn-large" data-v5="wiz-next">التالي: ' + esc(WIZ_STEPS[w.step + 1]) + ' ←</button>'
          : (editMode
              ? '<button class="btn btn-gold btn-large" data-v5="wiz-save-room">💾 حفظ التعديلات ونشرها للغرفة</button>'
              : '<button class="btn btn-gold btn-large" data-v5="wiz-create-room">🚀 أنشئ الغرفة واحصل على الرابط</button>')) +
      '</div>' +
      (editMode ? '<p class="muted" style="text-align:center">تعديلك سيظهر فورًا لكل الموجودين في الغرفة (اللاعبون يحتفظون بأماكنهم).</p>' : '') +
      '</main>'
    );
    wizAfterRender();
  }

  /* -------- الخطوة 1: اختيار الصف والوحدات والدروس -------- */
  function wizStepScope() {
    const w = S.WIZ;
    const g = wizGrade();
    const units = unitsForGrade(g.sourceGrade);
    const totalCount = (getV3().questions || []).filter((q) => q.grade === g.sourceGrade).length;
    const scopeCount = wizScopeCount();
    const allSelected = !w.lessonIds;

    const gradePills = GRADES.map((gr) =>
      '<button type="button" class="v5-grade-pill ' + (gr.key === w.gradeKey ? 'on' : '') + '" data-v5="wiz-grade" data-grade="' + gr.key + '">' +
        '<strong>' + esc(gr.grade) + '</strong><small>' + esc(gr.subject) + ' — ' + esc(gr.stage) + '</small></button>'
    ).join('');

    const unitBlocks = units.map((u) => {
      const unitAll = !w.lessonIds || u.lessons.every((l) => w.lessonIds.includes(l.id));
      const unitSome = !w.lessonIds ? false : u.lessons.some((l) => w.lessonIds.includes(l.id));
      const unitQ = u.lessons.reduce((n, l) => n + l.count, 0);
      return (
        '<section class="unit-block" style="margin-top:10px"><label class="unit-check"><input type="checkbox" data-v5-change="wiz-unit" data-unit="' + esc(u.id) + '" ' + (unitAll ? 'checked' : '') + '>' +
          '<span>الوحدة</span><strong>' + esc(u.title) + '</strong><small>' + unitQ + ' سؤال</small></label>' +
          '<div class="unit-lessons">' + u.lessons.map((l) => {
            const checked = allSelected || (w.lessonIds || []).includes(l.id);
            return '<label class="lesson-check"><input type="checkbox" data-v5-change="wiz-lesson" data-lesson="' + esc(l.id) + '" ' + (checked ? 'checked' : '') + '><span>' + esc(l.title) + '</span><small>' + l.count + '</small></label>';
          }).join('') + '</div></section>'
      );
    }).join('');

    return (
      '<span class="kicker">الدرس اللي هتتلعب عليه المباراة</span>' +
      '<h1 style="margin:10px 0 2px">اختر الصف ثم الدروس</h1>' +
      '<p class="muted">الأسئلة ستخرج من الدروس المحددة فقط في كل الأجهزة.</p>' +
      '<label style="display:block;margin:8px 0 4px;font-weight:800">الصف</label>' +
      '<div class="v5-grade-pills">' + gradePills + '</div>' +
      '<div class="selection-summary"><strong>' + scopeCount.toLocaleString('ar-EG') + ' سؤالًا في النطاق</strong><span>من أصل ' + totalCount.toLocaleString('ar-EG') + ' — ' + esc(g.grade) + '</span>' +
        '<button class="text-btn" data-v5="wiz-all">تحديد كل الدروس</button>' +
        '<button class="text-btn" data-v5="wiz-none">مسح التحديد</button></div>' +
      '<div class="units-list">' + (unitBlocks || '<div class="empty-box">لا يوجد بنك أسئلة لهذا الصف.</div>') + '</div>'
    );
  }

  /* -------- الخطوة 2: الحلبة والنمط -------- */
  function wizStepArena() {
    const w = S.WIZ;
    const g = wizGrade();
    const arenaCards = ARENAS.map((a) =>
      '<button type="button" class="v5-arena-card ' + (a.id === w.arenaId ? 'on' : '') + '" data-v5="wiz-arena" data-arena="' + a.id + '">' +
        '<span class="ar-tag">' + esc(a.tag) + '</span><span class="ar-ico">' + a.ico + '</span>' +
        '<strong>' + esc(a.name) + '</strong><small>' + esc(a.desc) + '</small></button>'
    ).join('');

    const styleCard = (id, icon, title, desc) =>
      '<button type="button" class="choice-card ' + (w.style === id ? 'social' : 'original') + '" data-v5="wiz-style" data-style="' + id + '" style="text-align:start">' +
        '<span class="card-icon">' + icon + '</span><strong>' + esc(title) + '</strong><span>' + esc(desc) + '</span>' +
        '<i>' + (w.style === id ? '✓ المختار' : 'اضغط للاختيار') + '</i></button>';
    const modeCard = (id, icon, title, desc) =>
      '<button type="button" class="choice-card ' + (w.mode === id ? 'social' : 'original') + '" data-v5="wiz-mode" data-mode="' + id + '" style="text-align:start">' +
        '<span class="card-icon">' + icon + '</span><strong>' + esc(title) + '</strong><span>' + esc(desc) + '</span>' +
        '<i>' + (w.mode === id ? '✓ المختار' : 'اضغط للاختيار') + '</i></button>';

    return (
      '<span class="kicker">الحلبة اللي هتتقاتلوا فيها</span>' +
      '<h1 style="margin:10px 0 4px">اختر الحلبة</h1>' +
      '<p class="muted">الحلبة يحددها منشئ الغرفة — وكل اللاعبين سيدخلونها معًا عند بدء المباراة.</p>' +
      '<div class="v5-arena-grid">' + arenaCards + '</div>' +
      '<h2 style="margin-top:18px">أسلوب القتال</h2>' +
      '<div class="choice-grid">' +
        styleCard('classic', '🛡️', 'المواجهة التقليدية', 'سؤال للمهاجم وسؤال للمدافع، ونتيجة الجولة تُحسم من إجابتي الطرفين.') +
        styleCard('direct', '⚔️', 'الهجوم المباشر', 'سؤال واحد للمهاجم فقط: صح = هجوم، خطأ = ارتداد فوري.') +
      '</div>' +
      '<h2 style="margin-top:18px">نمط المواجهة</h2>' +
      '<div class="choice-grid">' +
        modeCard('free', '🔥', 'معركة حرة — الجميع ضد الجميع', 'كل لاعب خصمه هو اللي يختاره، والأخير الصامد يفوز.') +
        modeCard('teams', '🤝', 'فريقان', 'اللاعبون يتوزعون فريقين بالتناوب حسب ترتيب الانضمام، ويفوز الفريق الصامد.') +
      '</div>' +
      '<p class="muted" style="margin-top:10px">📌 الأسئلة من نطاق: ' + esc(g.grade) + ' — ' + wizScopeCount().toLocaleString('ar-EG') + ' سؤالًا.</p>'
    );
  }

  /* -------- الخطوة 3: عدد اللاعبين -------- */
  function wizStepPlayers() {
    const w = S.WIZ;
    const opts = [2, 3, 4, 5, 6, 7, 8].map((n) =>
      '<button type="button" class="v5-grade-pill ' + (w.maxPlayers === n ? 'on' : '') + '" data-v5="wiz-maxp" data-n="' + n + '" style="align-items:center;text-align:center;min-width:92px"><strong style="font-size:22px">' + n + '</strong><small>' + (n === 2 ? 'لاعبان' : n + ' لاعبين') + '</small></button>'
    ).join('');
    return (
      '<span class="kicker">كم لاعبًا في الغرفة؟</span>' +
      '<h1 style="margin:10px 0 4px">اختر عدد اللاعبين</h1>' +
      '<p class="muted">الحد الأقصى للغرفة. يمكن البدء بأقل عدد ما دام الجميع جاهزًا.</p>' +
      '<div class="v5-grade-pills" style="grid-template-columns:repeat(auto-fill,minmax(92px,1fr))">' + opts + '</div>' +
      '<div class="panel" style="background:var(--v5-glass);margin-top:14px"><b>قواعد الغرفة:</b><ul class="ph3-rules" style="margin:8px 0 0"><li>كل لاعب يدخل من جهازه ويختار شخصيته ويدوس «أنا جاهز».</li><li>لا تبدأ المباراة إلا بعد أن يجهز <b>كل</b> الموجودين في الغرفة.</li><li>المضيف هو صاحب الزر «ابدأ المباراة».</li></ul></div>'
    );
  }

  /* -------- الخطوة 4: أنا وشخصيتي -------- */
  function heroGridHTML(selected, action, extraAttr) {
    return '<div class="v5-hero-grid">' + heroList().map((h) =>
      '<button type="button" class="v5-hero-card ' + (h.id === selected ? 'on' : '') + '" data-v5="' + action + '" data-hero="' + h.id + '" ' + (extraAttr || '') + '>' +
        '<span class="v5-hero-avatar" style="background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</span>' +
        '<b>' + esc(heroName(h.id)) + '</b><small>' + (selected === h.id ? '✓ شخصيتك' : 'اختيار') + '</small></button>'
    ).join('') + '</div>';
  }
  function wizStepMe() {
    const w = S.WIZ;
    return (
      '<span class="kicker">أنت وشخصيتك</span>' +
      '<h1 style="margin:10px 0 4px">من أنت في المعركة؟</h1>' +
      '<label style="display:block;margin:12px 0 4px;font-weight:800">اسمك (يظهر لأصحابك في الغرفة)</label>' +
      '<input id="v5WizName" type="text" maxlength="18" placeholder="اكتب اسمك" value="' + esc(w.name) + '" style="width:100%">' +
      '<label style="display:block;margin:14px 0 6px;font-weight:800">شخصيتك</label>' +
      heroGridHTML(w.hero, 'wiz-hero') +
      '<p class="muted" style="margin-top:10px">يمكن لكل لاعب في الغرفة اختيار أي شخصية — ولا مشكلة لو اختار اثنان نفس البطل.</p>'
    );
  }

  /* -------- الخطوة 5: المراجعة -------- */
  function wizStepReview() {
    const w = S.WIZ, g = wizGrade();
    const arena = ARENAS.find((a) => a.id === w.arenaId) || ARENAS[0];
    const h = heroArt(w.hero);
    const scopeTxt = w.lessonIds ? (w.lessonIds.length + ' درسًا محددًا') : 'كل دروس الصف';
    return (
      '<span class="kicker">آخر خطوة قبل الانطلاق</span>' +
      '<h1 style="margin:10px 0 8px">مراجعة الغرفة</h1>' +
      '<div class="result-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));text-align:center;gap:10px">' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">' + esc(g.grade) + '</b><small>الصف</small></div>' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">' + esc(scopeTxt) + '</b><small>النطاق (' + wizScopeCount().toLocaleString('ar-EG') + ' سؤال)</small></div>' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">' + arena.ico + ' ' + esc(arena.name) + '</b><small>الحلبة</small></div>' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">' + (w.style === 'direct' ? '⚔️ مباشر' : '🛡️ تقليدي') + '</b><small>أسلوب القتال</small></div>' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">' + (w.mode === 'teams' ? '🤝 فريقان' : '🔥 معركة حرة') + '</b><small>النمط</small></div>' +
        '<div class="panel" style="margin:0"><b style="font-size:20px">👥 ' + w.maxPlayers + '</b><small>الحد الأقصى</small></div>' +
      '</div>' +
      '<div class="panel" style="margin-top:14px;display:flex;align-items:center;gap:14px"><span class="v5-hero-avatar" style="width:64px;height:64px;font-size:32px;background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</span><div><b style="font-size:18px">' + esc(w.name || 'أنت') + '</b><div class="muted">' + esc(heroName(w.hero)) + ' — صاحب الغرفة (المضيف)</div></div></div>' +
      '<div class="notice" style="margin-top:8px">بعد الإنشاء ستحصل على <b>رابط الغرفة</b> وكود 6 أحرف — ابعته لأصحابك وهم هيدخلوا مباشرة.</div>'
    );
  }

  function wizAfterRender() {
    const w = S.WIZ;
    if (w.step === 3) {
      const inp = document.getElementById('v5WizName');
      if (inp) inp.addEventListener('input', () => { w.name = inp.value; });
    }
  }

  /* ================= إنشاء الغرفة والانضمام إليها ================= */
  function snapshotPlayersForMatch(state) {
    return (state.players || []).map((p) => ({ peerId: p.peerId, name: p.name, hero: p.hero, color: p.color, team: state.mode === 'teams' ? (p.team | 0) : -1 }));
  }
  function assignTeams(players) {
    let t = 0;
    // التوزيع بالتناوب حسب ترتيب الانضمام للعدل
    return players.map((p) => ({ ...p, team: (t++) % 2 }));
  }

  function createRoomFromWizard() {
    const w = S.WIZ;
    const name = String(w.name || '').trim() || 'المضيف';
    IDENTITY = { name, hero: w.hero, color: w.color };
    saveIdentity(IDENTITY);
    const g = wizGrade();
    const code = genRoomCode();
    const state = {
      v: 5, code,
      status: 'lobby',
      hostPeerId: myPeerId(),
      hostName: name,
      gradeKey: g.key, gradeSource: g.sourceGrade, gradeName: g.grade, subject: g.subject,
      lessonIds: w.lessonIds ? w.lessonIds.slice() : null,
      arenaId: w.arenaId, style: w.style, mode: w.mode, maxPlayers: w.maxPlayers,
      players: [{ peerId: myPeerId(), name, hero: w.hero, color: w.color, ready: true, team: 0, joinedAt: now() }],
      matchId: null, matchSeed: null, matchPlayers: null, report: null,
      createdAt: now(), updatedAt: now()
    };
    S.room = { code, state };
    net().subscribeRoom(code, onRoomMessage);
    publishRoomState();
    startHeartbeat();
    renderLobby();
    announce('تم إنشاء الغرفة. شارك الرابط مع أصحابك.');
  }

  function publishRoomState() {
    const r = S.room; if (!r) return;
    r.state.updatedAt = now();
    net().publishState(r.code, r.state);
  }

  function onRoomMessage(channel, payload) {
    if (!S.room || !payload) return;
    if (channel === 'state') { handleStateMessage(payload); return; }
    if (channel === 'events') { handleEventMessage(payload); return; }
  }

  function handleStateMessage(state) {
    const r = S.room;
    if (!r || state.code !== r.code) return;
    // المضيف هو صاحب الحالة المعتمدة؛ تجاهل أي نسخة غير مضيفة
    if (r.state.hostPeerId && state.hostPeerId !== r.state.hostPeerId) return;
    if (!isHost()) {
      // الضيف: تبنَّ حالة المضيف
      r.state = state;
      lastProgressTouch();
      if (state.status === 'match' && state.matchId && state.matchId !== (S.match && S.match.matchId)) {
        try { console.debug('[BatalOnline v5] match begins via retained state', state.matchId); } catch (e) {}
        startOnlineMatch(state, /*fromRemote*/ true);
        return;
      }
      if (S.view === 'online-result' && state.status === 'lobby') { renderLobby(); return; }
      if (S.view === 'online-lobby' || S.view === 'online-result' || S.view === 'online-spectate') renderLobby();
      else if (state.status === 'finished' && state.report) showResultScreen(state.report, /*fromRemote*/ true);
    } else {
      // المضيف: حدث خارجي (لا ننشر حالات متعارضة)؛ فقط نتجاهل
      r.state = state;
    }
  }

  function handleEventMessage(ev) {
    if (!ev || typeof ev !== 'object') return;
    try { console.debug('[BatalOnline v5] event', ev.type, ev.matchId || ''); } catch (e) {}
    lastProgressTouch();
    const r = S.room;
    const type = ev.type;

    if (type === 'ROOM_CLOSED') {
      const mine = ev.byPeerId === myPeerId();
      exitToHome(mine ? '' : 'أغلق المضيف الغرفة.');
      return;
    }
    if (type === 'MATCH_REACTION') { flyReaction(ev.emoji, ev.name || 'لاعب'); return; }
    if (type === 'MATCH_CHAT') { appendLobbyOrMatchChat(ev.name || 'لاعب', ev.text || ''); return; }
    if (type === 'HOST_HEARTBEAT') { r._lastHeartbeat = now(); updateHostHealthUI(); return; }
    if (type === 'HOST_MSG' && ev.toPeerId === myPeerId()) {
      if (ev.kind === 'room-full') { toast('الغرفة ممتلئة! لا يمكنك الانضمام الآن.'); exitToHome('الغرفة ممتلئة'); }
      else if (ev.kind === 'match-started') { toast('المباراة بدأت بالفعل — انتظر الجولة القادمة.'); exitToHome('بدأت المباراة بالفعل'); }
      else toast(ev.text || 'رسالة من المضيف');
      return;
    }

    // أحداث خاصة بالمضيف (الانضمام/الجاهزية/الأبطال)
    if (type === 'JOIN_REQ' && isHost()) {
      const st = r.state;
      if (st.status !== 'lobby') { sendHostMsg(ev.peerId, 'match-started', 'المباراة بدأت بالفعل — انتظر الجولة القادمة.'); return; }
      if ((st.players || []).some((p) => p.peerId === ev.peerId)) { st.players = st.players.map((p) => p.peerId === ev.peerId ? { ...p, name: ev.name || p.name, hero: ev.hero || p.hero } : p); }
      else {
        if ((st.players || []).length >= (st.maxPlayers || 8)) { sendHostMsg(ev.peerId, 'room-full', 'الغرفة ممتلئة!'); return; }
        const idx = (st.players || []).length;
        st.players.push({ peerId: ev.peerId, name: ev.name || 'لاعب', hero: ev.hero || 'spider', color: PLAYER_COLORS[idx % PLAYER_COLORS.length], ready: false, team: idx % 2, joinedAt: now() });
      }
      if (st.mode === 'teams') st.players = st.players.map((p, i) => ({ ...p, team: i % 2 }));
      publishRoomState();
      if (S.view === 'online-lobby') renderLobby();
      return;
    }
    if ((type === 'READY_TOGGLE' || type === 'PICK_HERO' || type === 'SET_NAME') && isHost() && r.state.status === 'lobby') {
      r.state.players = (r.state.players || []).map((p) => {
        if (p.peerId !== ev.peerId) return p;
        if (type === 'READY_TOGGLE') return { ...p, ready: !p.ready };
        if (type === 'PICK_HERO') return { ...p, hero: ev.hero || p.hero };
        if (type === 'SET_NAME') return { ...p, name: String(ev.name || p.name).slice(0, 18) };
        return p;
      });
      publishRoomState();
      if (S.view === 'online-lobby') renderLobby();
      return;
    }
    if (type === 'LEAVE_ROOM' && isHost()) {
      r.state.players = (r.state.players || []).filter((p) => p.peerId !== ev.peerId);
      if (r.state.mode === 'teams') r.state.players = r.state.players.map((p, i) => ({ ...p, team: i % 2 }));
      publishRoomState();
      if (S.view === 'online-lobby') renderLobby();
      return;
    }
    if (type === 'FORCE_CLOSE' && !isHost()) {
      // المضيف غير متصل — أي لاعب يستطيع تفكيك الغرفة
      exitToHome('أُغلقت الغرفة (المضيف غير متصل).');
      return;
    }

    // أحداث المباراة
    if (!S.match || ev.matchId !== S.match.matchId) {
      if (type === 'MATCH_BEGIN_NOTICE' && ev.matchId) { /* يُعالج عبر الحالة */ }
      return;
    }
    if (type === 'MATCH_SYNC') { queueAuthoritySync(ev); return; }
    if (type === 'MATCH_FORFEIT') { applyForfeit(ev.peerId); return; }
    if (type === 'MATCH_PICK') { applyRemotePick(ev); return; }
    if (type === 'MATCH_ANSWER') { applyRemoteAnswer(ev); return; }
  }

  function sendHostMsg(toPeerId, kind, text) {
    net().publishEvent(S.room.code, { type: 'HOST_MSG', toPeerId, kind, text });
  }

  function startHeartbeat() {
    stopHeartbeat();
    const beat = () => {
      if (!S.room) return;
      if (isHost()) net().publishEvent(S.room.code, { type: 'HOST_HEARTBEAT', hostPeerId: myPeerId() });
      updateHostHealthUI();
    };
    beat();
    S.heartbeatTimer = setInterval(beat, 8000);
  }
  function stopHeartbeat() { if (S.heartbeatTimer) { clearInterval(S.heartbeatTimer); S.heartbeatTimer = null; } }

  function hostHealthInfo() {
    const r = S.room;
    if (!r) return { ok: true, label: '' };
    const last = r._lastHeartbeat || r.state.updatedAt || now();
    const age = now() - last;
    if (isHost()) return { ok: true, label: 'أنت المضيف — الغرفة منشورة' };
    if (age < 26000) return { ok: true, label: 'المضيف متصل الآن' };
    return { ok: false, label: 'يبدو أن المضيف غير متصل منذ فترة' };
  }
  function updateHostHealthUI() {
    const el = document.getElementById('v5HostHealth');
    if (!el || S.view !== 'online-lobby') return;
    const h = hostHealthInfo();
    el.innerHTML = (h.ok ? '🟢 ' : '🔴 ') + esc(h.label);
    el.className = 'v5-net-pill ' + (h.ok ? '' : 'v5-host-down');
    const force = document.getElementById('v5ForceClose');
    if (force) force.style.display = h.ok ? 'none' : '';
  }

  /* ================= رابط المشاركة ================= */
  function roomInviteLink(code) {
    try {
      const clean = (location.pathname || '/').replace(/\/room\/[A-Za-z0-9_-]+\/?$/, '/').replace(/index\.html$/, '');
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return location.origin + clean + (clean.endsWith('/') ? '' : '/') + '?room=' + encodeURIComponent(code);
      }
    } catch (e) {}
    return '?room=' + code;
  }
  function roomInviteText(code) {
    const st = S.room ? S.room.state : null;
    const grade = st ? st.gradeName : '';
    return '🎮 تحدّاك في بطل المعرفة! انضم لغرفتي (' + code + ')' + (grade ? ' — ' + grade : '') + ': ' + roomInviteLink(code);
  }

  /* ================= شاشة غرفة الانتظار (اللوبي) ================= */
  function renderLobby() {
    if (!S.room) { renderOnlineHub(); return; }
    const st = S.room.state;
    showView('online-lobby');
    stopMatchTick();

    if (st.status === 'match' && st.matchId && !(S.match && S.match.matchId === st.matchId)) {
      // مباراة جارية — انضم كمشاهد
      renderSpectate(st);
      return;
    }
    if (st.status === 'finished' && st.report) { showResultScreen(st.report, true); return; }

    const arena = ARENAS.find((a) => a.id === st.arenaId) || ARENAS[0];
    const g = { grade: st.gradeName, subject: st.subject };
    const me = meInRoster();

    // لم تصل حالة الغرفة بعد (أو لم يقبلنا المضيف بعد) — عرض شاشة اتصال واضحة
    if (!me && !isHost()) {
      v5Content(
        v5Top('جارٍ الدخول إلى الغرفة…') +
        '<main class="page-wrap narrow"><div class="v5-action-dock" style="margin-top:40px">' +
          '<div class="v5-hero-avatar" style="width:76px;height:76px;font-size:38px;background:linear-gradient(145deg,#0ea5e9,#2563eb)">📡</div>' +
          '<h1 style="margin:6px 0">جارٍ الاتصال بالغرفة ' + esc(st.code || '') + '</h1>' +
          '<p class="muted">ننتظر تأكيد المضيف… تأكد أنك على نفس الإنترنت أو أن السيرفر الثابت يعمل.</p>' +
          '<div class="v5-wait-dots"><i></i><i></i><i></i></div>' +
          '<div id="v5HostHealth" class="v5-net-pill">🟢 متصل</div>' +
          '<button class="btn btn-outline" data-v5="lobby-leave">إلغاء والعودة</button>' +
        '</div></main>'
      );
      updateHostHealthUI();
      return;
    }

    const myReady = !!(me && me.ready);
    const players = st.players || [];
    const allReady = players.length >= 2 && players.every((p) => p.ready);
    const canStart = isHost() && allReady;
    const scopeTxt = st.lessonIds ? (st.lessonIds.length + ' درسًا') : 'كل الدروس';

    const seats = [];
    for (let i = 0; i < (st.maxPlayers || 4); i++) {
      const p = players[i];
      if (!p) {
        seats.push('<div class="v5-slot-card empty-slot"><div style="font-size:34px;opacity:.7">🪑</div><b>بانتظار لاعب…</b><small class="muted">شارك الرابط مع أصحابك</small></div>');
        continue;
      }
      const h = heroArt(p.hero);
      const isMe = p.peerId === myPeerId();
      const ready = !!p.ready;
      const crown = p.peerId === st.hostPeerId ? ' <span title="المضيف">👑</span>' : '';
      const teamBadge = st.mode === 'teams' ? '<span class="v5-meta-chip" style="border-color:' + (p.team ? '#ff8a5b' : '#4ea8ff') + '">الفريق ' + (p.team + 1) + '</span>' : '';
      seats.push(
        '<div class="v5-slot-card ' + (ready ? 'is-ready ' : '') + (isMe ? 'is-me' : '') + '" style="--pc:' + esc(p.color || '#60a5fa') + '">' +
          '<div class="v5-slot-top">' +
            '<span class="v5-hero-avatar" style="width:58px;height:58px;font-size:29px;background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</span>' +
            '<div style="min-width:0"><b style="font-size:17px">' + esc(p.name) + crown + '</b>' +
              '<div class="muted" style="font-size:12.5px">' + esc(heroName(p.hero)) + (isMe ? ' · أنت' : '') + '</div>' +
              '<div class="v5-meta-chips" style="margin-top:6px">' + teamBadge + '</div>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px">' +
            '<span class="v5-ready-badge ' + (ready ? 'yes' : 'no') + '">' + (ready ? '✓ جاهز للقتال' : '… يجهّز نفسه') + '</span>' +
            (isMe ? '<button class="text-btn" data-v5="lobby-change-hero" style="font-size:12px">تغيير شخصيتي</button>' : '') +
          '</div>' +
        '</div>'
      );
    }

    const lobbyHtml =
      v5Top('غرفة الانتظار') +
      '<main class="page-wrap">' +
        '<div class="v5-lobby-header">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
            '<div>' +
              '<span class="kicker">🛜 غرفة مباشرة</span>' +
              '<h1 style="margin:8px 0 2px;font-size:clamp(22px,4vw,34px)">' + esc(g.grade) + '</h1>' +
              '<div class="muted">' + esc(g.subject || 'الدراسات الاجتماعية') + ' · ' + esc(arena.name) + ' · ' + (st.style === 'direct' ? 'هجوم مباشر' : 'مواجهة تقليدية') + ' · ' + (st.mode === 'teams' ? 'فريقان' : 'معركة حرة') + ' · النطاق: ' + esc(scopeTxt) + '</div>' +
            '</div>' +
            '<div id="v5HostHealth" class="v5-net-pill">🟢 المضيف متصل</div>' +
          '</div>' +
          '<div class="v5-share-bar">' +
            '<span class="v5-room-code-badge" id="v5RoomCode">' + esc(S.room.code) + '</span>' +
            '<span class="v5-share-url" id="v5RoomUrl">' + esc(roomInviteLink(S.room.code)) + '</span>' +
            '<button class="btn btn-emerald" data-v5="share-wa" style="min-height:44px">📲 واتساب</button>' +
            '<button class="btn btn-outline" data-v5="share-copy" style="min-height:44px">📋 نسخ الرابط</button>' +
            '<button class="btn btn-outline" data-v5="share-system" style="min-height:44px">📤 مشاركة</button>' +
          '</div>' +
          '<p class="muted" style="margin-top:8px;font-size:13px">كل من يفتح الرابط هيدخل الغرفة مباشرة — اجمع أصحابك واضغطوا «أنا جاهز».</p>' +
        '</div>' +

        '<div class="v5-roster-grid" id="v5Roster">' + seats.join('') + '</div>' +

        '<div class="v5-action-dock">' +
          '<div class="muted" style="font-weight:800">' + players.length + ' / ' + (st.maxPlayers || 4) + ' لاعبين في الغرفة — ' + players.filter((p) => p.ready).length + ' جاهزين</div>' +
          '<button class="btn ' + (myReady ? 'btn-emerald' : 'btn-outline') + ' v5-ready-toggle" data-v5="lobby-ready">' + (myReady ? '✓ أنت جاهز! (اضغط للإلغاء)' : '✋ أنا جاهز') + '</button>' +
          (isHost()
            ? '<button class="btn v5-start-match-btn" data-v5="lobby-start" ' + (canStart ? '' : 'disabled') + '>🚀 ابدأ المباراة' + (canStart ? '' : ' — بانتظار الجميع') + '</button>' +
              '<div class="muted" style="font-size:12px">' + (canStart ? 'كل الموجودين جاهزون — انطلق!' : 'زر البدء يعمل عندما يجهز كل الموجودين (لاعبان على الأقل).') + '</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn btn-outline" data-v5="lobby-edit-setup">✏️ تعديل الدروس والحلبة</button><button class="btn btn-outline" data-v5="lobby-end-room" style="border-color:#fb7185;color:#fecaca">🧹 إنهاء الغرفة للجميع</button></div>'
            : '<div class="muted">⏳ بانتظار المضيف ليبدأ المباراة…</div><button class="btn btn-outline" data-v5="lobby-leave">مغادرة الغرفة</button>') +
          '<button id="v5ForceClose" class="btn btn-outline" data-v5="lobby-force-close" style="display:none;border-color:#fb7185;color:#fecaca">⚠️ المضيف غير متصل — إنهاء الغرفة</button>' +
        '</div>' +

        '<div class="panel" style="margin-top:14px">' +
          '<h2 style="margin-top:0">تفاعلات سريعة 🎉</h2>' +
          '<div class="v5-reactions-bar">' +
            ['🔥', '👏', '😂', '😱', '💪', '🏆', '❤️', '🎯'].map((e) => '<button class="v5-react-btn" data-v5="react" data-emoji="' + e + '">' + e + '</button>').join('') +
          '</div>' +
          '<div class="v5-chat-feed" id="v5ChatFeed" style="margin-top:10px"><div class="v5-chat-item muted">…ستظهر هنا رسائل أصحابك في الغرفة</div></div>' +
          '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
            ['هيا بنا! 🔥', 'أنا جاهز 💪', 'حظًا موفقًا 🍀', 'وااو 😱', 'ههههه 😂', 'مبروووك 🏆'].map((t) => '<button class="v5-react-btn" data-v5="chat" data-text="' + esc(t) + '">' + esc(t) + '</button>').join('') +
          '</div>' +
        '</div>' +
      '</main>';
    v5Content(lobbyHtml);
    updateHostHealthUI();
  }

  function renderHeroPickerForLobby() {
    const st = S.room && S.room.state; if (!st) return;
    const me = meInRoster(); if (!me) return;
    const html =
      v5Top('تغيير شخصيتي') +
      '<main class="page-wrap narrow"><div class="section-intro"><span class="kicker">شخصيتك في هذه المباراة</span><h1>اختر بطلًا</h1></div>' +
      heroGridHTML(me.hero, 'lobby-pick-hero') +
      '<div class="button-row"><button class="btn btn-gold" data-v5="to-lobby">✓ تم — عودة للغرفة</button></div></main>';
    showView('online-lobby'); // يبقى ضمن سياق اللوبي
    v5Content(html);
  }

  function renderJoin() {
    showView('online-join');
    v5Content(
      v5Top('الدخول إلى غرفة') +
      '<main class="page-wrap narrow"><div class="section-intro"><span class="kicker">🔗 مع رابط صديقك</span><h1>ادخل الغرفة</h1><p>اكتب كود الغرفة (6 أحرف) أو الصق الرابط كاملًا.</p></div>' +
      netStatusHTML() +
      '<div class="panel" style="margin-top:14px">' +
        '<label style="font-weight:800">كود أو رابط الغرفة</label>' +
        '<input id="v5JoinCode" type="text" placeholder="مثال: AB3K9X" value="' + esc(S.joinPrefill || '') + '" style="width:100%;text-align:center;letter-spacing:2px;text-transform:uppercase;font-size:19px;margin-top:6px" maxlength="300">' +
        '<label style="font-weight:800;margin-top:12px;display:block">اسمك</label>' +
        '<input id="v5JoinName" type="text" maxlength="18" placeholder="اكتب اسمك" value="' + esc(IDENTITY.name) + '" style="width:100%;margin-top:6px">' +
        '<label style="font-weight:800;margin-top:12px;display:block">شخصيتك</label>' +
        heroGridHTML(IDENTITY.hero, 'join-hero') +
        '<div class="button-row" style="margin-top:14px"><button class="btn btn-gold btn-large" data-v5="join-do">دخول الغرفة ←</button><button class="btn btn-outline" data-v5="to-dashboard">إلغاء</button></div>' +
      '</div></main>'
    );
  }

  function joinRoomFlow(codeRaw, nameRaw, heroKey) {
    let code = String(codeRaw || '').trim().toUpperCase();
    const m = code.match(/([A-Z0-9]{6})\s*$/);
    if (m) code = m[1]; else code = code.replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!code || code.length !== 6) { toast('اكتب كود غرفة صحيحًا من 6 أحرف.'); return; }
    const name = String(nameRaw || '').trim() || IDENTITY.name || 'لاعب';
    IDENTITY = { name, hero: heroKey || IDENTITY.hero || 'spider', color: IDENTITY.color || PLAYER_COLORS[1] };
    saveIdentity(IDENTITY);

    S.room = { code, state: { code, status: 'lobby', hostPeerId: '', players: [], maxPlayers: 8, updatedAt: 0, createdAt: 0, gradeName: '', subject: '', arenaId: '3d-geonosis', style: 'classic', mode: 'free', lessonIds: null, hostName: '' } };
    net().subscribeRoom(code, onRoomMessage);
    const joinPayload = () => ({ type: 'JOIN_REQ', peerId: myPeerId(), name: IDENTITY.name, hero: IDENTITY.hero });
    net().publishEvent(code, joinPayload());
    let joinTries = 0;
    const joinRetry = setInterval(() => {
      joinTries++;
      if (!S.room || S.room.code !== code || meInRoster() || joinTries > 24) { clearInterval(joinRetry); return; }
      try { net().publishEvent(code, joinPayload()); } catch (e) {}
    }, 2000);
    startHeartbeat();
    toast('تم طلب الدخول إلى الغرفة…');
    renderLobby();
  }

  /* ================= شاشة المشاهد / الانضمام لمباراة جارية ================= */
  function renderSpectate(st) {
    showView('online-spectate');
    const arena = ARENAS.find((a) => a.id === st.arenaId) || ARENAS[0];
    const players = (st.matchPlayers && st.matchPlayers.length ? st.matchPlayers : st.players) || [];
    v5Content(
      v5Top('متابعة مباشرة') +
      '<main class="page-wrap"><div class="v5-lobby-header"><span class="kicker">👁️ المباراة جارية الآن</span>' +
      '<h1 style="margin:8px 0 4px">' + esc(st.gradeName || '') + '</h1>' +
      '<div class="muted">' + esc(arena.name) + ' · ' + (st.mode === 'teams' ? 'فريقان' : 'معركة حرة') + ' · غرفة ' + esc(st.code) + '</div></div>' +
      '<div class="panel"><h2>المتسابقون</h2><div class="v5-roster-grid">' +
        players.map((p) => { const h = heroArt(p.hero); return '<div class="v5-slot-card"><div class="v5-slot-top"><span class="v5-hero-avatar" style="width:52px;height:52px;font-size:26px;background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</span><div><b>' + esc(p.name) + '</b><div class="muted" style="font-size:12px">' + esc(heroName(p.hero)) + '</div></div></div></div>'; }).join('') +
      '</div><p class="muted" style="margin-top:10px">فاتتك بداية المباراة — يمكنك التشجيع بالتفاعلات، والنتيجة ستظهر هنا فور انتهاء اللاعبين.</p>' +
      '<div class="v5-reactions-bar" style="margin-top:8px">' + ['🔥', '👏', '😱', '💪', '🏆'].map((e) => '<button class="v5-react-btn" data-v5="react" data-emoji="' + e + '">' + e + '</button>').join('') + '</div></div>' +
      '<div class="button-row"><button class="btn btn-outline" data-v5="to-dashboard">العودة للرئيسية</button></div></main>'
    );
  }

  /* ================= شاشة النتيجة ================= */
  function showResultScreen(rep, fromRemote) {
    endOnlineMatchCleanup();
    showView('online-result');
    const st = S.room ? S.room.state : null;
    const players = (rep.players || []).slice();
    const winners = (rep.winners || []).map((w) => (typeof w === 'string' ? w : w.name));
    const meName = IDENTITY.name;
    const iWon = winners.includes(meName);
    const sorted = players.slice().sort((a, b) => ((winners.includes(b.name) ? 1 : 0) - (winners.includes(a.name) ? 1 : 0)) || (b.health - a.health) || (b.points - a.points) || (b.correct - a.correct));
    const maxHp = 60;
    const arena = ARENAS.find((a) => a.id === (rep.arenaId || (st && st.arenaId))) || ARENAS[0];

    const rows = sorted.map((p, idx) => {
      const isWin = winners.includes(p.name);
      const h = heroArt(p.hero);
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🎖️';
      return (
        '<div class="v5-slot-card ' + (isWin ? 'is-ready' : '') + '" style="text-align:center;align-items:center">' +
          '<div style="font-size:26px">' + medal + '</div>' +
          '<span class="v5-hero-avatar" style="width:64px;height:64px;font-size:32px;background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</span>' +
          '<b style="font-size:18px">' + esc(p.name) + '</b>' +
          '<small class="muted">' + esc(heroName(p.hero)) + '</small>' +
          '<div class="mp-hp" style="width:100%"><i style="width:' + Math.max(0, Math.round(100 * (p.health || 0) / maxHp)) + '%;background:' + (p.health > 0 ? '#34d399' : '#64748b') + '"></i></div>' +
          '<div class="muted" style="font-size:13px">صحة ' + Math.max(0, p.health) + ' · ⭐ ' + p.points + ' نقطة · ✓ ' + p.correct + ' · ✕ ' + p.wrong + '</div>' +
        '</div>'
      );
    }).join('');

    const resultText = 'نتيجة مباراة بطل المعرفة — الغرفة ' + (S.room ? S.room.code : '') + '\nالفائز: ' + (winners.join('، ') || 'تعادل') + '\n' + sorted.map((p) => p.name + ': صحة ' + p.health + '، نقاط ' + p.points + ' (✓' + p.correct + ' ✕' + p.wrong + ')').join('\n');
    const waLink = 'https://wa.me/?text=' + encodeURIComponent(resultText);

    v5Content(
      v5Top('نتيجة المباراة') +
      '<main class="page-wrap"><div class="result-hero">' +
        '<span class="kicker">' + (iWon ? '🏆 فزت!' : '🏁 انتهت المباراة') + '</span>' +
        '<h1>' + (winners.length ? '🏆 ' + esc(winners.join('، ')) : 'تعادل الفريقان') + '</h1>' +
        '<p>' + esc(arena.name) + ' · ' + esc((st && st.gradeName) || '') + ' · غرفة ' + esc(S.room ? S.room.code : '') + '</p>' +
      '</div>' +
      '<div class="v5-roster-grid" style="margin-top:14px">' + rows + '</div>' +
      '<div class="button-row" style="justify-content:center"><a class="btn btn-emerald" href="' + waLink + '" target="_blank" rel="noopener">📲 شارك النتيجة واتساب</a></div>' +
      (isHost()
        ? '<div class="v5-action-dock" style="margin-top:6px"><h2 style="margin:0">أنت المضيف — ماذا بعد؟</h2>' +
          '<button class="btn v5-start-match-btn" data-v5="rematch">🔁 إعادة المباراة (نفس الإعدادات)</button>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn btn-outline" data-v5="rematch-change">✏️ تغيير الدروس أو الحلبة</button><button class="btn btn-outline" data-v5="lobby-end-room" style="border-color:#fb7185;color:#fecaca">🧹 إنهاء الغرفة للجميع</button></div></div>'
        : '<div class="v5-action-dock" style="margin-top:6px"><h2 style="margin:0">⏳ بانتظار المضيف</h2><p class="muted">يمكن للمضيف إعادة المباراة أو تغيير الإعدادات — خليك في الغرفة.</p><button class="btn btn-outline" data-v5="to-lobby">العودة لغرفة الانتظار</button></div>') +
      '<div class="button-row" style="justify-content:center"><button class="btn btn-outline" data-v5="to-dashboard">العودة للرئيسية</button></div>' +
      '</main>'
    );
    if (iWon) launchConfetti();
  }

  function launchConfetti() {
    const host = document.createElement('div');
    host.className = 'v5-confetti-host';
    const emojis = ['🎉', '🏆', '✨', '⭐', '🎊', '👑'];
    for (let i = 0; i < 42; i++) {
      const s = document.createElement('span');
      s.textContent = emojis[Math.floor(Math.random() * emojis.length)];
      s.style.cssText = 'position:absolute;top:-40px;left:' + (Math.random() * 100) + '%;font-size:' + (18 + Math.random() * 22) + 'px;animation:v5ConfettiFall ' + (2.6 + Math.random() * 2.2) + 's linear ' + (Math.random() * 1.6) + 's forwards;pointer-events:none';
      host.appendChild(s);
    }
    document.body.appendChild(host);
    setTimeout(() => { try { host.remove(); } catch (e) {} }, 7000);
  }

  /* ================= التفاعلات (ريأكشنز) ================= */
  const flyReaction = (emoji, name) => {
    const el = document.createElement('div');
    el.className = 'v5-fly-reaction';
    el.textContent = (name ? name + ': ' : '') + emoji;
    el.style.left = (12 + Math.random() * 66) + '%';
    el.style.animationDelay = '0s';
    document.body.appendChild(el);
    setTimeout(() => { try { el.remove(); } catch (e) {} }, 3200);
  };
  const appendLobbyOrMatchChat = (name, text) => {
    const feeds = [document.getElementById('v5ChatFeed')];
    for (const feed of feeds) {
      if (!feed) continue;
      const item = document.createElement('div');
      item.className = 'v5-chat-item';
      item.innerHTML = '<b>' + esc(name) + ':</b> ' + esc(text);
      feed.insertBefore(item, feed.firstChild);
      while (feed.children.length > 9) feed.removeChild(feed.lastChild);
    }
    if (S.match) flyReaction('💬 ' + String(text).slice(0, 60), name);
  };
  const lastProgressTouch = () => { S.lastEventAt = now(); };

  /* ============================================================
     دورة حياة المباراة الأونلاين
     ============================================================ */
  function cleanupMatchDom() {
    hideMatchHud();
    stopMatchTick();
    document.body.classList.remove('v5-spectating-turn', 'online-2d-match', 'ph4-on');
    const cap = document.getElementById('v5qTimer'); if (cap) try { cap.remove(); } catch (e) {}
  }
  function endOnlineMatchCleanup() {
    cleanupMatchDom();
    S.match = null;
    S.forfeited = new Set();
    S.pendingSync = null;
    S.board2d = null;
  }
  function startMatchTick() {
    stopMatchTick();
    S.matchTickTimer = setInterval(() => {
      try {
        // قفل التفاعل لأجهزة المشاهدين أثناء جولات غيرهم (وضع 3D)
        updateSpectatorLock();
        // مراقب المضيف: منع التعليق إذا انقطع جهاز اللاعب صاحب الدور
        hostWatchdog();
      } catch (e) { /* لا نُسقط التايمر */ }
    }, 1000);
  }
  function stopMatchTick() { if (S.matchTickTimer) { clearInterval(S.matchTickTimer); S.matchTickTimer = null; } }

  function currentSeatInfo() {
    const m = S.match;
    if (!m) return { seat: -2, answering: false, picking: false };
    if (m.is3D) {
      const PH4 = window.PH4;
      const s = PH4 && PH4.session ? PH4.session() : null;
      if (!s || !s.duel) return { seat: -2, answering: false, picking: false };
      if (s.state === 'pick') return { seat: s.A ? s.A.i : -2, answering: false, picking: true };
      if (s.state === 'qA') return { seat: s.A ? s.A.i : -2, answering: true, picking: false };
      if (s.state === 'qD') return { seat: s.T ? s.T.i : -2, answering: true, picking: false };
      return { seat: -3, answering: false, picking: false };
    }
    const b = S.board2d;
    if (!b) return { seat: -2, answering: false, picking: false };
    if (b.phase === 'pick') return { seat: b.attacker, answering: false, picking: true };
    if (b.phase === 'askA') return { seat: b.attacker, answering: true, picking: false };
    if (b.phase === 'askD' || b.phase === 'handoffA') return { seat: b.target, answering: b.phase === 'askD', picking: false };
    return { seat: -3, answering: false, picking: false };
  }
  function mySeat() { return matchPlayerIndex(); }

  function updateSpectatorLock() {
    const info = currentSeatInfo();
    const mine = mySeat();
    const locked = (info.answering || info.picking) && info.seat >= 0 && info.seat !== mine;
    document.body.classList.toggle('v5-spectating-turn', !!locked);
    // إخفاء نص السؤال عن الأجهزة الأخرى (أمان ضد الغش عن بُعد) —
    // نخفي البطاقة الأصلية بالكامل لكن نبقيها في DOM لأن محرك المعركة يقرأ عناصرها داخليًا
    const m = S.match;
    if (m && m.is3D) {
      const panel = document.getElementById('dpanel');
      const card = document.getElementById('dcard');
      if (panel && card) {
        let ov = document.getElementById('v5-wait-overlay');
        if (locked) {
          const who = (m.players[info.seat] || {}).name || 'اللاعب';
          const msg = info.picking
            ? '<div class="d-hand"><h3>⏳ ' + esc(who) + ' يختار خصمه…</h3><p>أجهز نفسك — سيصلك السؤال بعد اختياره.</p><div class="v5-wait-dots"><i></i><i></i><i></i></div></div>'
            : '<div class="d-hand"><h3>⏳ ' + esc(who) + ' يجيب على سؤاله…</h3><p>لا يمكنك رؤية السؤال — ولا الإجابة — من جهازك.</p><div class="v5-wait-dots"><i></i><i></i><i></i></div></div>';
          if (!ov) {
            ov = document.createElement('div');
            ov.id = 'v5-wait-overlay';
            panel.appendChild(ov);
          }
          ov.innerHTML = msg;
          ov.style.display = 'block';
          card.style.visibility = 'hidden';
          card.style.height = '0';
          card.style.overflow = 'hidden';
          card.style.margin = '0';
          card.style.padding = '0';
        } else {
          if (ov) ov.style.display = 'none';
          card.style.visibility = '';
          card.style.height = '';
          card.style.overflow = '';
          card.style.margin = '';
          card.style.padding = '';
        }
      }
    }
  }

  function hostWatchdog() {
    if (!isHost() || !S.match) return;
    const info = currentSeatInfo();
    if (!(info.answering || info.picking) || info.seat < 0 || info.seat === mySeat()) { S.watchdogLast = now(); return; }
    const silentFor = now() - (S.lastEventAt || 0);
    if (silentFor < 45000) return;
    if (now() - (S.watchdogLast || 0) < 30000) return; // لا ندق كل ثانية
    S.watchdogLast = now();
    const stalledSeat = info.seat;
    if (info.answering) {
      const who = S.match.is3D ? (S.match.is3D ? 'qA' : 'askA') : null;
      publishAnswer(-1, /*forced*/ true);
      toast('تجاوزنا وقت لاعب صامت (جواب تلقائي).');
    } else if (info.picking) {
      const targets = pickTargetsFor(stalledSeat);
      if (targets.length) { doPublishPick(targets[0], /*forced*/ true); toast('تجاوزنا وقت لاعب صامت (اختيار تلقائي).'); }
    }
  }
  function pickTargetsFor(seat) {
    const m = S.match; if (!m) return [];
    if (m.is3D) {
      const s = window.PH4 && window.PH4.session ? window.PH4.session() : null;
      if (s && Array.isArray(s.P)) return s.P.filter((p, i) => i !== seat && p.hp > 0 && (s.mode !== 'teams' || p.team !== s.P[seat].team)).map((p) => p.i);
      return [];
    }
    const b = S.board2d, m2 = S.match; if (!b || !m2) return [];
    return m2.players.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== seat && !p.defeated && p.hp > 0 && (b.mode !== 'teams' || p.team !== (m2.players[seat] || {}).team)).map(({ i }) => i);
  }

  /* ---------- الانطلاق ---------- */
  function startOnlineMatch(state, fromRemote) {
    if (withGrade(state.gradeSource, () => startOnlineMatch(state, fromRemote))) return;
    stopHeartbeat();
    endOnlineMatchCleanup();
    try { countdownOverlay((ARENAS.find((a) => a.id === state.arenaId) || {}).name || 'المعركة'); } catch (e) {}
    const basePlayers = (state.matchPlayers && state.matchPlayers.length ? state.matchPlayers : snapshotPlayersForMatch(state)).map((p) => ({ ...p }));
    if (state.mode === 'teams') basePlayers.forEach((p, i) => { if (p.team == null || p.team < 0) p.team = i % 2; });
    S.match = {
      matchId: state.matchId,
      arenaId: state.arenaId,
      mode: state.mode,
      style: state.style,
      is3D: state.arenaId !== 'classic-2d',
      players: basePlayers.map((p) => ({ ...p, hp: 60, maxHp: 60, points: 0, correct: 0, wrong: 0, defeated: false }))
    };
    S.lastEventAt = now();
    S.watchdogLast = now();
    const cards = cardsForRoom(state);

    if (S.match.is3D && window.PH4 && typeof window.PH4.startDuel === 'function' && window.PH4.MAPS) {
      const mapId = String(state.arenaId).replace(/^3d-/, '');
      if (window.PH4.MAPS[mapId] && document.getElementById('batal-map-' + mapId)) {
        // ترتيب حتمي للأسئلة — نفس التسلسل على كل الأجهزة
        S.match.cards = cards;
        try {
          showView('online-match');
          document.getElementById('v3-content').innerHTML = '';
          const appEl = document.getElementById('v3-app'); if (appEl) appEl.classList.add('v3-hidden');
          const wrap = document.getElementById('wrap'); if (wrap) wrap.style.display = 'none';
          const me = S.match.players[matchPlayerIndex()];
          window.PH4.startDuel({
            map: mapId,
            players: S.match.players.map((p) => ({ name: p.name, hero: p.hero, color: p.color, team: p.team })),
            cards: cards,
            style: state.style,
            mode: state.mode === 'teams' ? 'teams' : 'free',
            keepOrder: true,
            onEnd: onThreeDMatchEnd,
            onFail: function () { try { Board2D.start(state, cards); } catch (e) { exitToHome('تعذر تشغيل الحلبة.'); } }
          });
          refreshHud();
          startMatchTick();
          return;
        } catch (e) {
          console.warn('[online] 3D duel failed, falling back to classic board', e);
        }
      }
    }
    Board2D.start(state, cards);
  }

  function onThreeDMatchEnd(rep) {
    try { rep.arenaId = (S.match && S.match.arenaId) || (S.room && S.room.state.arenaId); } catch (e) {}
    if (isHost() && S.room) {
      S.room.state.status = 'finished';
      S.room.state.report = rep;
      S.room.state.matchSeed = null;
      publishRoomState();
    }
    showResultScreen(rep, false);
  }

  /* ================= نشر/تطبيق قرارات اللاعبين (اختيار الهدف والإجابات) ================= */
  function publishRaw(ev) {
    if (!S.room) return;
    ev.matchId = (S.match && S.match.matchId) || ev.matchId;
    ev.msgId = genId('m');
    ev.sentAt = now();
    // echo:true افتراضي — كل الأجهزة بما فيها المرسل تطبق الحدث (التطبيقات عديمة الضرر التكراري)
    net().publishEvent(S.room.code, ev);
  }

  function netPick(i, forced) {
    const m = S.match; if (!m) return false;
    const info = currentSeatInfo();
    if (info.seat < 0 || !info.picking) return false;
    const mine = mySeat();
    if (!forced && info.seat !== mine) { toast('✋ ليس دورك الآن — انتظر دورك!'); return false; }
    // تحقق أن الهدف مسموح
    const allowed = pickTargetsFor(info.seat);
    if (!allowed.includes(Number(i))) return false;
    publishRaw({ type: 'MATCH_PICK', i: Number(i) });
    // النشر يرجع لنا عبر echo ويطبّق — لكن عند غياب الشبكة نطبّق محليًا فورًا
    setTimeout(() => { applyPickInternal(Number(i)); }, 0);
    return true;
  }
  function applyRemotePick(ev) {
    const m = S.match; if (!m || ev.matchId !== m.matchId) return;
    applyPickInternal(Number(ev.i));
  }
  function applyPickInternal(i) {
    const m = S.match; if (!m) return;
    if (m.is3D) {
      try { window.PH4._origDuelPick && window.PH4._origDuelPick(i); } catch (e) { console.warn('[BatalOnline] apply pick failed', e); }
      after3DChange();
    } else if (S.board2d) {
      S.board2d.applyPick(i);
    }
  }

  function netAnswer(choice, forced) {
    const m = S.match; if (!m) return false;
    const info = currentSeatInfo();
    if (info.seat < 0 || !info.answering) return false;
    if (!forced && info.seat !== mySeat()) { toast('✋ ليس دورك — السؤال لغيرك!'); return false; }
    const who = answerWho();
    publishRaw({ type: 'MATCH_ANSWER', who, choice: Number(choice) });
    setTimeout(() => { applyAnswerInternal(Number(choice)); }, 0);
    return true;
  }
  function answerWho() {
    const m = S.match;
    if (m && m.is3D) {
      const s = window.PH4 && window.PH4.session ? window.PH4.session() : null;
      return s && s.state === 'qD' ? 'D' : 'A';
    }
    const b = S.board2d;
    return b && b.phase === 'askD' ? 'D' : 'A';
  }
  function applyRemoteAnswer(ev) {
    const m = S.match; if (!m || ev.matchId !== m.matchId) return;
    applyAnswerInternal(Number(ev.choice));
  }
  function applyAnswerInternal(choice) {
    const m = S.match; if (!m) return;
    if (m.is3D) {
      try { window.PH4._origDuelAnswer && window.PH4._origDuelAnswer(choice); } catch (e) { console.warn('[BatalOnline] apply answer failed', e); }
      after3DChange();
    } else if (S.board2d) {
      S.board2d.applyAnswer(choice);
    }
  }
  function after3DChange() {
    S.lastEventAt = now();
    updateSpectatorLock();
    refreshHud();
    if (isHost()) scheduleHostSync();
  }
  function scheduleHostSync() {
    if (!isHost()) return;
    if (S._syncDebounce) clearTimeout(S._syncDebounce);
    S._syncDebounce = setTimeout(() => { publishSyncSnapshot(); }, 750);
  }
  function publishSyncSnapshot() {
    const m = S.match; if (!m) return;
    if (m.is3D) {
      const s = window.PH4 && window.PH4.session ? window.PH4.session() : null;
      if (!s || !Array.isArray(s.P)) return;
      publishRaw({ type: 'MATCH_SYNC', hp: s.P.map((p) => p.hp), pts: s.P.map((p) => p.pts), c: s.P.map((p) => p.c), w: s.P.map((p) => p.w), round: s.round || 0 });
    } else if (S.board2d) {
      publishRaw({ type: 'MATCH_SYNC', hp: S.board2d.players.map((p) => p.hp), pts: S.board2d.players.map((p) => p.points), c: S.board2d.players.map((p) => p.correct), w: S.board2d.players.map((p) => p.wrong), round: S.board2d.round || 0 });
    }
  }
  function queueAuthoritySync(ev) {
    const m = S.match; if (!m || ev.matchId !== m.matchId) return;
    S.pendingSync = ev;
    applyPendingSyncIfIdle();
  }
  function applyPendingSyncIfIdle() {
    const ev = S.pendingSync; const m = S.match;
    if (!ev || !m) return;
    if (m.is3D) {
      const s = window.PH4 && window.PH4.session ? window.PH4.session() : null;
      if (s && s.state === 'anim') return; // نطبّق بعد انتهاء الحركة لتفادي عدّ الضرر مرتين
      if (s && Array.isArray(s.P)) {
        for (let i = 0; i < s.P.length && i < ev.hp.length; i++) {
          s.P[i].hp = Math.max(0, Math.min(s.P[i].hpMax || 60, ev.hp[i]));
          s.P[i].pts = ev.pts[i]; s.P[i].c = ev.c[i]; s.P[i].w = ev.w[i];
        }
      }
      S.pendingSync = null;
    } else if (S.board2d) {
      const b = S.board2d, m2 = S.match;
      if (m2) for (let i = 0; i < m2.players.length && i < ev.hp.length; i++) {
        m2.players[i].hp = Math.max(0, Math.min(60, ev.hp[i]));
        m2.players[i].points = ev.pts[i]; m2.players[i].correct = ev.c[i]; m2.players[i].wrong = ev.w[i];
        m2.players[i].defeated = m2.players[i].hp <= 0;
      }
      b.renderBoardState();
      S.pendingSync = null;
    }
  }

  function applyForfeit(peerId) {
    const m = S.match; if (!m) return;
    const idx = m.players.findIndex((p) => p.peerId === peerId);
    if (idx < 0 || S.forfeited.has(peerId)) return;
    S.forfeited.add(peerId);
    if (m.is3D) {
      const s = window.PH4 && window.PH4.session ? window.PH4.session() : null;
      if (s && s.P && s.P[idx]) { s.P[idx].hp = 0; }
    } else if (S.board2d) {
      S.board2d.applyForfeit(idx);
    }
    if (m.players[idx]) { m.players[idx].hp = 0; m.players[idx].defeated = true; }
    toast('🏳️ ' + ((m.players[idx] && m.players[idx].name) || 'لاعب') + ' انسحب من المباراة');
    if (isHost()) { setTimeout(() => { try { publishSyncSnapshot(); checkBoardEnd(); } catch (e) {} }, 400); }
  }
  function checkBoardEnd() {
    if (S.board2d) S.board2d.checkEnd();
  }

  /* ============================================================
     الحلبة الكلاسيكية أونلاين — محرك لوحة 2D متزامن بالكامل
     ============================================================ */
  const HP_MAX = 60, DMG = 12, MUT = 10, QTIME = 25;

  const Board2D = {
    start(state, cards) {
      const m = S.match;
      this.phase = 'intro';
      this.attacker = -1; this.target = -1;
      this.turnIdx = -1; this.round = 0;
      this.ptr = 0; this.cards = cards || [];
      this.mode = state.mode === 'teams' ? 'teams' : 'free';
      this.style = state.style === 'direct' ? 'direct' : 'classic';
      this.matchId = state.matchId;
      this.q = null; this.atkRight = null; this.defRight = null;
      this.qTimer = null; this.qLeft = QTIME;
      this.log = [];
      S.board2d = this;
      m.players.forEach((p) => { p.hp = HP_MAX; p.maxHp = HP_MAX; p.points = 0; p.correct = 0; p.wrong = 0; p.defeated = false; });
      document.body.classList.add('online-2d-match');
      this.renderShell();
      this.logLine('بدأت المباراة — بالتوفيق للجميع!');
      this.nextTurn();
      refreshHud();
      startMatchTick();
    },

    /* ---------- بناء الهيكل ---------- */
    renderShell() {
      const m = S.match;
      const arena = ARENAS.find((a) => a.id === m.arenaId) || ARENAS[0];
      const N = m.players.length;
      showView('online-match-2d');
      const positions = [];
      for (let i = 0; i < N; i++) {
        const ang = (-90 + i * (360 / N)) * Math.PI / 180;
        positions.push({ left: (50 + 40 * Math.cos(ang)).toFixed(2) + '%', top: (14 + 32 * Math.sin(ang)).toFixed(2) + '%' });
      }
      const chips = m.players.map((p, i) => {
        const h = heroArt(p.hero);
        return '<div class="a2d-chip" id="a2dChip' + i + '" style="left:' + positions[i].left + ';top:' + positions[i].top + ';--pc:' + esc(p.color || '#60a5fa') + '">' +
          '<div class="a2d-ring"></div>' +
          '<div class="a2d-avatar" style="background:linear-gradient(145deg,' + h.c1 + ',' + h.c2 + ')">' + h.ico + '</div>' +
          '<div class="a2d-name">' + esc(p.name) + (p.peerId === myPeerId() ? ' <small>(أنت)</small>' : '') + '</div>' +
          '<div class="a2d-hero">' + esc(heroName(p.hero)) + '</div>' +
          '<div class="a2d-hpbar"><i style="width:100%"></i></div>' +
          '<div class="a2d-meta"><span>❤️ <b class="a2d-hp">60</b></span><span>⭐ <b class="a2d-pts">0</b></span></div>' +
        '</div>';
      }).join('');
      v5Content(
        '<div class="v5-arena2d" id="v5Arena2d">' +
          '<div class="a2d-topbar"><button class="back-btn" data-v5="hud-forfeit" title="انسحاب">🏳 انسحاب</button>' +
            '<div class="a2d-title"><b>' + esc(arena.name) + '</b><small>الجولة <b id="a2dRound">1</b> · غرفة ' + esc(S.room.code) + '</small></div>' +
            '<button class="mini-emo" data-v5="hud-react" data-emoji="🔥">🔥</button><button class="mini-emo" data-v5="hud-react" data-emoji="😂">😂</button><button class="mini-emo" data-v5="hud-react" data-emoji="😱">😱</button>' +
          '</div>' +
          '<div class="a2d-field">' +
            '<div class="a2d-ellipse"></div>' +
            chips +
            '<div class="a2d-floats" id="a2dFloats"></div>' +
          '</div>' +
          '<div class="a2d-panel" id="a2dPanel"><div class="v5-wait-dots"><i></i><i></i><i></i></div><p>جارٍ تجهيز الحلبة…</p></div>' +
        '</div>'
      );
    },

    panelHTML(html) { const p = document.getElementById('a2dPanel'); if (p) p.innerHTML = html; },
    logLine(t) { this.log.push({ t: now(), text: t }); },

    /* ---------- حالة الرقاقات والصحة ---------- */
    renderBoardState() {
      const m = S.match;
      m.players.forEach((p, i) => {
        const chip = document.getElementById('a2dChip' + i);
        if (!chip) return;
        chip.classList.toggle('dead', p.defeated || p.hp <= 0);
        chip.classList.toggle('active', (this.phase === 'pick' || this.phase === 'askA' || this.phase === 'askD') && i === this.attacker);
        chip.classList.toggle('targetable', this.phase === 'pick' && i !== this.attacker && !p.defeated && p.hp > 0 && (this.mode !== 'teams' || p.team !== m.players[this.attacker].team));
        const hpBar = chip.querySelector('.a2d-hpbar i');
        if (hpBar) hpBar.style.width = Math.max(0, Math.round(100 * p.hp / HP_MAX)) + '%';
        const hpTxt = chip.querySelector('.a2d-hp'); if (hpTxt) hpTxt.textContent = Math.max(0, Math.round(p.hp));
        const ptsTxt = chip.querySelector('.a2d-pts'); if (ptsTxt) ptsTxt.textContent = p.points;
      });
      const roundEl = document.getElementById('a2dRound'); if (roundEl) roundEl.textContent = this.round;
    },
    floatText(seat, text, cls) {
      const chip = document.getElementById('a2dChip' + seat);
      const layer = document.getElementById('a2dFloats');
      if (!chip || !layer) return;
      const field = chip.parentElement;
      const f = document.createElement('div');
      f.className = 'a2d-float ' + (cls || '');
      f.textContent = text;
      f.style.left = chip.style.left; f.style.top = chip.style.top;
      layer.appendChild(f);
      setTimeout(() => { try { f.remove(); } catch (e) {} }, 1400);
    },

    /* ---------- تدفق الأدوار ---------- */
    aliveIdx() { const m = S.match; return m.players.map((p, i) => (p.defeated || p.hp <= 0) ? -1 : i).filter((i) => i >= 0); },
    teamAlive(team) { const m = S.match; return m.players.some((p) => (p.team | 0) === team && !p.defeated && p.hp > 0); },
    isOver() {
      const m = S.match;
      const alive = this.aliveIdx();
      if (this.mode === 'teams') return !this.teamAlive(0) || !this.teamAlive(1);
      return alive.length <= 1;
    },
    nextTurn() {
      const m = S.match;
      this.checkEnd(true) && null;
      if (this.isOver()) return;
      const N = m.players.length;
      let k = this.turnIdx;
      do { k = (k + 1) % N; } while (m.players[k].defeated || m.players[k].hp <= 0);
      this.turnIdx = k; this.round++;
      this.attacker = k; this.target = -1;
      this.phase = 'pick';
      this.renderBoardState();
      const atk = m.players[this.attacker];
      const mine = mySeat() === this.attacker;
      if (mine) {
        const choices = this.pickListFor(this.attacker);
        this.panelHTML(
          '<div class="a2d-turn-banner">دور <b style="color:' + esc(atk.color) + '">' + esc(atk.name) + '</b> — أنت المهاجم! 👊</div>' +
          '<p class="a2d-hint">اختر خصمك بالنقر عليه في الحلبة أو من الأزرار:</p>' +
          '<div class="a2d-targets">' + choices.map((i) => '<button class="a2d-answer a2d-target" data-v5="board-pick" data-i="' + i + '" style="border-color:' + esc(m.players[i].color) + '">' + esc(m.players[i].name) + ' · ❤️' + Math.max(0, m.players[i].hp) + '</button>').join('') + '</div>'
        );
      } else {
        this.panelHTML('<div class="a2d-turn-banner">دور <b style="color:' + esc(atk.color) + '">' + esc(atk.name) + '</b></div><div class="v5-wait-dots"><i></i><i></i><i></i></div><p class="a2d-hint">' + esc(atk.name) + ' يختار خصمه…</p>');
      }
    },
    pickListFor(seat) {
      const m = S.match;
      return m.players.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== seat && !p.defeated && p.hp > 0 && (this.mode !== 'teams' || p.team !== m.players[seat].team)).map(({ i }) => i);
    },
    applyPick(i) {
      if (this.phase !== 'pick') return;
      const m = S.match;
      const allowed = this.pickListFor(this.attacker);
      if (!allowed.includes(Number(i))) return;
      this.target = Number(i);
      this.phase = 'askA';
      this.atkRight = null; this.defRight = null;
      this.renderBoardState();
      this.startQuestion('A');
    },

    /* ---------- الأسئلة والإجابات ---------- */
    drawCard() {
      if (this.ptr >= this.cards.length) { this.ptr = 0; }
      return this.cards[this.ptr++] || null;
    },
    startQuestion(who) {
      const m = S.match;
      const seat = who === 'A' ? this.attacker : this.target;
      const person = m.players[seat];
      const card = this.drawCard();
      if (!card) { this.endByCards(); return; }
      if (who === 'A') this.atkQ = card; else this.defQ = card;
      this.q = { who, seat, card, left: QTIME };
      this.phase = who === 'A' ? 'askA' : 'askD';
      this.renderBoardState();
      const mine = mySeat() === seat;
      if (mine) {
        this.panelHTML(
          '<div class="a2d-turn-banner"><span class="kicker">' + (who === 'A' ? 'سؤال المهاجم' : 'سؤال المدافع') + '</span><h3 style="margin:6px 0 2px">' + esc(card.q) + '</h3><div class="a2d-qmeta">' + esc(card.lesson || '') + (card.unitId ? ' · ' + esc(card.unitId) : '') + '</div></div>' +
          '<div class="a2d-timer"><i id="a2dTimerFill" style="width:100%"></i></div>' +
          '<div class="a2d-answers">' + card.a.map((o, i) => '<button class="a2d-answer" data-v5="board-answer" data-i="' + i + '"><b>' + (i + 1) + '</b> ' + esc(o) + '</button>').join('') + '</div>'
        );
        this.startTimer();
      } else {
        this.panelHTML('<div class="a2d-turn-banner">⏳ ' + esc(person.name) + ' ' + (who === 'A' ? 'يجيب عن سؤال الهجوم…' : 'يجيب عن سؤال الدفاع…') + '</div><div class="a2d-timer"><i id="a2dTimerFill" style="width:100%;background:#38bdf8"></i></div><div class="v5-wait-dots"><i></i><i></i><i></i></div><p class="a2d-hint">السؤال يظهر على جهاز ' + esc(person.name) + ' فقط.</p>');
        this.startTimerGhost();
      }
    },
    startTimer() {
      this.clearTimer();
      const total = QTIME; this.q.left = total;
      this.qTimer = setInterval(() => {
        if (!this.q) return;
        this.q.left -= 0.1;
        const fill = document.getElementById('a2dTimerFill');
        if (fill) fill.style.width = Math.max(0, (this.q.left / total) * 100) + '%';
        if (this.q.left <= 0) { const who = this.q.who, seat = this.q.seat; this.clearTimer(); if (mySeat() === seat) netAnswer(-1, false); }
      }, 100);
    },
    startTimerGhost() {
      this.clearTimer();
      const total = QTIME;
      const start = now();
      this.qTimer = setInterval(() => {
        const el = (now() - start) / 1000;
        const fill = document.getElementById('a2dTimerFill');
        if (fill) fill.style.width = Math.max(0, 100 - (el / total) * 100) + '%';
        if (el >= total + 1.5) this.clearTimer();
      }, 100);
    },
    clearTimer() { if (this.qTimer) { clearInterval(this.qTimer); this.qTimer = null; } },

    applyAnswer(choice) {
      if (this.phase !== 'askA' && this.phase !== 'askD') return;
      const who = this.phase === 'askA' ? 'A' : 'D';
      const seat = who === 'A' ? this.attacker : this.target;
      const card = who === 'A' ? this.atkQ : this.defQ;
      this.clearTimer();
      const right = Number(choice) === card.c;
      const m = S.match;
      const person = m.players[seat];
      if (right) { person.correct++; person.points += 2; } else { person.wrong++; }
      try { if (!right && seat === mySeat() && window.__bmRecordWrong) { const rs = (S.room && (S.room.state || S.room)) || {}; window.__bmRecordWrong({ q: card.q, wrong: card.a[Number(choice)] || 'لم تُجب', correct: card.a[card.c], e: card.e, unit: card.u, lesson: card.lesson, lessonId: card.lessonId, qid: card.uid, opts: card.a, grade: card.g || rs.gradeSource || window.__bmGrade || '', subject: card.sub || '', mode: 'online', at: Date.now() }); } } catch (e) {}
      this.logLine((right ? '✓ ' : '✕ ') + person.name + (right ? ' أجاب صحيحًا' : ' أخطأ'));
      try { window.KnowledgeGame.Sfx.play(right ? 'correct' : 'wrong'); } catch (e) {}
      if (who === 'A') this.atkRight = right; else this.defRight = right;
      this.renderBoardState();
      if (who === 'A' && this.style === 'classic') {
        this.phase = 'handoffA';
        this.panelHTML('<div class="a2d-turn-banner">تم تسجيل إجابة ' + esc(person.name) + ' ✓</div><p class="a2d-hint">ينتقل السؤال إلى ' + esc(m.players[this.target].name) + '…</p>');
        S.pendingHandoff = setTimeout(() => { this.startQuestion('D'); }, 1500);
        return;
      }
      this.resolveRound();
    },

    /* ---------- حسم الجولة ---------- */
    resolveRound() {
      const m = S.match;
      const A = m.players[this.attacker], T = m.players[this.target];
      const a = this.atkRight, d = this.defRight;
      let msg, hitTeam = null; // 'A' or 'T'
      if (this.style === 'direct') {
        if (a) { msg = A.name + ' أصاب! هجمة مباشرة على ' + T.name; hitTeam = 'T'; A.points += 2; }
        else { msg = 'خطأ! ' + T.name + ' يشن هجومًا مرتدًا على ' + A.name; hitTeam = 'A'; T.points += 2; A.wrong = A.wrong; }
      } else {
        if (a && !d) { msg = A.name + ' أصاب! والمدافع أخطأ — هجمة حقيقية!'; hitTeam = 'T'; A.points += 2; }
        else if (!a && d) { msg = T.name + ' صدّ وردّ الهجوم على المهاجم!'; hitTeam = 'A'; T.points += 2; }
        else if (a && d) { msg = 'دفاع مذهل من الطرفين — لا ضرر!'; hitTeam = null; A.points += 1; T.points += 1; }
        else { msg = 'أخطأ الطرفان! ارتدت الطاقة وأصابت الاثنين.'; hitTeam = 'both'; }
      }
      this.logLine(msg);
      const strike = (victimSeat, dmg) => {
        const v = m.players[victimSeat];
        v.hp = Math.max(0, v.hp - dmg);
        if (v.hp <= 0 && !v.defeated) { v.defeated = true; this.logLine('💥 خرج ' + v.name + ' من المباراة!'); }
        const chip = document.getElementById('a2dChip' + victimSeat);
        if (chip) { chip.classList.add('hit'); setTimeout(() => chip.classList.remove('hit'), 650); }
        this.floatText(victimSeat, '-' + dmg, 'dmg');
      };
      if (hitTeam === 'T') strike(this.target, DMG);
      else if (hitTeam === 'A') strike(this.attacker, DMG);
      else if (hitTeam === 'both') { strike(this.attacker, MUT); strike(this.target, MUT); }
      try { window.KnowledgeGame.Sfx.play(hitTeam ? 'hitHeavy' : 'shieldBlock'); } catch (e) {}
      this.phase = 'resolve';
      this.renderBoardState();
      const explanation = (this.atkQ && this.atkQ.e) ? this.atkQ.e : '';
      const defExp = (this.style === 'classic' && this.defQ && this.defQ.e) ? this.defQ.e : '';
      this.panelHTML(
        '<div class="a2d-turn-banner">' + esc(msg) + '</div>' +
        '<div class="versus-result"><span>' + esc(A.name) + ': ' + (a ? '✓ صحيحة' : '✕ خاطئة') + '</span>' + (this.style === 'classic' ? '<span>' + esc(T.name) + ': ' + (d ? '✓ صحيحة' : '✕ خاطئة') + '</span>' : '') + '</div>' +
        (explanation ? '<details><summary>شرح الإجابة</summary><p class="lexp"><span>شرح:</span> ' + esc(explanation) + (defExp ? '<br>' + esc(defExp) : '') + '</p></details>' : '') +
        '<p class="a2d-hint">الجولة التالية…</p>'
      );
      if (isHost()) setTimeout(() => { try { publishSyncSnapshot(); } catch (e) {} }, 350);
      S.pendingResolve = setTimeout(() => {
        if (this.isOver()) { this.finish(); return; }
        this.nextTurn();
      }, 2300);
    },

    applyForfeit(idx) {
      const m = S.match; if (!m || !m.players[idx]) return;
      m.players[idx].hp = 0; m.players[idx].defeated = true;
      this.logLine('🏳️ انسحاب ' + m.players[idx].name);
      this.floatText(idx, '🏳️', 'dmg');
      this.renderBoardState();
      this.checkEnd();
    },
    checkEnd() {
      if (S.match && this.isOver()) { this.finish(); return true; }
      return false;
    },
    endByCards() { this.finish('نفد بنك الأسئلة قبل حسم المباراة'); },

    finish(reason) {
      this.clearTimer();
      if (S.pendingResolve) { clearTimeout(S.pendingResolve); S.pendingResolve = null; }
      if (S.pendingHandoff) { clearTimeout(S.pendingHandoff); S.pendingHandoff = null; }
      const m = S.match;
      const alive = m.players.map((p, i) => ({ p, i })).filter(({ p }) => !p.defeated && p.hp > 0);
      let winners = [];
      if (this.mode === 'teams') {
        const a0 = this.teamAlive(0), a1 = this.teamAlive(1);
        if (a0 && !a1) winners = m.players.filter((p) => p.team === 0).map((p) => p.name);
        else if (a1 && !a0) winners = m.players.filter((p) => p.team === 1).map((p) => p.name);
        else {
          const sum = [0, 1].map((t) => m.players.filter((p) => p.team === t).reduce((s, p) => s + Math.max(0, p.hp), 0));
          winners = sum[0] === sum[1] ? [] : m.players.filter((p) => p.team === (sum[0] > sum[1] ? 0 : 1)).map((p) => p.name);
        }
      } else {
        if (alive.length === 1) winners = [alive[0].p.name];
        else if (!alive.length) winners = [];
        else { const best = alive.slice().sort((a, b) => b.p.hp - a.p.hp || b.p.points - a.p.points)[0].p; winners = alive.filter(({ p }) => p.hp === best.hp && p.points === best.points).map(({ p }) => p.name); }
      }
      const rep = {
        matchId: this.matchId, kind: 'أونلاين — ' + (this.mode === 'teams' ? 'قتال الفرق' : 'المعركة الحرة'),
        grade: (S.room && S.room.state.gradeName) || '', subject: (S.room && S.room.state.subject) || '',
        arenaId: m.arenaId, mode: this.mode, style: this.style,
        players: m.players.map((p) => ({ name: p.name, hero: p.hero, health: Math.max(0, Math.round(p.hp)), points: p.points, correct: p.correct, wrong: p.wrong, team: p.team })),
        winners, endReason: reason || (winners.length ? (this.mode === 'teams' ? 'صمد فريق واحد' : 'بقي الفائز وحده في الساحة') : 'انتهت صحة الجميع'),
        log: this.log, finishedAt: new Date().toISOString()
      };
      if (isHost() && S.room) {
        S.room.state.status = 'finished';
        S.room.state.report = rep;
        S.room.state.matchSeed = null;
        publishRoomState();
      }
      showResultScreen(rep, false);
    }
  };

  /* ============================================================
     الإجراءات والربط (data-v5) + مغادرة المنزل + التشغيل الأولي
     ============================================================ */
  function exitToHome(msg) {
    try { stopHeartbeat(); stopMatchTick(); endOnlineMatchCleanup(); if (S.room) net().leaveRoom(); } catch (e) {}
    S.room = null;
    hideMatchHud();
    const appEl = document.getElementById('v3-app'); if (appEl) appEl.classList.remove('v3-hidden');
    const wrap = document.getElementById('wrap'); if (wrap) wrap.style.display = 'none';
    document.body.classList.remove('ph4-on', 'online-2d-match', 'v5-spectating-turn');
    const app = App();
    if (app) { app.screen = app.grade ? 'pick-type' : 'home'; app.stack = []; }
    try { window.__core.render(); } catch (e) {}
    if (msg) toast(msg);
  }

  function doHostStart() {
    const st = S.room && S.room.state;
    if (!isHost() || !st) return;
    const players = st.players || [];
    if (players.length < 2) { toast('تحتاج لاعبَين على الأقل لبدء المباراة.'); return; }
    if (!players.every((p) => p.ready)) { toast('انتظر حتى يجهز الجميع!'); return; }
    const matchPlayers = snapshotPlayersForMatch(st);
    if (st.mode === 'teams') matchPlayers.forEach((p, i) => { p.team = i % 2; });
    st.status = 'match';
    st.matchId = 'mm_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    st.matchSeed = (Math.random() * 0xffffffff) >>> 0;
    st.matchPlayers = matchPlayers;
    publishRoomState();
    startOnlineMatch(st, false);
  }

  function countdownOverlay(arenaName, done) {
    let el = document.getElementById('v5CountdownOverlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v5CountdownOverlay';
      document.body.appendChild(el);
    }
    el.innerHTML = '<div><div class="kicker" style="margin-bottom:8px">' + esc(arenaName || 'المعركة') + '</div><div class="cd-num" id="v5CdNum">3</div><div style="font-size:17px;opacity:.85">استعد…</div></div>';
    el.classList.add('on');
    let n = 3;
    const tick = () => {
      const numEl = document.getElementById('v5CdNum');
      if (n === 0) {
        if (numEl) numEl.textContent = 'GO! ⚔️';
        setTimeout(() => { el.classList.remove('on'); }, 650);
        return;
      }
      if (numEl) { numEl.textContent = String(n); numEl.style.animation = 'none'; void numEl.offsetWidth; numEl.style.animation = ''; }
      n--;
      setTimeout(tick, 750);
    };
    tick();
  }

  /* ---------- نسخ الرابط/المشاركة ---------- */
  function copyText(text) {
    const done = () => toast('📋 نُسخ الرابط — الصقه في أي مكان!');
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done).catch(done); return; }
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove(); done();
    } catch (e) { toast('تعذر النسخ — انسخ الكود يدويًا: ' + text); }
  }

  /* ---------- معالجات الأزرار ---------- */
  const onClick = (ev) => {
    const t = ev.target.closest('[data-v5]');
    if (!t) return;
    ev.preventDefault();
    const a = t.dataset.v5;
    const w = S.WIZ;

    if (a === 'back') {
      if (S.view === 'online-create') { if (w && w.step > 0) { w.step--; renderWiz(); return; } openHub(); return; }
      exitToHome(); return;
    }
    if (a === 'to-dashboard') { exitToHome(); return; }
    if (a === 'open-create') { S.WIZ = defaultWiz(); const ap = App(); if (ap && ap.chosen && ap.chosen.size) S.WIZ.step = 1; renderWiz(); return; }
    if (a === 'open-join') { renderJoin(); return; }
    if (a === 'quick-join') {
      const inp = document.getElementById('v5QuickJoin');
      S.joinPrefill = inp ? String(inp.value || '').trim().toUpperCase() : '';
      renderJoin();
      return;
    }
    if (a === 'toggle-theme') {
      const light = document.body.classList.toggle('v5-light-theme');
      try { localStorage.setItem('batal-v5-theme', light ? 'light' : 'royal'); } catch (e) {}
      return;
    }
    if (a === 'to-lobby') { renderLobby(); return; }

    /* --- المعالج --- */
    if (a === 'wiz-grade') { w.gradeKey = t.dataset.grade; w.lessonIds = null; if (!withGrade(w.gradeKey, renderWiz)) renderWiz(); return; }
    if (a === 'wiz-all') { w.lessonIds = null; renderWiz(); return; }
    if (a === 'wiz-none') { w.lessonIds = []; renderWiz(); return; }
    if (a === 'wiz-next') {
      if (w.step === 0 && wizScopeCount() < 1) { toast('اختر درسًا واحدًا على الأقل!'); return; }
      if (w.step === 3 && !String(w.name || '').trim()) { toast('اكتب اسمك أولًا!'); return; }
      w.step = Math.min(WIZ_STEPS.length - 1, w.step + 1); renderWiz(); return;
    }
    if (a === 'wiz-prev') { w.step = Math.max(0, w.step - 1); renderWiz(); return; }
    if (a === 'wiz-arena') { w.arenaId = t.dataset.arena; renderWiz(); return; }
    if (a === 'wiz-style') { w.style = t.dataset.style === 'direct' ? 'direct' : 'classic'; renderWiz(); return; }
    if (a === 'wiz-mode') { w.mode = t.dataset.mode === 'teams' ? 'teams' : 'free'; renderWiz(); return; }
    if (a === 'wiz-maxp') { w.maxPlayers = Math.max(2, Math.min(8, Number(t.dataset.n) || 4)); renderWiz(); return; }
    if (a === 'wiz-hero') { w.hero = t.dataset.hero; renderWiz(); return; }
    if (a === 'wiz-create-room') { createRoomFromWizard(); return; }
    if (a === 'wiz-save-room') {
      const st = S.room && S.room.state; if (!st || !isHost()) { exitToHome(); return; }
      const g = wizGrade();
      st.gradeKey = g.key; st.gradeSource = g.sourceGrade; st.gradeName = g.grade; st.subject = g.subject;
      st.lessonIds = w.lessonIds ? w.lessonIds.slice() : null;
      st.arenaId = w.arenaId; st.style = w.style; st.mode = w.mode; st.maxPlayers = w.maxPlayers;
      st.status = 'lobby'; st.matchId = null; st.matchSeed = null; st.matchPlayers = null; st.report = null;
      publishRoomState();
      toast('حُفظت التعديلات ونُشرت على الغرفة ✓');
      renderLobby();
      return;
    }

    /* --- مشاركة الرابط --- */
    if (a === 'share-copy') { copyText(roomInviteLink(S.room.code)); return; }
    if (a === 'share-wa') { window.open('https://wa.me/?text=' + encodeURIComponent(roomInviteText(S.room.code)), '_blank', 'noopener'); return; }
    if (a === 'share-system') {
      const link = roomInviteLink(S.room.code);
      if (navigator.share) { navigator.share({ title: 'بطل المعرفة — غرفة لعب', text: roomInviteText(S.room.code), url: link }).catch(() => {}); }
      else copyText(link);
      return;
    }

    /* --- اللوبي --- */
    if (a === 'lobby-ready') {
      const st = S.room && S.room.state; if (!st) return;
      const me = meInRoster(); if (!me) { toast('جارٍ الاتصال بالغرفة…'); return; }
      if (isHost()) {
        st.players = st.players.map((p) => p.peerId === myPeerId() ? { ...p, ready: !p.ready } : p);
        publishRoomState(); renderLobby();
      } else {
        st.players = st.players.map((p) => p.peerId === myPeerId() ? { ...p, ready: !p.ready } : p);
        renderLobby();
        net().publishEvent(S.room.code, { type: 'READY_TOGGLE', peerId: myPeerId() });
      }
      return;
    }
    if (a === 'lobby-start') { doHostStart(); return; }
    if (a === 'lobby-leave') { if (S.room) net().publishEvent(S.room.code, { type: 'LEAVE_ROOM', peerId: myPeerId() }); exitToHome(); return; }
    if (a === 'lobby-end-room') {
      if (S.room) { net().publishEvent(S.room.code, { type: 'ROOM_CLOSED', byPeerId: myPeerId() }); net().clearRetained(S.room.code); }
      exitToHome('أُنهيت الغرفة — شكرًا للعب معًا! 🎮'); return;
    }
    if (a === 'lobby-force-close') {
      if (S.room) { net().publishEvent(S.room.code, { type: 'FORCE_CLOSE', byPeerId: myPeerId() }); net().clearRetained(S.room.code); }
      exitToHome('أُغلقت الغرفة (المضيف غير متصل).'); return;
    }
    if (a === 'lobby-change-hero') { renderHeroPickerForLobby(); return; }
    if (a === 'lobby-pick-hero') {
      const st = S.room && S.room.state; if (!st) return;
      const hero = t.dataset.hero;
      IDENTITY.hero = hero; saveIdentity(IDENTITY);
      if (isHost()) { st.players = st.players.map((p) => p.peerId === myPeerId() ? { ...p, hero } : p); publishRoomState(); }
      else { st.players = st.players.map((p) => p.peerId === myPeerId() ? { ...p, hero } : p); net().publishEvent(S.room.code, { type: 'PICK_HERO', peerId: myPeerId(), hero }); }
      renderHeroPickerForLobby();
      return;
    }
    if (a === 'lobby-edit-setup') {
      const st = S.room && S.room.state; if (!st || !isHost()) return;
      const gradeKey = (GRADES.find((g) => g.sourceGrade === st.gradeSource) || GRADES[0]).key;
      S.WIZ = { ...defaultWiz(), editRoom: true, step: 0, gradeKey, lessonIds: st.lessonIds ? st.lessonIds.slice() : null, arenaId: st.arenaId, style: st.style, mode: st.mode, maxPlayers: st.maxPlayers };
      renderWiz();
      return;
    }

    /* --- الانضمام --- */
    if (a === 'join-hero') { IDENTITY.hero = t.dataset.hero; saveIdentity(IDENTITY); renderJoin(); return; }
    if (a === 'join-do') {
      const code = (document.getElementById('v5JoinCode') || {}).value || '';
      const name = (document.getElementById('v5JoinName') || {}).value || '';
      joinRoomFlow(code, name, IDENTITY.hero);
      return;
    }

    /* --- المباراة --- */
    if (a === 'board-pick') { netPick(Number(t.dataset.i), false); return; }
    if (a === 'board-answer') { netAnswer(Number(t.dataset.i), false); return; }
    if (a === 'hud-forfeit') {
      if (confirm('الانسحاب من المباراة؟ ستُحسب خسارتك.')) { publishRaw({ type: 'MATCH_FORFEIT', peerId: myPeerId() }); applyForfeit(myPeerId()); }
      return;
    }
    if (a === 'hud-react' || a === 'react') { const emoji = t.dataset.emoji || '🔥'; if (S.room) net().publishEvent(S.room.code, { type: 'MATCH_REACTION', emoji, name: IDENTITY.name || 'لاعب' }); flyReaction(emoji, 'أنت'); return; }
    if (a === 'chat') { const text = t.dataset.text || ''; if (S.room && text) net().publishEvent(S.room.code, { type: 'MATCH_CHAT', name: IDENTITY.name || 'لاعب', text }); return; }

    /* --- بعد المباراة --- */
    if (a === 'rematch') {
      const st = S.room && S.room.state; if (!st || !isHost()) return;
      const matchPlayers = snapshotPlayersForMatch(st);
      if (st.mode === 'teams') matchPlayers.forEach((p, i) => { p.team = i % 2; });
      st.status = 'match'; st.matchId = 'mm_' + now().toString(36) + '_' + Math.random().toString(36).slice(2, 6); st.matchSeed = (Math.random() * 0xffffffff) >>> 0; st.matchPlayers = matchPlayers; st.report = null;
      publishRoomState();
      startOnlineMatch(st, false);
      return;
    }
    if (a === 'rematch-change') { const stBtn = t; const st2 = S.room && S.room.state; if (st2 && isHost()) { const gradeKey = (GRADES.find((g) => g.sourceGrade === st2.gradeSource) || GRADES[0]).key; S.WIZ = { ...defaultWiz(), editRoom: true, step: 0, gradeKey, lessonIds: st2.lessonIds ? st2.lessonIds.slice() : null, arenaId: st2.arenaId, style: st2.style, mode: st2.mode, maxPlayers: st2.maxPlayers }; renderWiz(); } return; }
  };

  const onChange = (ev) => {
    const t = ev.target.closest('[data-v5-change]');
    if (!t || !S.WIZ) return;
    const w = S.WIZ;
    const kind = t.dataset.v5Change;
    const g = wizGrade();
    const allLessonIds = unitsForGrade(g.sourceGrade).flatMap((u) => u.lessons.map((l) => l.id));
    const cur = w.lessonIds === null ? new Set(allLessonIds) : new Set(w.lessonIds);
    if (kind === 'wiz-lesson') {
      const id = t.dataset.lesson;
      if (t.checked) cur.add(id); else cur.delete(id);
      w.lessonIds = cur.size === allLessonIds.length ? null : [...cur];
      renderWiz();
      return;
    }
    if (kind === 'wiz-unit') {
      const u = unitsForGrade(g.sourceGrade).find((x) => x.id === t.dataset.unit);
      if (u) for (const l of u.lessons) { if (t.checked) cur.add(l.id); else cur.delete(l.id); }
      w.lessonIds = cur.size === allLessonIds.length ? null : [...cur];
      renderWiz();
    }
  };

  function openHub() { renderOnlineHub(); }

  document.addEventListener('click', onClick, true);
  document.addEventListener('change', onChange, true);

  /* ---------- ربط شبكة الحالة (شارة الاتصال) ---------- */
  function watchNetStatus() {
    if (!window.BatalNet || !window.BatalNet.onStatusChange) return;
    window.BatalNet.onStatusChange(() => {
      const pill = document.getElementById('v5NetPill');
      if (pill) {
        const st = window.BatalNet.getStatus();
        pill.innerHTML = '<span class="v5-dot ' + (st.connected ? '' : 'connecting') + '"></span><span>' + esc(st.label) + '</span>';
      }
    });
  }

  /* ---------- كشف غرفة من الرابط عند فتح الصفحة ---------- */
  function detectRoomInUrl() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      let code = params.get('room');
      if (!code) {
        const m = (window.location.pathname || '').match(/\/room\/([A-Za-z0-9]{6})\/?/);
        if (m) code = m[1];
      }
      if (code) {
        code = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        if (code.length === 6) return code;
      }
    } catch (e) {}
    return '';
  }
  function bootFromUrlRoom() {
    const code = detectRoomInUrl();
    if (!code) return;
    S.joinPrefill = code;
    // انتظر اكتمال تحميل اللعبة ثم افتح شاشة الانضمام
    const open = () => { try { renderJoin(); toast('تم العثور على كود الغرفة — أكمل الدخول 🎮'); } catch (e) {} };
    if (document.readyState === 'complete') setTimeout(open, 700);
    else window.addEventListener('load', () => setTimeout(open, 700));
  }

  /* ---------- واجهة برمجية عامة ---------- */
  const api = {
    open: () => openHub(),
    openCreate: () => { S.WIZ = defaultWiz(); renderWiz(); },
    openJoin: renderJoin,
    is3DMatchActive: () => !!(S.match && S.match.is3D),
    isMatchActive: () => !!S.match,
    getMatchContext: () => (S.match ? { matchId: S.match.matchId, arenaId: S.match.arenaId, mySeat: matchPlayerIndex(), isHost: isHost() } : null),
    on3DDuelReady: function () { refreshHud(); startMatchTick(); updateSpectatorLock(); },
    handleLocal3DPick: (i) => netPick(i, false),
    handleLocal3DAnswer: (c) => netAnswer(c, false),
    after3DStateChange: after3DChange,
    exitToHome
  };

  try { if (localStorage.getItem('batal-v5-theme') === 'light') document.body.classList.add('v5-light-theme'); } catch (e) {}
  watchNetStatus();
  bootFromUrlRoom();

  return api;
})();


