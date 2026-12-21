
/* ==========================================================================
   بطل المعرفة 4.0 — طبقة الاتصال الهجينة بالسيرفر الثابت (BatalNet)
   تجمع تلقائياً بين 3 قنوات متزامنة مع منع تكرار الرسائل (Deduplication):
   1. السيرفر المدمج المباشر عبر WebSocket (/ws) للاستجابة اللحظية (<10ms)
   2. السيرفر السحابي العالمي الثابت (MQTT over WSS: EMQX + HiveMQ Failover)
      ليعمل الأونلاين مدى الحياة حتى عند رفع اللعبة على GitHub Pages / Netlify أو فتحها كملف
   3. قناة المتصفح المحلية (BroadcastChannel) للتزامن الفوري بين التبويبات
   ========================================================================== */
(function () {
  'use strict';

  const TOPIC_PREFIX = 'batal-almaarifa-v5-royal/room/';
  const CLOUD_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  // هوية مستقلة لكل نافذة/جهاز (sessionStorage يسمح باختبار غرف متعددة في تبويبات نفس المتصفح!)
  function getPeerId() {
    try {
      let id = sessionStorage.getItem('batal_v5_peer_id');
      if (!id) {
        id = 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
        sessionStorage.setItem('batal_v5_peer_id', id);
      }
      return id;
    } catch (e) {
      return 'p_' + Math.random().toString(36).slice(2, 11);
    }
  }

  const MY_PEER_ID = getPeerId();
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /* ---------------- أدوات ترميز بروتوكول MQTT 3.1.1 الخفيف ---------------- */
  function encodeVarLen(n) {
    const out = [];
    do {
      let b = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) b |= 128;
      out.push(b);
    } while (n > 0);
    return out;
  }

  function encodeMqttStr(str) {
    const b = enc.encode(str);
    const out = new Uint8Array(2 + b.length);
    out[0] = (b.length >> 8) & 0xff;
    out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }

  function mqttConnectPacket(clientId) {
    const proto = new Uint8Array([0x00, 0x04, 77, 81, 84, 84, 0x04, 0x02, 0x00, 45]);
    const cid = encodeMqttStr(clientId);
    const bodyLen = proto.length + cid.length;
    const vl = encodeVarLen(bodyLen);
    const pkt = new Uint8Array(1 + vl.length + bodyLen);
    pkt[0] = 0x10;
    pkt.set(vl, 1);
    pkt.set(proto, 1 + vl.length);
    pkt.set(cid, 1 + vl.length + proto.length);
    return pkt;
  }

  function mqttSubPacket(topic, pktId) {
    const tb = encodeMqttStr(topic);
    const bodyLen = 2 + tb.length + 1;
    const vl = encodeVarLen(bodyLen);
    const pkt = new Uint8Array(1 + vl.length + bodyLen);
    let o = 0;
    pkt[o++] = 0x82;
    for (const v of vl) pkt[o++] = v;
    pkt[o++] = (pktId >> 8) & 0xff;
    pkt[o++] = pktId & 0xff;
    pkt.set(tb, o);
    o += tb.length;
    pkt[o] = 0x00;
    return pkt;
  }

  function mqttUnsubPacket(topic, pktId) {
    const tb = encodeMqttStr(topic);
    const bodyLen = 2 + tb.length;
    const vl = encodeVarLen(bodyLen);
    const pkt = new Uint8Array(1 + vl.length + bodyLen);
    let o = 0;
    pkt[o++] = 0xa2;
    for (const v of vl) pkt[o++] = v;
    pkt[o++] = (pktId >> 8) & 0xff;
    pkt[o++] = pktId & 0xff;
    pkt.set(tb, o);
    return pkt;
  }

  function mqttPubPacket(topic, text, retain) {
    const tb = encodeMqttStr(topic);
    const pb = enc.encode(text);
    const bodyLen = tb.length + pb.length;
    const vl = encodeVarLen(bodyLen);
    const pkt = new Uint8Array(1 + vl.length + bodyLen);
    let o = 0;
    pkt[o++] = 0x30 | (retain ? 0x01 : 0x00);
    for (const v of vl) pkt[o++] = v;
    pkt.set(tb, o);
    o += tb.length;
    pkt.set(pb, o);
    return pkt;
  }

  function concatU8(a, b) {
    if (!a || !a.length) return b;
    const c = new Uint8Array(a.length + b.length);
    c.set(a, 0);
    c.set(b, a.length);
    return c;
  }

  /* ---------------- إدارة الاتصال الموحدة ---------------- */
  const seenMsgIds = new Map();
  function markSeen(id) {
    if (!id) return false;
    if (seenMsgIds.has(id)) return true;
    seenMsgIds.set(id, Date.now());
    if (seenMsgIds.size > 1200) {
      const cutoff = Date.now() - 120000;
      for (const [k, t] of seenMsgIds.entries()) {
        if (t < cutoff) seenMsgIds.delete(k);
      }
    }
    return false;
  }

  const Net = {
    peerId: MY_PEER_ID,
    roomCode: null,
    onRoomMessage: null,
    statusListeners: new Set(),

    // حالة القنوات
    ws: null,
    wsReady: false,
    wsTried: false,

    mqttWs: null,
    mqttReady: false,
    mqttBrokerIdx: 0,
    mqttRx: new Uint8Array(0),
    mqttPingTimer: null,
    mqttPktId: 1,

    bc: null,
    localRetainedCache: new Map(),

    init() {
      if (this._inited) return;
      this._inited = true;
      this._initBroadcastChannel();
      this._connectLocalServerWs();
      this._connectCloudMqtt();
    },

    onStatusChange(fn) {
      this.statusListeners.add(fn);
      return () => this.statusListeners.delete(fn);
    },

    _emitStatus() {
      const st = this.getStatus();
      for (const fn of this.statusListeners) {
        try { fn(st); } catch (e) {}
      }
    },

    getStatus() {
      const serverOk = !!this.wsReady;
      const cloudOk = !!this.mqttReady;
      const connected = serverOk || cloudOk;
      let label = 'جارٍ الاتصال بالسيرفر الثابت...';
      if (serverOk && cloudOk) label = 'متصل بالسيرفر الثابت + السحابي العالمي';
      else if (serverOk) label = 'متصل بالسيرفر المباشر الثابت';
      else if (cloudOk) label = 'متصل بالسيرفر السحابي الثابت';
      else if (this.bc) label = 'وضع الشبكة المحلية جاهز (جارٍ ربط السحابة...)';
      return { connected, serverOk, cloudOk, label };
    },

    /* -------- 1. قناة التبويبات المحلية الفورية -------- */
    _initBroadcastChannel() {
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          this.bc = new BroadcastChannel('batal-v5-royal-bc');
          this.bc.onmessage = (ev) => {
            const d = ev.data;
            if (!d || typeof d !== 'object') return;
            if (d.kind === 'STATE_REQ' && d.room === this.roomCode) {
              const cached = this.localRetainedCache.get(this.roomCode);
              if (cached) {
                this.bc.postMessage({ kind: 'MSG', room: this.roomCode, channel: 'state', payload: cached });
              }
              return;
            }
            if (d.kind === 'MSG' && d.room === this.roomCode) {
              this._dispatchIncoming(d.channel, d.payload);
            }
          };
        }
      } catch (e) {}
    },

    /* -------- 2. السيرفر المدمج عبر WebSocket (/ws) -------- */
    _connectLocalServerWs() {
      if (typeof WebSocket === 'undefined') return;
      if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws`;
      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        ws.onopen = () => {
          this.wsReady = true;
          this.wsTried = true;
          this._emitStatus();
          if (this.roomCode) {
            this._wsSend({ op: 'SUB', room: this.roomCode, peerId: this.peerId });
          }
        };
        ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (msg.op === 'SUB_ACK' && msg.room === this.roomCode && msg.retainedState) {
              this._dispatchIncoming('state', msg.retainedState);
            } else if (msg.op === 'MSG' && msg.room === this.roomCode) {
              this._dispatchIncoming(msg.channel || 'events', msg.payload);
            }
          } catch (e) {}
        };
        ws.onclose = () => {
          const wasReady = this.wsReady;
          this.wsReady = false;
          if (wasReady) this._emitStatus();
          setTimeout(() => this._connectLocalServerWs(), 4500);
        };
        ws.onerror = () => {};
      } catch (e) {}
    },

    _wsSend(obj) {
      if (this.ws && this.wsReady && this.ws.readyState === WebSocket.OPEN) {
        try { this.ws.send(JSON.stringify(obj)); } catch (e) {}
      }
    },

    /* -------- 3. السيرفر السحابي العالمي الثابت (MQTT over WSS) -------- */
    _connectCloudMqtt() {
      if (typeof WebSocket === 'undefined') return;
      const brokerUrl = CLOUD_BROKERS[this.mqttBrokerIdx % CLOUD_BROKERS.length];
      try {
        const ws = new WebSocket(brokerUrl, 'mqtt');
        ws.binaryType = 'arraybuffer';
        this.mqttWs = ws;
        this.mqttRx = new Uint8Array(0);
        let connTimeout = setTimeout(() => {
          if (!this.mqttReady) {
            try { ws.close(); } catch (e) {}
          }
        }, 6500);

        ws.onopen = () => {
          const cid = 'bm5_' + this.peerId.replace(/[^a-zA-Z0-9]/g, '').slice(-14) + '_' + Math.random().toString(36).slice(2, 6);
          try { ws.send(mqttConnectPacket(cid)); } catch (e) {}
        };

        ws.onmessage = (ev) => {
          const chunk = new Uint8Array(ev.data);
          this.mqttRx = concatU8(this.mqttRx, chunk);
          this._drainMqttPackets(ws, connTimeout);
        };

        ws.onclose = () => {
          clearTimeout(connTimeout);
          if (this.mqttPingTimer) { clearInterval(this.mqttPingTimer); this.mqttPingTimer = null; }
          const wasReady = this.mqttReady;
          this.mqttReady = false;
          if (wasReady) this._emitStatus();
          this.mqttBrokerIdx = (this.mqttBrokerIdx + 1) % CLOUD_BROKERS.length;
          setTimeout(() => this._connectCloudMqtt(), 3500);
        };
        ws.onerror = () => {};
      } catch (e) {}
    },

    _drainMqttPackets(ws, connTimeout) {
      while (this.mqttRx.length >= 2) {
        const b0 = this.mqttRx[0];
        let mul = 1, remLen = 0, idx = 1, completeLen = false;
        while (idx < this.mqttRx.length && idx <= 4) {
          const d = this.mqttRx[idx++];
          remLen += (d & 127) * mul;
          mul *= 128;
          if ((d & 128) === 0) { completeLen = true; break; }
        }
        if (!completeLen) return;
        const pktEnd = idx + remLen;
        if (this.mqttRx.length < pktEnd) return;

        const pktType = b0 & 0xf0;
        if (pktType === 0x20) {
          // CONNACK
          clearTimeout(connTimeout);
          this.mqttReady = true;
          this._emitStatus();
          if (this.mqttPingTimer) clearInterval(this.mqttPingTimer);
          this.mqttPingTimer = setInterval(() => {
            if (this.mqttWs && this.mqttReady && this.mqttWs.readyState === WebSocket.OPEN) {
              try { this.mqttWs.send(new Uint8Array([0xc0, 0x00])); } catch (e) {}
            }
          }, 22000);
          if (this.roomCode) {
            this._mqttSubscribeRoom(this.roomCode);
          }
        } else if (pktType === 0x30) {
          // PUBLISH
          const tLen = (this.mqttRx[idx] << 8) | this.mqttRx[idx + 1];
          const topic = dec.decode(this.mqttRx.subarray(idx + 2, idx + 2 + tLen));
          const qos = (b0 >> 1) & 0x03;
          const pStart = idx + 2 + tLen + (qos > 0 ? 2 : 0);
          const payloadStr = dec.decode(this.mqttRx.subarray(pStart, pktEnd));
          if (payloadStr && topic.startsWith(TOPIC_PREFIX)) {
            const rest = topic.slice(TOPIC_PREFIX.length); // "<CODE>/state" or "<CODE>/events"
            const slash = rest.indexOf('/');
            if (slash > 0) {
              const code = rest.slice(0, slash).toUpperCase();
              const ch = rest.slice(slash + 1);
              if (code === this.roomCode) {
                try {
                  const parsed = JSON.parse(payloadStr);
                  this._dispatchIncoming(ch, parsed);
                } catch (e) {}
              }
            }
          }
        }
        this.mqttRx = this.mqttRx.subarray(pktEnd);
      }
    },

    _mqttSubscribeRoom(code) {
      if (!this.mqttWs || !this.mqttReady || this.mqttWs.readyState !== WebSocket.OPEN) return;
      const wildcard = TOPIC_PREFIX + code + '/+';
      try {
        this.mqttWs.send(mqttSubPacket(wildcard, (this.mqttPktId++ & 0x7fff) || 1));
      } catch (e) {}
    },

    _mqttUnsubscribeRoom(code) {
      if (!code || !this.mqttWs || !this.mqttReady || this.mqttWs.readyState !== WebSocket.OPEN) return;
      const wildcard = TOPIC_PREFIX + code + '/+';
      try {
        this.mqttWs.send(mqttUnsubPacket(wildcard, (this.mqttPktId++ & 0x7fff) || 1));
      } catch (e) {}
    },

    /* -------- واجهة الاشتراك والنشر للغرف -------- */
    subscribeRoom(code, handler) {
      this.init();
      const clean = String(code || '').trim().toUpperCase();
      if (!clean) return;
      if (this.roomCode && this.roomCode !== clean) {
        this._mqttUnsubscribeRoom(this.roomCode);
        this._wsSend({ op: 'UNSUB', room: this.roomCode });
      }
      this.roomCode = clean;
      this.onRoomMessage = handler;

      if (this.wsReady) {
        this._wsSend({ op: 'SUB', room: clean, peerId: this.peerId });
      } else if (location.protocol === 'http:' || location.protocol === 'https:') {
        // جلب فوري عبر HTTP في حال كان WebSocket في طور الاتصال
        fetch(`/api/rooms/${encodeURIComponent(clean)}`)
          .then(r => r.ok ? r.json() : null)
          .then(d => {
            if (d && d.ok && d.state && this.roomCode === clean) {
              this._dispatchIncoming('state', d.state);
            }
          })
          .catch(() => {});
      }

      if (this.mqttReady) {
        this._mqttSubscribeRoom(clean);
      }

      if (this.bc) {
        const cached = this.localRetainedCache.get(clean);
        if (cached) setTimeout(() => this._dispatchIncoming('state', cached), 10);
        try { this.bc.postMessage({ kind: 'STATE_REQ', room: clean }); } catch (e) {}
      }
    },

    leaveRoom() {
      if (!this.roomCode) return;
      const old = this.roomCode;
      this.roomCode = null;
      this.onRoomMessage = null;
      this._wsSend({ op: 'UNSUB', room: old });
      this._mqttUnsubscribeRoom(old);
    },

    publishState(code, stateObj) {
      const clean = String(code || this.roomCode || '').trim().toUpperCase();
      if (!clean || !stateObj) return;
      const payload = Object.assign({}, stateObj, {
        msgId: 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
        senderPeerId: this.peerId,
        sentAt: Date.now()
      });
      this.localRetainedCache.set(clean, payload);

      // 1. السيرفر المدمج
      this._wsSend({ op: 'PUB', room: clean, channel: 'state', retain: true, echo: true, payload });

      // 2. السحابة الثابتة (Retained)
      if (this.mqttWs && this.mqttReady && this.mqttWs.readyState === WebSocket.OPEN) {
        try {
          this.mqttWs.send(mqttPubPacket(TOPIC_PREFIX + clean + '/state', JSON.stringify(payload), true));
        } catch (e) {}
      }

      // 3. التبويبات المحلية + المعالج المحلي
      if (this.bc) {
        try { this.bc.postMessage({ kind: 'MSG', room: clean, channel: 'state', payload }); } catch (e) {}
      }
      this._dispatchIncoming('state', payload);
    },

    publishEvent(code, eventObj) {
      const clean = String(code || this.roomCode || '').trim().toUpperCase();
      if (!clean || !eventObj) return;
      const payload = Object.assign({}, eventObj, {
        msgId: eventObj.msgId || ('ev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)),
        senderPeerId: this.peerId,
        sentAt: Date.now()
      });

      this._wsSend({ op: 'PUB', room: clean, channel: 'events', retain: false, echo: true, payload });

      if (this.mqttWs && this.mqttReady && this.mqttWs.readyState === WebSocket.OPEN) {
        try {
          this.mqttWs.send(mqttPubPacket(TOPIC_PREFIX + clean + '/events', JSON.stringify(payload), false));
        } catch (e) {}
      }

      if (this.bc) {
        try { this.bc.postMessage({ kind: 'MSG', room: clean, channel: 'events', payload }); } catch (e) {}
      }
      this._dispatchIncoming('events', payload);
    },

    clearRetained(code) {
      const clean = String(code || '').trim().toUpperCase();
      if (!clean) return;
      this.localRetainedCache.delete(clean);
      this._wsSend({ op: 'PUB', room: clean, channel: 'state', retain: true, echo: false, payload: null });
      if (this.mqttWs && this.mqttReady && this.mqttWs.readyState === WebSocket.OPEN) {
        try { this.mqttWs.send(mqttPubPacket(TOPIC_PREFIX + clean + '/state', '', true)); } catch (e) {}
      }
    },

    _dispatchIncoming(channel, payload) {
      if (!payload || typeof payload !== 'object') return;
      if (payload.msgId && markSeen(payload.msgId)) return;
      if (channel === 'state' && this.roomCode) {
        this.localRetainedCache.set(this.roomCode, payload);
      }
      if (typeof this.onRoomMessage === 'function') {
        try { this.onRoomMessage(channel, payload); } catch (e) { console.warn('[BatalNet handler error]', e); }
      }
    }
  };

  window.BatalNet = Net;
  Net.init();
})();

