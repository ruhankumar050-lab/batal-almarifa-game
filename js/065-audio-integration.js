
/* Audio dialogue/music layer for Batal Almaarifa.
   Core combat rendering, questions, art and inherited sound effects remain untouched. */
function __batalAudioBoot() {
  'use strict';
  const bank = window.BATAL_AUDIO_BANK || {};
  const embeddedAudio = window.BATAL_AUDIO_ASSETS || {};
  const audioSrc = path => embeddedAudio[path] || path;
  const hasSfx = typeof Sfx !== 'undefined' && Sfx;
  if (!hasSfx) { if (window.__deferredReadyDone) { console.error('Batal audio integration: original Sfx engine not found.'); return; }
    window.addEventListener('deferred-ready', function () { try { __batalAudioBoot(); } catch (e) { console.warn('audio boot', e); } }, { once: true }); return; }

  let dialogueVolume = 0.88;
  let musicVolume = 0.34;
  let effectsVolume = Number.isFinite(Number(Sfx.vol)) ? Number(Sfx.vol) : 0.78;
  let userEffectsOverride = false;
  let masterMuted = false;
  const activeDialogue = new Map();
  const cursors = new Map();
  const lastPlayed = new Map();
  const greetedThisRound = new Set();
  const history = new Set(['salah','qutuz','baybars','mehmed','osman','alparslan','tariq','tashfin']);
  const song = new Audio(audioSrc('audio/Batal-Almaarifa-song-final.mp3'));
  song.preload = 'none';   /* الأغنية بتتحمّل عند أول تشغيل، مش مع فتح الصفحة */
  song.loop = false;

  function soundAllowed() {
    try { return !masterMuted && Sfx.on !== false && Sfx.diagnostics().sfx > 0; }
    catch (_) { return !masterMuted && Sfx.on !== false; }
  }
  function stopDialogue(kind) {
    if (kind !== undefined && kind !== null) {
      const key=String(kind), a=activeDialogue.get(key);
      if(a){try{a.pause();a.currentTime=0;}catch(_){} activeDialogue.delete(key);}
      return;
    }
    activeDialogue.forEach(a=>{try{a.pause();a.currentTime=0;}catch(_){}});
    activeDialogue.clear();
  }
  const actorAliases = { pistol:'soldier', rifle:'soldier', knife:'soldier' };
  /* أصوات الأبطال الجديدة: voices/<البطل>/<الموضع>.mp3 — بتتحمّل لكل بطل أول ما يتكلم (مش جوه الصفحة).
     الأبطال اللي لسه ملهمش ملفات بيفضلوا على الأصوات القديمة. */
  const HV = new Set(['alparslan','batman','baybars','black','doom','flash','goblin','goku','hulk','ironman','joker','mehmed','osman','qutuz','salah','spider','superman','tariq','tashfin','thanos','thor','vegeta','venom']);
  const HV_SLOTS = ['ready','attack1','attack2','attack3','special','challenge','pain','defeat','victory'];
  const HV_REMOTE = 'https://ruhankumar050-lab.github.io/batal-almarifa-game/voices/';
  const HV_BASE = /^https?:$/.test(location.protocol) ? 'voices/' : HV_REMOTE;   /* ملف مفتوح من الجهاز: من النت */
  const HV_PRIO = { pain: 1, attack1: 1, attack2: 1, attack3: 1, challenge: 2, ready: 3, special: 3, defeat: 4, victory: 5 };
  const hvLoaded = new Map(), hvAttack = new Map(), hvLast = new Map();
  let hvNow = null;
  const hvUrl = (kind, slot) => HV_BASE + kind + '/' + slot + '.mp3';
  function hvPreload(kind) {
    if (hvLoaded.has(kind)) return; const list = HV_SLOTS.map(s => { const a = new Audio(); a.preload = 'auto'; a.src = hvUrl(kind, s); return a; }); hvLoaded.set(kind, list);
  }
  function hvBusy(prio) { return hvNow && !hvNow.a.paused && !hvNow.a.ended && hvNow.prio >= prio; }
  function clipFor(kind, event) {
    if (HV.has(kind)) {
      let slot = event;
      if (event === 'attack') { const n = hvAttack.get(kind) || 0; hvAttack.set(kind, n + 1); slot = 'attack' + (n % 3 + 1); }
      if (HV_SLOTS.includes(slot)) return { file: hvUrl(kind, slot), hv: { kind, slot } };
    }
    const clips = bank[actorAliases[kind] || kind];
    if (!Array.isArray(clips)) return null;
    let choices = clips.filter(c => c.event === event);
    if (!choices.length && event === 'pain') choices = clips.filter(c => c.event === 'challenge');
    if (!choices.length && event === 'defeat') choices = clips.filter(c => c.event === 'pain' || c.event === 'challenge');
    if (!choices.length) return null;
    const key = kind + ':' + event;
    const next = (cursors.get(key) || 0) % choices.length;
    cursors.set(key, next + 1);
    return choices[next];
  }
  function playClip(clip, kind, event, gain) {
    if (!clip || !soundAllowed()) return false;
    if (clip.hv) return playHv(clip.hv.kind, clip.hv.slot, gain);
    const now = performance.now();
    const eventKey = kind + ':' + event;
    if (now - (lastPlayed.get(eventKey) || 0) < 700) return true;
    lastPlayed.set(eventKey, now);
    stopDialogue(kind);
    const a = new Audio(audioSrc(clip.file));
    a.preload = 'auto';
    a.volume = Math.max(0, Math.min(1, dialogueVolume * (gain || 1)));
    activeDialogue.set(String(kind), a);
    a.addEventListener('ended', function () { if (activeDialogue.get(String(kind)) === a) activeDialogue.delete(String(kind)); }, { once: true });
    a.addEventListener('error', function () { if (activeDialogue.get(String(kind)) === a) activeDialogue.delete(String(kind)); console.warn('Missing dialogue asset:', clip.file); }, { once: true });
    a.play().catch(function (err) { console.warn('Dialogue playback blocked:', err && err.message); });
    return true;
  }
  function playHv(kind, slot, gain) {
    if (!soundAllowed()) return false;
    const prio = HV_PRIO[slot], now = performance.now();
    if (hvBusy(slot === 'defeat' || slot === 'victory' ? prio : Math.max(prio, 2))) return false;   /* جملة شغالة: ما نقطعهاش */
    hvPreload(kind);
    if (hvNow) { try { hvNow.a.pause(); } catch (_) {} }
    stopDialogue(kind);
    const a = new Audio(hvUrl(kind, slot)); a.preload = 'auto'; a.volume = Math.max(0, Math.min(1, dialogueVolume * (slot === 'victory' ? 1 : (gain || 1))));
    hvNow = { a, prio, kind, slot }; activeDialogue.set(String(kind), a); hvLast.set(kind + ':' + slot.replace(/\d/, ''), now);
    a.addEventListener('ended', () => { if (activeDialogue.get(String(kind)) === a) activeDialogue.delete(String(kind)); }, { once: true });
    a.addEventListener('error', () => { if (a.src !== HV_REMOTE + kind + '/' + slot + '.mp3') { a.src = HV_REMOTE + kind + '/' + slot + '.mp3'; a.play().catch(() => {}); } }, { once: true });
    a.play().catch(err => console.warn('Hero voice blocked:', err && err.message));
    return true;
  }
  /* ربط حدث اللعبة بموضع الصوت. بترجّع false = سيب الصوت القديم (نخرة/تأوّه) يشتغل */
  function heroLine(k, e, gain) {
    const now = performance.now(), since = s => now - (hvLast.get(k + ':' + s) || -1e9);
    if (e === 'victory' || e === 'defeat') return playHv(k, e, gain) || true;
    if (e === 'roar') return playHv(k, since('ready') > 30000 ? 'ready' : 'special', gain);
    if (e === 'special') return playHv(k, 'special', gain);
    if (e === 'challenge' || /guard|defend|block/.test(e)) return since('challenge') > 9000 && playHv(k, 'challenge', gain);
    if (e === 'effort') { if (since('attack') < 8000 || hvBusy(1)) return false; return playHv(k, clipFor(k, 'attack').hv.slot, gain); }
    if (/pain|knock|down/.test(e)) { if (since('pain') < 11000 || hvBusy(1)) return false; return playHv(k, 'pain', gain); }
    return false;
  }
  function eventFor(type) {
    if (type === 'roar') return 'ready';
    if (type === 'effort') return 'attack';
    if (type === 'special') return 'special';
    if (/pain|knock|down|getup/.test(type)) return 'pain';
    if (type === 'victory') return 'victory';
    if (type === 'challenge' || /guard|defend|block/.test(type)) return 'challenge';
    if (type === 'defeat') return 'defeat';
    return null;
  }

  const originalPlay = Sfx.play.bind(Sfx);
  const customEffects = {
    repulsorCharge:'audio/sfx/repulsor-charge.mp3',
    repulsorBlast:'audio/uploaded/ironman-repulsor-blast.mp3',
    repulsorFull:'audio/uploaded/ironman-repulsor.mp3',
    repulsorImpact:'audio/sfx/repulsor-blast.mp3',
    thorCharge:'audio/sfx/thor-charge.mp3',
    thorLightning:'audio/sfx/thor-lightning.mp3',
    thorThunder:'audio/sfx/thor-thunder.mp3',
    thorHammer:'audio/sfx/thor-hammer.mp3',
    hulkThreat:'audio/sfx/hulk-threat.mp3',
    hulkReady:'audio/sfx/hulk-ready.mp3',
    hulkHeavy:'audio/sfx/hulk-heavy.mp3',
    hulkUltimate:'audio/sfx/hulk-ultimate.mp3',
    hulkPain:'audio/sfx/hulk-pain.mp3',
    hulkStep:'audio/sfx/hulk-step.mp3',
    hulkVictory:'audio/sfx/hulk-victory.mp3'
  };
  const activeEffects = new Set();
  const rawHulkFiles = Object.keys(embeddedAudio).filter(p => /^audio\/uploaded\/hulk-raw-\d+\.mp3$/.test(p)).sort();
  /* 3.3: زئير هالك الأصلي (الملفات المرفوعة) يعمل بقوة كاملة ومصنّف حسب الموقف */
  const hulkPick = nums => nums.map(n => 'audio/uploaded/hulk-raw-' + String(n).padStart(2, '0') + '.mp3').filter(p => embeddedAudio[p]);
  const HULK_POOLS = {
    pain: hulkPick([18, 19, 20, 21, 22, 15, 29]),
    attack: hulkPick([4, 6, 12, 15, 16, 26, 27, 28, 29, 14, 9]),
    roar: hulkPick([1, 2, 3, 5, 7, 8, 9, 10, 11, 13, 14, 17, 24, 25]),
    ultimate: hulkPick([23, 3, 8, 13])
  };
  Object.keys(HULK_POOLS).forEach(k => { if (!HULK_POOLS[k].length) HULK_POOLS[k] = rawHulkFiles.slice(); });
  const hulkCursor = {};
  let activeHulkLayer = null, rawHulkTimer = 0, hulkGeneration = 0, lastHulkLine = 0;
  function stopHulkLayer() {
    hulkGeneration++;
    if (rawHulkTimer) { clearTimeout(rawHulkTimer); rawHulkTimer = 0; }
    if (activeHulkLayer) { activeEffects.delete(activeHulkLayer); try { activeHulkLayer.pause(); activeHulkLayer.currentTime = 0; } catch (_) {} activeHulkLayer = null; }
  }
  function playHulkRoar(pool, gain, onEnd) {
    stopHulkLayer();
    const files = HULK_POOLS[pool] || rawHulkFiles;
    if (!files.length || !soundAllowed()) return false;
    let next = Math.floor(Math.random() * files.length);
    if (files.length > 1 && next === hulkCursor[pool]) next = (next + 1) % files.length;
    hulkCursor[pool] = next;
    const gen = ++hulkGeneration;
    const a = new Audio(audioSrc(files[next]));
    a.preload = 'auto';
    a.volume = Math.max(0, Math.min(1, effectsVolume * 1.35 * (Number(gain) || 1)));
    activeEffects.add(a); activeHulkLayer = a;
    let finished = false;
    const finish = ok => {
      if (finished) return; finished = true;
      activeEffects.delete(a); if (activeHulkLayer === a) activeHulkLayer = null;
      if (rawHulkTimer) { clearTimeout(rawHulkTimer); rawHulkTimer = 0; }
      if (ok && typeof onEnd === 'function' && gen === hulkGeneration && soundAllowed()) { try { onEnd(); } catch (_) {} }
    };
    a.addEventListener('ended', () => finish(true), { once: true });
    a.addEventListener('error', () => finish(true), { once: true });
    a.play().catch(err => { finish(false); console.warn('Hulk roar blocked:', err && err.message); });
    rawHulkTimer = window.setTimeout(() => { try { a.pause(); } catch (_) {} finish(true); }, 5600);
    return true;
  }
  /* توافق خلفي مع أي استدعاء قديم */
  function playHulkLayer(gain) { return playHulkRoar('attack', Math.max(.8, Number(gain) || 1)); }
  /* 3.3: سياق آيرون مان — أي شعاع/ليزر يخرج منه يشغّل صوت الريبالسور الأصلي */
  let lastIronAction = 0, lastVoiceKind = '';
  function ironContext() {
    try { if (typeof Combat !== 'undefined' && Combat.active && Combat.active.attacker) return Combat.active.attacker.kind === 'ironman'; } catch (_) {}
    return lastVoiceKind === 'ironman' && performance.now() - lastIronAction < 3500;
  }
  const IRON_BEAMS = /^(laser|beam|beamCharge|thwip|energy|zap|zap2|blast|energyBlast)$/;
  const ironSteps = new Audio(audioSrc('audio/uploaded/ironman-steps.mp3'));
  ironSteps.preload = 'auto'; ironSteps.loop = true;
  let walkingActor = null, walkDirection = 0, walkTimer = 0, walkControls = null, walkGeneration = 0;
  function walkAllowed() {
    return typeof Game !== 'undefined' && Game.state === 'play' && !Game.userPause &&
      !(typeof StoryView !== 'undefined' && StoryView.active) &&
      !(typeof Combat !== 'undefined' && Combat.active) &&
      !(typeof Arena !== 'undefined' && Arena.active) && Game.hero && Game.hero.kind === 'ironman';
  }
  function stopIronWalk() {
    walkGeneration++;
    if (walkTimer) { clearInterval(walkTimer); walkTimer = 0; }
    if (walkingActor && walkingActor.state === 'walk') walkingActor.state = 'idle';
    walkingActor = null; walkDirection = 0;
    try { ironSteps.pause(); ironSteps.currentTime = 0; } catch (_) {}
    try { if (typeof stopIronCombatSteps === 'function') stopIronCombatSteps(); } catch (_) {}
  }
  function startIronWalk(direction) {
    if (!walkAllowed()) return false;
    if (walkTimer && walkingActor === Game.hero && walkDirection === direction) return true;
    stopIronWalk(); walkingActor = Game.hero; walkDirection = direction;
    const generation = ++walkGeneration;
    walkingActor.state = 'walk'; walkingActor.facing = direction;
    ironSteps.volume = Math.max(0, Math.min(0.48, effectsVolume * 0.48));
    if (soundAllowed()) ironSteps.play().then(() => { if (generation !== walkGeneration || !walkingActor) { ironSteps.pause(); ironSteps.currentTime = 0; } }).catch(err => console.warn('Iron Man steps blocked:', err && err.message));
    walkTimer = window.setInterval(() => {
      if (!walkAllowed() || Game.hero !== walkingActor || walkingActor.state !== 'walk') { stopIronWalk(); return; }
      const lo = typeof Layout !== 'undefined' ? Layout.arenaMin : 190;
      const hi = typeof Layout !== 'undefined' ? Layout.arenaMax : 1120;
      const oldX = walkingActor.x;
      const nextX = Math.max(lo, Math.min(hi, oldX + walkDirection * 7));
      walkingActor.x = nextX;
      walkingActor.homeX = nextX;
      walkingActor.facing = walkDirection;
      if (Math.abs(nextX - oldX) < 0.1) stopIronWalk();
    }, 40);
    return true;
  }
  function movementKey(e, down) {
    const key = String(e.key || '').toLowerCase();
    const direction = key === 'arrowleft' || key === 'a' ? -1 : key === 'arrowright' || key === 'd' ? 1 : 0;
    if (!direction) return;
    if (down) {
      if (walkAllowed()) { e.preventDefault(); startIronWalk(direction); }
    } else if (walkingActor) { e.preventDefault(); stopIronWalk(); }
  }
  document.addEventListener('keydown', e => movementKey(e, true));
  document.addEventListener('keyup', e => movementKey(e, false));
  window.addEventListener('blur', stopIronWalk);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopIronWalk(); });
  window.addEventListener('pagehide', stopIronWalk);
  function installWalkControls() {
    if (document.getElementById('baWalkPad')) return;
    const pad = document.createElement('div'); pad.id = 'baWalkPad';
    pad.innerHTML = '<button type="button" aria-label="امشِ يسارًا">◀</button><button type="button" aria-label="امشِ يمينًا">▶</button>';
    pad.style.cssText = 'position:fixed;z-index:9998;left:max(12px,env(safe-area-inset-left));top:max(126px,calc(env(safe-area-inset-top) + 72px));display:none;gap:6px;direction:ltr';
    [...pad.querySelectorAll('button')].forEach((b,i) => {
      b.style.cssText = 'width:46px;height:42px;border:1px solid #ffd166;border-radius:11px;background:#182440eF;color:white;font:900 19px system-ui;touch-action:none';
      const dir = i === 0 ? -1 : 1;
      b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);startIronWalk(dir);});
      ['pointerup','pointercancel','lostpointercapture'].forEach(type=>b.addEventListener(type,stopIronWalk));
    });
    document.body.appendChild(pad); walkControls = pad;
    window.setInterval(()=>{if(!walkControls)return;walkControls.style.display=walkAllowed()?'flex':'none';},350);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installWalkControls, {once:true}); else installWalkControls();
  /* 3.3: خطوات آيرون مان الأصلية أثناء التقدم والرجوع داخل الهجمات وفي الحلبة */
  const ironCombatSteps = new Audio(audioSrc('audio/uploaded/ironman-steps.mp3'));
  ironCombatSteps.preload = 'auto'; ironCombatSteps.loop = true;
  const ironTrack = new WeakMap(); let ironStepsOn = false, ironStillSince = 0;
  function ironActors() {
    const list = [];
    try {
      if (typeof Game !== 'undefined') { if (Game.hero) list.push(Game.hero); if (Game.enemy) list.push(Game.enemy); }
      if (typeof Arena !== 'undefined' && Arena.active && Array.isArray(Arena.actors)) list.push(...Arena.actors);
    } catch (_) {}
    return list.filter(a => a && a.kind === 'ironman' && !a.defeated);
  }
  function stopIronCombatSteps() { ironStepsOn = false; ironStillSince = 0; try { ironCombatSteps.pause(); ironCombatSteps.currentTime = 0; } catch (_) {} }
  function ironStepsTick() {
    let moving = false;
    const live = (typeof Game !== 'undefined' && Game.state === 'play' && !Game.userPause) || (typeof Arena !== 'undefined' && Arena.active);
    if (live && !walkTimer && soundAllowed()) {
      for (const a of ironActors()) {
        const x = Number(a.x) || 0, prev = ironTrack.get(a);
        ironTrack.set(a, x);
        const grounded = !(Number(a.jump) > 0) && Math.abs((Number(a.y) || 0) - (Number(a.ground) || 0)) < 6;
        const own = a.state === 'attack' || a.state === 'walk' || a.state === 'run';
        if (prev !== undefined && own && grounded && Math.abs(x - prev) > 5) moving = true;
      }
    }
    if (moving) {
      ironStillSince = 0;
      if (!ironStepsOn) {
        ironStepsOn = true;
        try { ironCombatSteps.currentTime = 0; } catch (_) {}
        ironCombatSteps.volume = Math.max(0, Math.min(0.7, effectsVolume * 0.85));
        ironCombatSteps.play().catch(() => { ironStepsOn = false; });
      }
    } else if (ironStepsOn) {
      const now = performance.now();
      if (!ironStillSince) ironStillSince = now;
      if (now - ironStillSince > 150) stopIronCombatSteps();
    }
  }
  window.setInterval(ironStepsTick, 90);
  function playCustomEffect(name, gain) {
    const path = customEffects[name];
    if (!path || !soundAllowed()) return false;
    if (window.__fastAudio && window.__fastAudio.play(new URL(audioSrc(path), location.href).href, effectsVolume * (Number(gain) || 1))) return true;
    const a = new Audio(audioSrc(path)); a.preload = 'auto';
    a.volume = Math.max(0, Math.min(1, effectsVolume * (Number(gain) || 1)));
    activeEffects.add(a);
    a.addEventListener('ended', () => activeEffects.delete(a), {once:true});
    a.addEventListener('error', () => activeEffects.delete(a), {once:true});
    a.play().catch(err => { activeEffects.delete(a); console.warn('Custom effect blocked:', err && err.message); });
    return true;
  }
  function playGatedEffect(name, gain, cooldown) {
    const now = performance.now(), key = 'effect:' + name;
    if (now - (lastPlayed.get(key) || 0) < (cooldown || 850)) return false;
    lastPlayed.set(key, now);
    return playCustomEffect(name, gain);
  }
  const HULK_SFX_POOL = { hulkThreat: 'roar', hulkReady: 'roar', hulkUltimate: 'ultimate', hulkVictory: 'roar', hulkPain: 'pain' };
  Sfx.play = function (name, gain) {
    if (name === 'hammer') return playCustomEffect('thorHammer', gain) || originalPlay(name, gain);
    if (HULK_SFX_POOL[name]) { if (playHulkRoar(HULK_SFX_POOL[name], Number(gain) || 1)) return true; }
    if (name === 'repulsorBlast' || (IRON_BEAMS.test(String(name)) && ironContext())) {
      if (!soundAllowed()) return false;
      playGatedEffect('repulsorBlast', 1.35 * (Number(gain) || 1), 110);
      return true;
    }
    if (name === 'repulsorImpact') return playCustomEffect('repulsorImpact', gain) || originalPlay('hitHeavy', gain);
    if (customEffects[name]) return playCustomEffect(name, gain) || originalPlay(name, gain);
    return originalPlay(name, gain);
  };
  const originalImpact = Sfx.impact.bind(Sfx);
  Sfx.impact = function (target, opt) {
    /* Reaction.receive هو المسؤول الوحيد عن صوت الألم؛ هنا نضيف صوت الاصطدام فقط لمنع تكرار الألم. */
    const power = Number(opt && opt.power) || 0.5;
    originalPlay(power >= 1.05 ? 'explosion' : 'punch', power >= 1.05 ? 1 : 0.85);
    return true;
  };
  const originalVoice = Sfx.voice.bind(Sfx);
  Sfx.voice = function (kind, type, opt) {
    const k = String(kind || '').toLowerCase();
    const e = String(type || '');
    const gain = opt && Number(opt.gain) || 1;
    if (['effort', 'special', 'roar'].includes(e)) { lastVoiceKind = k; if (k === 'ironman') lastIronAction = performance.now(); }
    if (k === 'hulk' && /pain|knock|down/.test(e) && soundAllowed() && heroLine(k, e, gain)) return true;
    if (HV.has(k) && (k !== 'hulk' || e === 'defeat' || e === 'challenge')) {
      if (!soundAllowed()) return false;
      if (k === 'hulk' && e === 'defeat') stopHulkLayer();
      if (heroLine(k, e, gain)) return true;
      return /pain|knock|down|getup|effort/.test(e) ? originalVoice(kind, type, opt) : false;
    }
    /* 3.3: هالك — الزئير الأصلي أولًا بصوت واضح، ثم جملة الحوار العربية بعده (بدون تداخل) */
    if (k === 'hulk') {
      if (/pain|knock|down|getup/.test(e)) {
        if (playHulkRoar('pain', (e === 'painHeavy' || e === 'knock' || e === 'down') ? 1 : 0.85)) return true;
        return originalVoice(kind, type, opt);
      }
      if (e === 'roar') {
        const first = !greetedThisRound.has(k); greetedThisRound.add(k);
        if (playHulkRoar('roar', 1, first ? () => playClip(clipFor('hulk', 'ready'), 'hulk', 'ready', gain) : null)) return true;
      } else if (e === 'special') {
        if (playHulkRoar('ultimate', 1, () => playClip(clipFor('hulk', 'special'), 'hulk', 'special', gain))) return true;
      } else if (e === 'effort') {
        const speak = performance.now() - lastHulkLine > 7000;
        if (playHulkRoar('attack', 1, speak ? () => { lastHulkLine = performance.now(); playClip(clipFor('hulk', 'attack'), 'hulk', 'attack', gain); } : null)) return true;
      } else if (e === 'victory') {
        greetedThisRound.delete(k);
        if (playHulkRoar('roar', 1, () => playClip(clipFor('hulk', 'victory'), 'hulk', 'victory', gain))) return true;
      } else if (e === 'defeat') {
        greetedThisRound.delete(k);
        if (playHulkRoar('pain', 1)) return true;
      }
    }
    // أبقِ الأداء التاريخي الأصلي «الله أكبر» كما هو.
    if (history.has(k) && e === 'special') return originalVoice(kind, type, opt);
    if (e === 'victory' || e === 'defeat') greetedThisRound.delete(k);
    // الألم/السقوط/النهوض مؤثرات غير لفظية، وليس جمل حوار مثل «لسه واقف».
    if (/pain|knock|down|getup/.test(e)) {
      return originalVoice(kind, type, opt);
    }
    let role = eventFor(e);
    if (e === 'roar') {
      if (!greetedThisRound.has(k)) { greetedThisRound.add(k); role = 'ready'; }
      else role = null;
    }
    // طبقة زئير واحدة قصيرة فوق الكلام العربي لهالك؛ لا نكدّس مؤثرات صوتية إضافية معه.
    if (e === 'victory' && !HV.has(k)) {
      const actor = bank[actorAliases[k] || k];
      const lines = actor && actor.filter(c => c.event === 'victory');
      if (lines && lines.length > 1 && soundAllowed()) {
        stopDialogue(k);
        const eventKey = k + ':victory', now = performance.now();
        if (now - (lastPlayed.get(eventKey) || 0) < 700) return true;
        lastPlayed.set(eventKey, now);
        let pos = 0;
        const playNext = () => {
          if (!soundAllowed() || pos >= lines.length) { activeDialogue.delete(k); return; }
          const clip = lines[pos++], a = new Audio(audioSrc(clip.file));
          a.preload = 'auto'; a.volume = Math.max(0, Math.min(1, dialogueVolume * gain));
          activeDialogue.set(k, a);
          a.addEventListener('ended', () => { if(activeDialogue.get(k)===a) playNext(); }, {once:true});
          a.addEventListener('error', () => { if(activeDialogue.get(k)===a) activeDialogue.delete(k); console.warn('Missing victory clip:', clip.file); }, {once:true});
          a.play().catch(err => console.warn('Victory voice blocked:', err && err.message));
        };
        playNext(); return true;
      }
    }
    const clip = role && clipFor(k, role);
    if (clip && playClip(clip, k, role, gain)) return true;
    return originalVoice(kind, type, opt);
  };
  const originalConfigure = Sfx.configure.bind(Sfx);
  Sfx.configure = function (settings) {
    originalConfigure(settings);
    const configuredVolume = Number(settings && settings.sfxVolume);
    if (userEffectsOverride) Sfx.vol = effectsVolume;
    else if (Number.isFinite(configuredVolume)) { effectsVolume = Math.max(0, Math.min(1, configuredVolume)); Sfx.vol = effectsVolume; }
    else effectsVolume = Number(Sfx.vol);
    syncControls();
  };

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(k => {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(c => node.appendChild(c));
    return node;
  }
  const style = el('style', {text: `
    #baAudioRoot{position:fixed;z-index:10000;left:max(10px,env(safe-area-inset-left));top:max(126px,calc(env(safe-area-inset-top) + 72px));font:13px system-ui,Tahoma,Arial;color:#eef3ff;direction:rtl;pointer-events:auto}
    #baAudioRoot *{box-sizing:border-box;font-family:inherit}
    #baAudioToggle{border:1px solid rgba(255,209,102,.55);border-radius:14px;background:linear-gradient(180deg,#202d4d,#0b1222);color:#fff;font-weight:900;padding:7px 11px;min-width:40px;min-height:40px;box-shadow:0 5px 18px #0009;cursor:pointer}
    #baAudioPanel{display:none;width:min(320px,calc(100vw - 22px));margin-bottom:8px;padding:13px;border-radius:15px;border:1px solid #394665;background:rgba(8,13,26,.97);box-shadow:0 14px 40px #000b;backdrop-filter:blur(8px)}
    #baAudioPanel.open{display:block}
    #baAudioPanel h3{font-size:15px;margin:0 0 10px;color:#ffd166}
    #baAudioPanel button{border:1px solid #516184;border-radius:9px;background:#1b2946;color:#fff;font-weight:800;padding:7px 10px;cursor:pointer}
    #baAudioPanel .ba-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0}
    #baAudioPanel label{flex:1;display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:12px;color:#d6dff3}
    #baAudioPanel input[type=range]{width:132px;accent-color:#ffd166}
    #baAudioPanel .ba-help{font-size:10.5px;color:#9eabc8;line-height:1.45;margin-top:7px}
    /* في شاشات القوائم: زر الصوت في الشريط العلوي، ما يغطيش المحتوى */
    body:not(.kg-playing):not(.ph4-on):not(.v3-core-active) #baAudioRoot{top:max(11px,env(safe-area-inset-top));z-index:10000}
    body:not(.kg-playing):not(.ph4-on):not(.v3-core-active) .v3-top .top-mark{visibility:hidden}
    body.ph3-train:has(#trainPanel:not(.collapsed)) #baAudioRoot{display:none}
    @media(max-height:500px){#baAudioRoot{top:max(48px,env(safe-area-inset-top))}#baAudioPanel{max-height:70vh;overflow:auto}}
  `});
  const root = el('div', {id:'baAudioRoot'});
  const panel = el('div', {id:'baAudioPanel','aria-label':'إعدادات الصوت'});
  panel.innerHTML = '<h3>الصوت</h3>' +
    '<div class="ba-row"><button id="baSong" type="button" style="display:none">x</button><button id="baMute" type="button">كتم الصوت</button></div>' +
    '<div class="ba-row" style="display:none"><label><input id="baMusicVol" type="range" min="0" max="100" value="34"></label></div>' +
    '<div class="ba-row"><label>الحوار <input id="baDialogueVol" type="range" min="0" max="100" value="88"></label></div>' +
    '<div class="ba-row"><label>المؤثرات <input id="baEffectsVol" type="range" min="0" max="100" value="78"></label></div>' +
    '';
  const toggle = el('button', {id:'baAudioToggle',type:'button','aria-expanded':'false','aria-label':'الصوت',title:'الصوت',text:'♫'});
  root.appendChild(panel); root.appendChild(toggle); document.head.appendChild(style); document.body.appendChild(root);
  const $ = id => document.getElementById(id);
  toggle.addEventListener('click', function () {
    const open = panel.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  $('baSong').addEventListener('click', function () {
    if (song.paused) {
      if (song.ended) song.currentTime = 0;
      song.volume = masterMuted ? 0 : musicVolume;
      try { if (song.preload === 'none') song.preload = 'auto'; } catch (e) { }
      song.play().then(syncControls).catch(err => console.warn('Song playback blocked:', err && err.message));
    } else { song.pause(); syncControls(); }
  });
  $('baMute').addEventListener('click', function () {
    masterMuted = !masterMuted;
    if (masterMuted) Sfx.on = false;
    else {
      Sfx.configure({sound:true,sfx:true,sfxVolume:effectsVolume,music:true});
      Sfx.vol = effectsVolume;
    }
    song.volume = masterMuted ? 0 : musicVolume;
    if (masterMuted) { stopIronWalk(); stopDialogue(); stopHulkLayer(); activeEffects.forEach(a => { try { a.pause(); a.currentTime = 0; } catch (_) {} }); activeEffects.clear(); }
    syncControls();
  });
  $('baMusicVol').addEventListener('input', function () {
    musicVolume = Number(this.value) / 100; song.volume = masterMuted ? 0 : musicVolume;
  });
  $('baDialogueVol').addEventListener('input', function () { dialogueVolume = Number(this.value) / 100; });
  $('baEffectsVol').addEventListener('input', function () { effectsVolume = Number(this.value) / 100; userEffectsOverride = true; Sfx.vol = effectsVolume; ironSteps.volume = Math.max(0, Math.min(0.48, effectsVolume * 0.48)); });
  song.addEventListener('ended', syncControls);
  function syncControls() {
    if (!$('baSong')) return;
    $('baSong').textContent = song.paused ? (song.ended ? 'إعادة الأغنية' : 'تشغيل الأغنية') : 'إيقاف مؤقت';
    $('baMute').textContent = masterMuted ? 'إعادة الصوت' : 'كتم الصوت';
    $('baMusicVol').value = String(Math.round(musicVolume * 100));
    $('baDialogueVol').value = String(Math.round(dialogueVolume * 100));
    $('baEffectsVol').value = String(Math.round(effectsVolume * 100));
  }
  window.addEventListener('pagehide', function () { stopIronWalk(); song.pause(); stopDialogue(); stopHulkLayer(); activeEffects.forEach(a => { try { a.pause(); } catch (_) {} }); activeEffects.clear(); });
  syncControls();
}
try{__batalAudioBoot();}catch(e){console.warn('audio integration',e);}
