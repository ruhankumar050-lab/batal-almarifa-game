/* ===== المرحلة 3–4 (4.0): مركز الأوضاع + تحديات الزعماء + ساحة التدريب — واجهات فوق الطبقة الأساسية ===== */
(function () {
  'use strict';
  const KG = () => window.KnowledgeGame, C = () => window.__core;
  const PROG = () => window.PH3_PROG, AB = () => window.PH3_AB;
  const PH3 = window.PH3; Object.assign(PH3.training, { hero: null, dummy: null, st: null }); Object.assign(PH3.boss, { pending: 0, level: 0 });
  const toast = t => { try { KG().UI.toast(t); } catch (e) { } };
  const esc = s => C().esc(s);

  /* ---------------- أوضاع اللعب ---------------- */
  const MODES = [
    { id: 'solo', ic: '⚔', n: 'اللعب الفردي', d: 'رحلة القتال الأصلية: جنود ثم زعيم في كل فصل، وكل إجابة صحيحة ضربة.', who: 'لاعب واحد', how: 'اختر الدروس ثم بطلك وابدأ.', st: 'ready', act: 'solo' },
    { id: 'boss', ic: '👑', n: 'تحديات الزعماء', d: 'واجه زعيمًا مباشرة بثلاث مراحل: درع المعرفة وهجمات أقوى كلما قلّت صحته.', who: 'لاعب واحد', how: 'اختر الزعيم والبطل ثم الدروس.', st: 'ready', act: 'hub-boss' },
    { id: 'teams2', ic: '✦', n: 'قتال الفرق 2 ضد 2', d: 'فريقان من لاعبين؛ صاحب الدور يختار خصمه بنفسه ويؤكد المواجهة.', who: '4 لاعبين', how: 'اختر الدروس ثم الفريقين.', st: 'ready', act: 'hub-teams2' },
    { id: 'teams3', ic: '✦', n: 'قتال الفرق 3 ضد 3', d: 'ثلاثة ضد ثلاثة في الحلبة نفسها؛ تناوب بين الأحياء وحرية اختيار الخصم.', who: '6 لاعبين', how: 'اختر الدروس ثم الفريقين.', st: 'ready', act: 'hub-teams3' },
    { id: 'free', ic: '⚔', n: 'المعركة الحرة', d: 'كل لاعب ضد الجميع: المهاجم يختار خصمه، والأخير الصامد أو الأعلى صحة يفوز.', who: '3–10 لاعبين على جهاز واحد (تناوب)', how: 'اختر الدروس ثم اللاعبين والشخصيات.', st: 'ready', act: 'hub-free' },
    { id: 'bottle', ic: '◉', n: 'وضع الزجاجة', d: 'تدور الزجاجة فتختار لاعبًا يجيب؛ هجمات حقيقية من محرك القتال.', who: '3–10 لاعبين (تناوب)', how: 'اختر الدروس ثم اللاعبين.', st: 'ready', act: 'hub-bottle' },
    { id: 'duel', ic: '🏛', n: 'المصارعة الرومانية', d: 'حلبة واحدة، أنت ضد أبطال خارقين بذكاء حقيقي: يقرب، يتفادى ضربتك، ويهجم في اللحظة اللي تكون فيها مكشوف.', who: 'لاعب واحد', how: 'اختر الصعوبة وعدد الخصوم ثم ابدأ.', st: 'ready', act: 'hub-duel' },
    { id: 'train', ic: '🎯', n: 'ساحة التدريب', d: 'جرّب الحركة والكاميرات والدفاع والقدرة أمام دمية لا تهزم، دون أي أثر على نتائجك.', who: 'لاعب واحد', how: 'اختر البطل وابدأ التدريب.', st: 'ready', act: 'hub-train' },
    { id: 'exam', ic: '✎', n: 'الامتحان', d: 'امتحان مباشر أو قتالي من النطاق المحدد مع تقرير مفصل.', who: 'لاعب واحد', how: 'اختر الدروس وعدد الأسئلة.', st: 'ready', act: 'exam-setup' },
    { id: 'review', ic: '📘', n: 'مراجعة الدروس والأخطاء', d: 'مراجعة درس بدرس مع الشرح، دون خلطها بنتائج اللعب.', who: 'لاعب واحد', how: 'اختر درسًا.', st: 'ready', act: 'practice' }
  ];
  const STATUS = { ready: ['جاهز', 'ph3-ready'], dev: ['قيد التطوير', 'ph3-dev'] };

  const CSS = `
.ph3-hub{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin:14px 0}
.ph3-card{display:flex;flex-direction:column;gap:6px;text-align:start;padding:14px;border-radius:14px;border:1px solid rgba(255,209,102,.35);background:rgba(18,26,48,.92);color:#fff;cursor:pointer;min-height:150px;font:inherit}
.ph3-card:disabled{opacity:.55;cursor:not-allowed}
.ph3-card .ph3-ic{font-size:26px}.ph3-card b{font-size:17px;color:#ffd166}.ph3-card small{color:#c9d3ea;line-height:1.6}.ph3-card em{font-style:normal;font-size:12px;color:#9fe8b0}
.ph3-chip{align-self:flex-start;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:800;border:1px solid currentColor}
.ph3-ready{color:#7be0a0}.ph3-dev{color:#ffb86b}
.ph3-bossgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin:12px 0}
.ph3-boss{padding:12px;border-radius:12px;border:2px solid rgba(255,255,255,.15);background:rgba(18,26,48,.92);color:#fff;text-align:start;cursor:pointer;font:inherit;min-height:96px}
.ph3-boss[aria-pressed=true]{border-color:#ffd166;background:rgba(60,48,10,.9)}.ph3-boss b{display:block;color:#ffd166}.ph3-boss small{color:#c9d3ea}
.ph3-rules{line-height:1.9}.ph3-rules li{margin:4px 0}
#probar{align-items:flex-end}body.arena-mode #probar{bottom:auto;top:96px;left:12px}#probar:has(#bossphase:not(:empty)){bottom:72px}#bossphase{max-width:min(36vw,226px)}#bossphase{white-space:normal;overflow-wrap:anywhere;line-height:1.4;min-width:0;overflow:hidden}.bpgoal{display:inline}@media (max-width:700px){#bossphase .bpgoal{display:none}}
.ph3-bar{height:12px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden;margin:8px 0}.ph3-bar i{display:block;height:100%;background:linear-gradient(90deg,#ffd166,#ff8a5b)}
.ph3-lvl{display:flex;gap:12px;align-items:baseline;font-size:20px}.ph3-lvl span{color:#ffd166}
.ph3-ach{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}.ph3-a{padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.15);display:flex;flex-direction:column;gap:3px}.ph3-a.on{border-color:#ffd166;background:rgba(60,48,10,.6)}.ph3-a.off{opacity:.7}.ph3-a small{color:#c9d3ea}.ph3-a em{font-style:normal;font-size:12px}
.abbtn{display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:12px;border:2px solid rgba(123,224,160,.5);background:rgba(10,30,24,.9);color:#fff;font:inherit;font-size:13px;font-weight:800;cursor:pointer;min-height:44px}
.abbtn.hidden{display:none}.abbtn.ready{border-color:#7be0a0;box-shadow:0 0 12px rgba(123,224,160,.5)}.abbtn.cool{border-color:#8aa0ff;opacity:.85}.abbtn.low{border-color:#ffb86b;opacity:.85}.abbtn .ast{font-size:11px;opacity:.9}
#trainPanel{position:fixed;z-index:70;top:54px;inset-inline-start:8px;width:min(330px,calc(100vw - 16px));max-height:calc(100vh - 70px);overflow:auto;background:rgba(10,16,32,.94);border:1px solid rgba(255,209,102,.5);border-radius:14px;padding:10px;color:#fff;direction:rtl;font-size:13px;display:flex;flex-direction:column;gap:6px}
#trainPanel h3{margin:0;font-size:15px;color:#ffd166}#trainPanel .tr-row{display:flex;flex-wrap:wrap;gap:6px}#trainPanel button{min-height:40px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(30,44,80,.95);color:#fff;font:inherit;font-weight:800;cursor:pointer;flex:1 1 44%}
#trainPanel button:disabled{opacity:.5}#trainPanel .tr-note{color:#c9d3ea;line-height:1.6}#trainPanel .tr-q .opt{display:block;width:100%;text-align:start;margin:4px 0}#trainPanel .tr-q .opt.right{border-color:#7be0a0}#trainPanel .tr-q .opt.wrong{border-color:#ff7a7a}
#trainPanel.tr-small{top:56px;bottom:8px;left:8px;right:8px;inset-inline-start:8px;width:auto;max-height:none;z-index:95}#trainPanel.tr-small.collapsed{display:none}
#trToggle{position:fixed;z-index:96;top:6px;left:6px;min-width:46px;min-height:46px;padding:4px 10px;border-radius:12px;border:2px solid #ffd166;background:rgba(10,16,32,.92);color:#fff;font:inherit;font-weight:800;cursor:pointer}
`;
  (function () { const s = document.createElement('style'); s.id = 'ph3-css'; s.textContent = CSS; document.head.appendChild(s); })();

  const UI3 = window.PH3UI = {};
  const heroList = () => { const K = KG(); return C().actors().filter(a => K.HUM[a.id]); };
  const heroOptions = sel => heroList().map(h => '<option value="' + esc(h.id) + '"' + (h.id === sel ? ' selected' : '') + '>' + esc(h.name) + (h.historic ? ' · تاريخي' : '') + '</option>').join('');

  /* ---------------- شاشات ---------------- */
  const LANE_SOLO = ['hub-adv', 'solo', 'hub-boss', 'hub-duel', 'hub-train', 'practice'];
  const LANE_TEAM = ['hub-teams2', 'hub-teams3', 'hub-free', 'hub-bottle'];
  function renderHub(group) {
    const c = C(), app = c.app; app.hubPreset = null;
    group = group || app.hubGroup || 'solo'; app.hubGroup = group;
    const isTeam = group === 'team';
    const laneName = isTeam ? 'اللعب الجماعي' : 'اللعب الفردي';
    const laneIntro = isTeam ? 'أوضاع تحتاج أكثر من لاعب على نفس الجهاز بالتناوب — بنطاق الدروس الذي تختاره أنت فقط.' : 'كل وضع يستخدم نطاق الدروس الذي تختاره أنت فقط — رحلتك أنت والبطل وأسئلة من اختيارك.';
    const laneActs = isTeam ? LANE_TEAM : LANE_SOLO;
    const laneModes = MODES.filter(function (m) { return laneActs.indexOf(m.act) !== -1; });
    const switcher = '<div class="ph3-lane-switch" role="group" aria-label="تبديل قسم اللعب"><button class="btn btn-outline" data-action="solo-hub" style="' + (!isTeam ? 'border-color:var(--v3-gold);box-shadow:0 0 0 2px rgba(255,209,102,.35)' : '') + '">👤 اللعب الفردي</button><button class="btn btn-outline" data-action="team-hub" style="' + (isTeam ? 'border-color:var(--v3-gold);box-shadow:0 0 0 2px rgba(255,209,102,.35)' : '') + '">👥 اللعب الجماعي</button></div>';
    const onlineCard = false ? '<button class="ph3-card ph3-online-card" type="button" data-v5="open-create"><span class="ph3-ic" aria-hidden="true">🛜</span><b>أونلاين مع الأصدقاء</b><span class="ph3-chip ph3-ready">جاهز</span><small>غرفة مباشرة بالرابط — الصف والدروس والحلبة وعدد اللاعبين تحت إرادتك، وكل لاعب من جهازه.</small><em>أنشئ غرفتك وشارك الكود — أنت تحدد كل التفاصيل</em></button>' : '';
    c.content(c.backBar(laneName) + '<main class="page-wrap"><div class="section-intro"><span class="kicker">' + esc(app.grade.grade) + ' · ' + esc(app.grade.subject || '') + '</span><h1>' + laneName + '</h1><p>' + esc(laneIntro) + '</p></div>' + switcher +
      (app.notice ? '<div class="notice">' + esc(app.notice) + '</div>' : '') +
      '<div class="ph3-hub">' + onlineCard + laneModes.map(m => { const [lbl, cls] = STATUS[m.st]; return '<button class="ph3-card" type="button" data-action="' + (m.st === 'ready' ? m.act : 'hub-dev') + '"' + (m.st !== 'ready' ? ' disabled aria-disabled="true"' : '') + '>' +
        '<span class="ph3-ic" aria-hidden="true">' + m.ic + '</span><b>' + esc(m.n) + '</b><span class="ph3-chip ' + cls + '">' + lbl + '</span><small>' + esc(m.d) + '</small><em>' + esc(m.who) + ' — ' + esc(m.how) + '</em></button>'; }).join('') + '</div>' +
      '<div class="button-row">' + c.btn('التقدم والمستويات', 'progress', 'btn btn-outline') + c.btn('العودة إلى القائمة الرئيسية', 'dashboard', 'btn btn-outline') + '</div></main>');
  }
  function bossRules() {
    return '<ol class="ph3-rules"><li><b>الهدف:</b> أسقط صحة الزعيم إلى الصفر قبل أن تنتهي صحتك.</li>' +
      '<li><b>كل إجابة صحيحة</b> تمنحك ضربة على الزعيم، و<b>كل إجابة خاطئة</b> تجعل الزعيم يهاجمك — ثم يظهر لك الشرح لتتعلم.</li>' +
      '<li><b>المرحلة 1</b> (صحة الزعيم فوق 65٪): هجمات تمهيدية بسيطة.</li>' +
      '<li><b>المرحلة 2</b> (من 65٪ إلى 32٪): يظهر <b>درع المعرفة</b>؛ أول إجابة صحيحة تكسره وتمنحك ضربة إضافية، وهجمات الزعيم تقوى.</li>' +
      '<li><b>المرحلة 3</b> (أقل من 32٪): الزعيم يستخدم هجمات حاسمة أقوى؛ فكّر قبل أن تجيب.</li>' +
      '<li>في الأعلى يظهر <b>مؤشر المرحلة</b> والهدف التالي. استخدم <b>قدرة بطلك</b> (زر ✨ أو مفتاح E) بحكمة: لها طاقة وتبريد.</li>' +
      '<li>بعد الفوز أو الخسارة يظهر تقرير بالصحيح والخطأ، ويمكنك إعادة المحاولة. ليس لتحدي الزعيم أثر على حفظ الحملة.</li></ol>';
  }
  function renderBossHub() {
    const c = C(), app = c.app, K = KG(); if (!c.requireProfile()) return;
    const sel = app.hubBossLevel || 1, hero = app.hubHero || (K.Save.data && K.Save.data.hero) || 'spider';
    const best = (PROG().data() || {}).bossBest || {};
    c.content(c.backBar('تحديات الزعماء') + '<main class="page-wrap"><div class="section-intro"><span class="kicker">ثلاث مراحل لكل زعيم</span><h1>تحديات الزعماء</h1><p>اختر الزعيم ثم بطلك، ثم الدروس التي ستأتي منها الأسئلة.</p></div>' +
      '<div class="panel"><h2>قواعد التحدي</h2>' + bossRules() + '</div>' +
      '<div class="ph3-bossgrid" role="group" aria-label="اختيار الزعيم">' + K.LEVELS.map((L, i) => { const b = best[i + 1]; return '<button class="ph3-boss" type="button" data-action="boss-pick" data-level="' + (i + 1) + '" aria-pressed="' + (sel === i + 1) + '"><b>' + (i + 1) + '. ' + esc((K.HUM_BOSSES[L.boss] || {}).name || L.boss) + '</b><small>' + esc(L.unitName || '') + '</small><small>' + (b ? 'هزمته ' + b.wins + ' مرة — أفضل تقييم ' + '★'.repeat(b.stars || 0) + '☆'.repeat(Math.max(0, 3 - (b.stars || 0))) : 'لم تهزمه بعد') + '</small></button>'; }).join('') + '</div>' +
      '<div class="panel"><label>بطلك <select id="hubHero">' + heroOptions(hero) + '</select></label><p class="muted" id="hubAbil"></p>' +
      '<div class="button-row">' + c.btn('اختيار الدروس وبدء التحدي', 'boss-go', 'btn btn-gold btn-large') + c.btn('رجوع لمركز الأوضاع', 'hub', 'btn btn-outline') + '</div></div></main>');
    const hs = document.getElementById('hubHero'), ab = document.getElementById('hubAbil');
    const upd = () => { const d = AB().def(hs.value); app.hubHero = hs.value; ab.textContent = 'قدرة البطل: ' + d.icon + ' ' + d.name + ' — ' + d.desc + ' (طاقة ' + d.cost + '، تبريد ' + d.cd + ' ث)'; };
    hs.addEventListener('change', upd); upd();
  }
  function renderTrainHub() {
    const c = C(), app = c.app, K = KG(); if (!c.requireProfile()) return;
    const hero = app.hubHero || (K.Save.data && K.Save.data.hero) || 'spider', n = app.scopeConfig && app.hubTrainScope ? app.scopeConfig.questions.length : 0;
    c.content(c.backBar('ساحة التدريب') + '<main class="page-wrap"><div class="section-intro"><span class="kicker">آمنة: لا تؤثر على النتائج الرسمية ولا الخبرة</span><h1>ساحة التدريب</h1><p>تتدرب على الحركة والكاميرات والهجوم اليدوي وقدرة البطل أمام دمية لا تهزم. تُسجَّل نتائج التدريب منفصلة.</p></div>' +
      (app.notice ? '<div class="notice">' + esc(app.notice) + '</div>' : '') +
      '<div class="panel"><label>بطلك <select id="hubHero">' + heroOptions(hero) + '</select></label><p class="muted" id="hubAbil"></p>' +
      '<p>أسئلة التدريب: ' + (n ? '<b>' + n + ' سؤالًا</b> من الدروس التي اخترتها فقط.' : 'لم تختر دروسًا؛ يمكنك التدريب على القتال دون أسئلة، أو اختيار دروس لتفعيل زر «سؤال تدريبي».') + '</p>' +
      '<div class="button-row">' + c.btn('اختيار دروس للأسئلة التدريبية', 'train-scope', 'btn btn-outline') + c.btn('بدء التدريب', 'train-go', 'btn btn-gold btn-large') + c.btn('رجوع لمركز الأوضاع', 'hub', 'btn btn-outline') + '</div></div></main>');
    const hs = document.getElementById('hubHero'), ab = document.getElementById('hubAbil');
    const upd = () => { const d = AB().def(hs.value); app.hubHero = hs.value; ab.textContent = 'قدرة البطل: ' + d.icon + ' ' + d.name + ' — ' + d.desc; };
    hs.addEventListener('change', upd); upd();
  }

  UI3.render = function (screen) {
    if (screen === 'hub') { renderHub(); return true; }
    if (screen === 'boss-hub') { renderBossHub(); return true; }
    if (screen === 'train-hub') { renderTrainHub(); return true; }
    return false;
  };
  UI3.progressHTML = function () { try { return PROG().html(); } catch (e) { return ''; } };

  /* ---------------- تجهيز المحرك بنطاق وحفظ مستقل ---------------- */
  function prepareCore(kind) {
    const c = C(), K = KG(), app = c.app, scope = app.scopeConfig;
    if (!scope || !scope.questions || !scope.questions.length) return false;
    if (!c.installCoreScope(scope.questions, scope) || !c.activateCoreSave(scope)) { c.restoreCoreBank(); app.notice = 'تعذر تجهيز نطاق الأسئلة.'; return false; }
    K.Save.KEY = K.Save.KEY + (kind === 'boss' ? '-boss' : '-train'); K.Save.load();
    app.gameInCore = true; app.returnScreen = kind === 'boss' ? 'boss-hub' : 'train-hub';
    document.getElementById('v3-app').classList.add('v3-hidden'); document.body.classList.add('v3-core-active');
    const wrap = document.getElementById('wrap'); if (wrap) wrap.style.display = '';
    K.Game.userPause = false; K.Game.timerOn = false; return true;
  }
  UI3.bossStart = function (L, hero) {
    const K = KG(), G = K.Game, d = K.Save.data, conf = K.LEVELS[L - 1]; if (!conf) return false;
    try { K.UI.hideOverlay(); } catch (e) { }
    d.hero = hero || d.hero || 'spider'; d.heroColor = 'default'; d.level = L; d.phase = 'boss'; d.bossLevel = L; d.bossHp = conf.hp; d.soldierIndex = conf.soldiers; d.heroHp = 100; d.power = 0; d.combo = 0; d.score = 0;
    d.levelStats = { correct: 0, wrong: 0 }; d.seenIntro = Object.assign({}, d.seenIntro || {}); d.seenIntro[L] = 1; d.levelLog = []; d.charges = {};
    try { K.QE.reset(); } catch (e) { }
    G.mode = 'sp'; G.maxHeroHp = 100; G.score = 0; G.power = 0; G.level = L; PH3.boss.active = true; PH3.boss.level = L; PROG().streak = 0;
    try { K.Save.save(); } catch (e) { }
    G.startLevel(L, true); PROG().mode('boss'); return true;
  };
  function bossLaunch() {
    const c = C(), app = c.app; const sc = app.scopeConfig;
    if (!sc || !sc.questions || !sc.questions.length) { app.notice = 'اختر درسًا واحدًا على الأقل.'; app.screen = 'solo-setup'; c.render(); return; }
    if (!prepareCore('boss')) { c.render(); return; }
    UI3.bossStart(app.hubBossLevel || 1, app.hubHero || 'spider');
  }

  /* ---------------- ساحة التدريب ---------------- */
  const T = PH3.training;
  function trainLaunch() {
    const c = C(), app = c.app, K = KG();
    const rows = (app.hubTrainScope && app.scopeConfig && app.scopeConfig.questions) || [];
    if (rows.length) { if (!prepareCore('train')) { c.render(); return; } }
    else {
      /* دون أسئلة: حفظ تدريب مستقل فقط */
      K.Save.KEY = 'batal3-train-' + (app.profile.profileId || 'x'); K.Save.load();
      app.gameInCore = true; app.returnScreen = 'train-hub'; document.getElementById('v3-app').classList.add('v3-hidden'); document.body.classList.add('v3-core-active'); const w = document.getElementById('wrap'); if (w) w.style.display = '';
    }
    UI3.trainStart(app.hubHero || 'spider', rows);
  }
  UI3.trainStart = function (heroKey, rows) {
    const K = KG(), A = K.Arena, G = K.Game, ctrl = window.WFX && WFX.CTRL;
    const dk = ['batman', 'ironman', 'spider'].find(k => k !== heroKey);
    A.start({ mode: 'free', players: [{ name: 'أنت', hero: heroKey }, { name: 'دمية التدريب', hero: dk }], cards: [] });
    G.clearTimers(); A.phase = 'train';
    T.active = true; T.hero = A.actors[0]; T.dummy = A.actors[1]; T.busy = false;
    T.st = { hits: 0, taken: 0, dealt: 0, received: 0, correct: 0, wrong: 0 };
    T.rows = (rows || []).filter(r => r && r.type === 'mcq' && Array.isArray(r.options) && r.options.length >= 2); T.order = shuffleIdx(T.rows.length); T.ptr = 0;
    T.oldAm = ctrl && ctrl.am ? ctrl.am.slice() : null; if (ctrl && ctrl.am) { ctrl.am[0] = 'manual'; ctrl.am[1] = 'auto'; }
    G.power = 60; try { K.UI.syncStatus(); } catch (e) { }
    document.body.classList.add('ph3-train'); try { A.syncHud(T.hero, T.dummy); K.UI.setEnemyName('دمية التدريب', 60, 60); } catch (e) { }
    buildPanel(); PROG().mode('training'); return true;
  };
  function shuffleIdx(n) { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function ctl() { return window.WFX && WFX.CTRL; }
  function helpText() {
    const touch = (ctl() && ctl().joy) || (matchMedia && matchMedia('(pointer:coarse)').matches);
    return touch ? 'العصا اليسرى للحركة، 🗡 للهجوم، 🛡 للدفاع، وأزرار 📷 🎥 للكاميرا. اسحب بإصبعك لتدوير الكاميرا وقرّب بإصبعين.' : 'الحركة: W A S D • قفز: مسافة • هجوم: J • قدرة نهائية: L • دفاع: U • مراوغة: Shift • قدرة البطل: E • الكاميرا: C • تركيز: R • المساعدة: H.';
  }
  function buildPanel() {
    let p = document.getElementById('trainPanel'); if (p) p.remove();
    p = document.createElement('div'); p.id = 'trainPanel'; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'لوحة ساحة التدريب');
    const manual = ctl() && ctl().am && ctl().am[0] === 'manual';
    p.innerHTML = '<h3>🎯 ساحة التدريب</h3><div class="tr-note">آمنة: لا تؤثر على الخبرة ولا النتائج الرسمية.</div>' +
      '<div class="tr-row"><button id="tr-atk" type="button">⚔ هجوم تدريبي</button><button id="tr-def" type="button">🛡 هجمة الدمية</button></div>' +
      '<div class="tr-row"><button id="tr-mode" type="button">' + (manual ? 'التحكم: يدوي' : 'التحكم: تلقائي') + '</button><button id="tr-q" type="button"' + (T.rows.length ? '' : ' disabled title="اختر دروسًا من شاشة التدريب لتفعيل الأسئلة"') + '>❓ سؤال تدريبي</button></div>' +
      '<div class="tr-row" id="tr-ab"></div><div class="tr-q" id="tr-qa" aria-live="polite"></div>' +
      '<div class="tr-note" id="tr-help">' + helpText() + '</div><div class="tr-note" id="tr-stats"></div>' +
      '<div class="tr-row"><button id="tr-reset" type="button">⟲ إعادة ضبط</button><button id="tr-exit" type="button">⟵ العودة للقائمة</button></div>';
    document.body.appendChild(p);
    const small = (matchMedia('(pointer:coarse)').matches || innerWidth < 900); T.small = small;
    if (small) { p.classList.add('tr-small', 'collapsed'); let tg = document.getElementById('trToggle'); if (tg) tg.remove(); tg = document.createElement('button'); tg.id = 'trToggle'; tg.type = 'button'; tg.textContent = '🎯 التدريب'; tg.setAttribute('aria-expanded', 'false'); tg.onclick = () => { const c = p.classList.toggle('collapsed'); tg.setAttribute('aria-expanded', String(!c)); tg.textContent = c ? '🎯 التدريب' : '✕ إغلاق'; }; document.body.appendChild(tg); }
    const ab = AB().ensureBtn(); if (ab) { document.getElementById('tr-ab').appendChild(ab); AB().sync(true); }
    const close = () => { if (T.small) { p.classList.add('collapsed'); const tg = document.getElementById('trToggle'); if (tg) { tg.textContent = '🎯 التدريب'; tg.setAttribute('aria-expanded', 'false'); } } };
    p.querySelector('#tr-atk').onclick = () => { close(); doAttack(); }; p.querySelector('#tr-def').onclick = () => { close(); doDefend(); }; p.querySelector('#tr-reset').onclick = trainReset; p.querySelector('#tr-exit').onclick = trainExit; p.querySelector('#tr-q').onclick = trainQuestion;
    p.querySelector('#tr-mode').onclick = () => { const c = ctl(); if (!c || !c.am) return; c.am[0] = c.am[0] === 'manual' ? 'auto' : 'manual'; p.querySelector('#tr-mode').textContent = c.am[0] === 'manual' ? 'التحكم: يدوي' : 'التحكم: تلقائي'; };
    statLine();
  }
  function statLine() {
    const s = T.st, el = document.getElementById('tr-stats'); if (!el || !s) return;
    el.textContent = 'هجماتك: ' + s.hits + ' (ضرر ' + s.dealt + ') • هجمات الدمية: ' + s.taken + ' (تلقيت ' + s.received + ') • أسئلة: ' + s.correct + ' صحيحة / ' + s.wrong + ' خاطئة';
  }
  function resetHp() { for (const a of [T.hero, T.dummy]) { if (!a) continue; a.hp = 60; a.defeated = false; if (a.member) { a.member.hp = 60; a.member.defeated = false; } } try { const K = KG(); K.UI.setHeroHp(60, 60); K.UI.setEnemyName('دمية التدريب', 60, 60); } catch (e) { } }
  function busy() { const K = KG(); return T.busy || K.Combat.active || K.Game.manualPhase || K.Game.userPause; }
  function sessionMark() { const d = PROG().data(); if (!d) return; if (!T.counted) { T.counted = true; d.training.sessions++; } }
  function doAttack() {
    const K = KG(); if (!T.active) return; if (busy()) { toast('انتظر انتهاء الحركة الحالية.'); return; }
    T.busy = true; resetHp(); const d0 = T.dummy.hp;
    K.Arena.sceneAttack(T.hero, T.dummy, 12, () => {
      const dealt = Math.max(0, Math.round(d0 - Math.min(T.dummy.hp, T.dummy.member ? T.dummy.member.hp : 99))); T.st.hits++; T.st.dealt += dealt; resetHp(); T.busy = false; statLine();
      const pd = PROG().data(); if (pd) { sessionMark(); pd.training.hits++; PROG().check(); PROG().save(); }
    });
  }
  function doDefend() {
    const K = KG(); if (!T.active) return; if (busy()) { toast('انتظر انتهاء الحركة الحالية.'); return; }
    T.busy = true; resetHp(); const h0 = T.hero.hp;
    K.Arena.sceneAttack(T.dummy, T.hero, 12, () => {
      const got = Math.max(0, Math.round(h0 - T.hero.hp)); T.st.taken++; T.st.received += got; resetHp(); T.busy = false; statLine();
      const pd = PROG().data(); if (pd) { sessionMark(); pd.training.taken++; PROG().save(); }
      toast(got ? 'تلقّيت ' + got + ' ضررًا — جرّب الدرع أو القدرة قبل الهجمة التالية.' : 'لم تتلقَّ ضررًا!');
    });
  }
  function trainReset() { const K = KG(); if (K.Combat.active || K.Game.manualPhase) { toast('انتظر انتهاء الحركة الحالية.'); return; } resetHp(); T.st = { hits: 0, taken: 0, dealt: 0, received: 0, correct: 0, wrong: 0 }; T.ptr = 0; T.order = shuffleIdx(T.rows.length); K.Game.power = 60; AB().resetState(); try { K.UI.syncStatus(); } catch (e) { } const q = document.getElementById('tr-qa'); if (q) q.innerHTML = ''; statLine(); AB().sync(true); toast('أُعيد ضبط التدريب.'); }
  function trainQuestion() {
    const qa = document.getElementById('tr-qa'); if (!qa || !T.rows.length) return;
    if (T.ptr >= T.order.length) { qa.innerHTML = '<div class="tr-note">انتهت أسئلة النطاق المحدد دون تكرار. <button id="tr-again" type="button">إعادة الدورة</button></div>'; qa.querySelector('#tr-again').onclick = () => { T.order = shuffleIdx(T.rows.length); T.ptr = 0; trainQuestion(); }; return; }
    const r = T.rows[T.order[T.ptr++]]; let done = false;
    qa.innerHTML = '<div class="tr-note"><b>' + esc(r.prompt) + '</b></div>' + r.options.map((o, i) => '<button class="opt" type="button" data-i="' + i + '">' + esc(o) + '</button>').join('');
    qa.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (done) return; done = true; const i = +b.dataset.i, ok = i === r.answerKey; const K = KG();
      qa.querySelectorAll('.opt').forEach(x => { x.disabled = true; if (+x.dataset.i === r.answerKey) { x.classList.add('right'); x.textContent = '✓ ' + x.textContent; } });
      if (!ok) { b.classList.add('wrong'); b.textContent = '✕ ' + b.textContent; }
      T.st[ok ? 'correct' : 'wrong']++; const pd = PROG().data(); if (pd) { sessionMark(); pd.training[ok ? 'correct' : 'wrong']++; PROG().save(); }
      if (ok) { K.Game.power = Math.min(100, (K.Game.power || 0) + 17); try { K.UI.syncStatus(); } catch (e) { } }
      qa.insertAdjacentHTML('beforeend', '<div class="tr-note">' + (ok ? 'إجابة صحيحة! +17 طاقة.' : 'إجابة غير صحيحة. الصحيح: ' + esc(r.options[r.answerKey])) + (r.explanation ? '<br>' + esc(r.explanation) : '') + '</div><button id="tr-next" type="button">سؤال تالٍ</button>');
      qa.querySelector('#tr-next').onclick = trainQuestion; statLine();
    });
  }
  function trainExit() {
    const c = C(), K = KG(); if (K.Combat.active) { try { K.Combat.cancel(); } catch (e) { } }
    try { if (K.Game.manualPhase && ctl() && ctl().finish) ctl().finish('exit'); } catch (e) { }
    trainCleanup(); c.returnFromCore();
  }
  function trainCleanup() {
    const K = KG(); T.active = false; T.busy = false; document.body.classList.remove('ph3-train');
    const p = document.getElementById('trainPanel'); if (p) p.remove(); const tg = document.getElementById('trToggle'); if (tg) tg.remove();
    if (T.oldAm && ctl() && ctl().am) { for (let i = 0; i < T.oldAm.length; i++) ctl().am[i] = T.oldAm[i]; } T.oldAm = null;
    try { AB().btn = null; AB().resetState(); } catch (e) { }
    try { K.Arena.stop(); } catch (e) { }
  }
  UI3.trainCleanup = trainCleanup;

  /* ---------------- معالج الإجراءات ---------------- */
  UI3.action = function (a, t) {
    const c = C(), app = c.app; if (!c) return false;
    switch (a) {
      case 'hub': if (!c.requireProfile()) return true; app.screen = 'hub'; app.stack = []; renderHub(app.hubGroup || 'solo'); return true;
      case 'solo-hub': if (!c.requireProfile()) return true; app.screen = 'hub'; app.stack = []; app.hubGroup = 'solo'; renderHub('solo'); return true;
      case 'team-hub': app.hubGroup = 'team'; if (!c.requireProfile()) return true; app.screen = 'hub'; app.stack = []; renderHub('team'); return true;
      case 'hub-dev': return true;
      case 'hub-boss': app.hubPreset = { mode: 'boss' }; app.screen = 'boss-hub'; renderBossHub(); return true;
      case 'hub-train': if (!c.requireProfile()) return true; app.hubPreset = { mode: 'train' }; app.hubTrainScope = false; app.screen = 'train-hub'; renderTrainHub(); return true;
      case 'hub-teams2': case 'hub-teams3': case 'hub-free': case 'hub-bottle': {
        if (!c.requireProfile()) return true;
        const m = a.slice(4); app.multiDraft = []; app.multiLessons = new Set(); app.multiQuestionPool = []; app.notice = '';
        app.hubPreset = { mode: m.startsWith('teams') ? 'teams' : m, size: m === 'teams3' ? 3 : 2 };
        if (m === 'teams3') app.multiTeams = { size: 3, teams: [[{ name: 'لاعب 1', hero: 'spider' }, { name: 'لاعب 2', hero: 'hulk' }, { name: 'لاعب 3', hero: 'qutuz' }], [{ name: 'لاعب 4', hero: 'batman' }, { name: 'لاعب 5', hero: 'ironman' }, { name: 'لاعب 6', hero: 'baybars' }]] };
        else if (m === 'teams2') app.multiTeams = null;
        app.multiMode = app.hubPreset.mode; app.screen = 'multi-scope'; app.stack = ['hub']; c.render(); return true;
      }
      case 'multi-scope-next':
        if (app.hubPreset && app.hubPreset.mode && app.hubPreset.mode !== 'boss' && app.hubPreset.mode !== 'train') {
          const scope = c.makeScope('multi', app.multiLessons);
          if (!scope.questions.length) { app.notice = 'اختر درسًا واحدًا على الأقل؛ لم يتم استخدام بنك الصف كاملًا.'; c.render(); return true; }
          app.scopeConfig = scope; app.multiQuestionPool = scope.questions.slice(); PROG().mode(app.hubPreset.mode === 'teams' ? 'teams' : app.hubPreset.mode);
          c.handleAction('multi-mode-' + app.hubPreset.mode, t); return true;
        }
        return false;
      case 'boss-pick': app.hubBossLevel = +(t.dataset.level) || 1; renderBossHub(); return true;
      case 'boss-go': {
        if (!c.requireProfile()) return true; app.hubPreset = { mode: 'boss' }; app.hubHero = (document.getElementById('hubHero') || {}).value || app.hubHero || 'spider';
        app.soloLessons = new Set(); app.notice = ''; app.screen = 'solo-setup'; app.stack = ['hub', 'boss-hub']; c.render(); return true;
      }
      case 'train-scope': app.hubHero = (document.getElementById('hubHero') || {}).value || app.hubHero; app.hubPreset = { mode: 'train' }; app.soloLessons = new Set(); app.notice = ''; app.screen = 'solo-setup'; app.stack = ['hub', 'train-hub']; c.render(); return true;
      case 'train-go': app.hubHero = (document.getElementById('hubHero') || {}).value || app.hubHero; trainLaunch(); return true;
      case 'solo-summary':
        if (app.hubPreset && (app.hubPreset.mode === 'boss' || app.hubPreset.mode === 'train')) {
          const scope = c.makeScope('solo', app.soloLessons);
          if (!scope.questions.length) { app.notice = 'اختر درسًا واحدًا على الأقل؛ لن يُستخدم بنك الصف كاملًا بديلًا.'; c.render(); return true; }
          app.scopeConfig = scope;
          if (app.hubPreset.mode === 'train') { app.hubTrainScope = true; app.notice = 'تم تحديد ' + scope.questions.length + ' سؤالًا للتدريب.'; app.screen = 'train-hub'; renderTrainHub(); return true; }
          bossLaunch(); return true;
        }
        return false;
      case 'solo': case 'dashboard': case 'multi-setup': app.hubPreset = null; return false;
      case 'prog-reset':
        if (confirm('سيتم مسح الخبرة والرتبة والإحصائيات والإنجازات لهذا الملف فقط. هذا لا يمكن التراجع عنه. هل أنت متأكد؟')) { PROG().reset(); app.notice = 'أُعيد ضبط التقدم لهذا الملف.'; c.render(); }
        return true;
    }
    return false;
  };
  window.PH3_TEST = { MODES, bossLaunch, trainLaunch, trainCleanup };

  /* ربط دورة حياة تحدي الزعيم: إعادة المحاولة والتالي */
  function installBoss() {
    const K = KG(); if (!K || !K.Game || UI3._b) return !!UI3._b; UI3._b = 1; const G = K.Game;
    const oR = G.retryLevel; G.retryLevel = function () { if (PH3.boss.active) { return UI3.bossStart(PH3.boss.level, K.Save.data.hero); } return oR.apply(this, arguments); };
    const oN = G.nextLevel; G.nextLevel = function () { if (PH3.boss.active) { const n = PH3.boss.level + 1; if (n > K.LEVELS.length) { try { return G.toMenu(); } finally { PH3.boss.active = false; } } return UI3.bossStart(n, K.Save.data.hero); } return oN.apply(this, arguments); };
    const oM = G.toMenu; G.toMenu = function () { const r = oM.apply(this, arguments); if (this.state === 'menu') { PH3.boss.active = false; } return r; };
    return true;
  }
  const iv2 = setInterval(() => { try { if (installBoss()) clearInterval(iv2); } catch (e) { } }, 300);
})();
