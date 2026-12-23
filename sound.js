// 音の係。場面に合わせて曲を替え、短い効果音を鳴らす。音が使えない所では、だまって何もしない。
// 効果音も曲と同じFM音源の計算で、はじめて鳴らすときに作る。
(function (root) {
  'use strict';
  // 場面 → [曲, どこから]
  const SONG = { title: ['title'], pair: ['title', 'A2'], omoide: ['omoide'], dive: ['ideaA'], battle: ['battle', 'A'], rescue: ['rescue'] };
  // 効果音。notes＝[始まり, 音色, 高さ, 長さ, 大きさ, 前の音からすべる秒]、noise＝[始まり, 長さ, 低い側, 高い側, 大きさ, 消える速さ]
  const DEF = {
    tap: { len: 0.14, gain: 0.12, notes: [[0, 'pluck', 81, 0.04, 110]] },
    voice: { len: 0.07, gain: 0.1, notes: [[0, 'blip', 69, 0.035, 110]] },
    cut: { len: 0.26, gain: 0.3, notes: [[0.02, 'thud', 45, 0.08, 118]], noise: [[0, 0.16, 1800, 9000, 0.9, 22]] },
    down: { len: 0.6, gain: 0.28, notes: [[0, 'thud', 50, 0.1, 118], [0.1, 'thud', 38, 0.2, 118, 0.12]], noise: [[0, 0.45, 200, 2600, 0.8, 9]] },
    up: { len: 0.9, gain: 0.2, notes: [[0, 'bell', 74, 0.1, 114], [0.07, 'bell', 78, 0.1, 114], [0.14, 'bell', 81, 0.1, 114], [0.21, 'bell', 86, 0.3, 118]] },
    stairs: { len: 0.7, gain: 0.25, notes: [[0, 'thud', 57, 0.06, 112], [0.13, 'thud', 53, 0.06, 112], [0.26, 'thud', 50, 0.06, 112], [0.39, 'thud', 45, 0.1, 112]] },
    foe: { len: 0.45, gain: 0.16, notes: [[0, 'growl', 41, 0.22, 116], [0.2, 'growl', 36, 0.12, 116, 0.1]] },
    big: { len: 1.1, gain: 0.26, notes: [[0, 'growl', 45, 0.3, 122], [0.3, 'growl', 33, 0.6, 122, 0.25]], noise: [[0, 0.9, 60, 700, 0.8, 4]] },
    shout: { len: 0.7, gain: 0.2, notes: [[0, 'flute', 76, 0.14, 116], [0.15, 'flute', 81, 0.34, 118, 0.05]] },
    step: { len: 0.12, gain: 0.1, noise: [[0, 0.09, 150, 1400, 1, 45]] },
    wall: { len: 0.3, gain: 0.3, notes: [[0, 'thud', 38, 0.1, 118]], noise: [[0, 0.12, 100, 900, 0.9, 25]] },
    met: { len: 1.2, gain: 0.22, notes: [[0, 'bell', 81, 0.12, 116], [0.12, 'bell', 88, 0.7, 118]] },
    join: { len: 1.9, gain: 0.26, notes: [[0, 'brass', 69, 0.1, 116], [0.13, 'brass', 69, 0.1, 116], [0.26, 'brass', 69, 0.1, 116], [0.39, 'brass', 74, 0.3, 118], [0.72, 'brass', 73, 0.12, 116], [0.87, 'brass', 76, 0.75, 120]], low: [[0.39, 'brass', 66, 0.3, 108], [0.72, 'brass', 64, 0.12, 108], [0.87, 'brass', 69, 0.75, 110]] },
    dark: { len: 1.2, gain: 0.22, notes: [[0, 'reed', 64, 0.2, 114], [0.22, 'reed', 60, 0.2, 114], [0.44, 'reed', 57, 0.2, 114], [0.66, 'reed', 51, 0.45, 114, 0.1]] },
    yakusoku: { len: 1.8, gain: 0.24, notes: [[0, 'bell', 86, 0.2, 114], [0.16, 'bell', 90, 0.2, 114], [0.32, 'bell', 93, 1, 116]], low: [[0.32, 'bell', 74, 1, 108]] },
    noise: { len: 1.7, gain: 0.16, noise: [[0, 1.6, 500, 8000, 0.9, 0], [0.2, 0.12, 100, 1500, 1.4, 6], [0.75, 0.2, 100, 1500, 1.4, 6]] },
    kuzure: { len: 1.8, gain: 0.3, notes: [[0, 'thud', 36, 0.4, 120], [0.35, 'thud', 33, 0.5, 120, 0.1], [0.8, 'thud', 31, 0.6, 116, 0.1]], noise: [[0, 1.5, 50, 900, 1, 2.5], [0.3, 0.8, 80, 1600, 0.8, 5]] },
    off: { len: 0.4, gain: 0.25, notes: [[0, 'blip', 45, 0.05, 118]], noise: [[0, 0.05, 200, 6000, 1, 40]] },
  };
  function patches() {
    const { V, P } = root.MusicKit;
    return { ...P, // 効果音だけの音色
      blip: V(4, 2, [[31, 14, 9, 11, 3, 24, 1, 2, 0], [31, 13, 9, 12, 2, 6, 1, 1, 0], [31, 14, 9, 11, 3, 28, 1, 1, 0], [31, 13, 9, 12, 2, 12, 1, 1, 0]]),
      thud: V(4, 6, [[31, 17, 8, 9, 4, 14, 1, 1, 0], [31, 14, 9, 9, 3, 2, 1, 1, 0], [31, 18, 8, 9, 4, 18, 1, 3, 0], [31, 15, 9, 9, 3, 6, 1, 0, 0]]),
      growl: V(3, 7, [[26, 8, 2, 7, 1, 14, 0, 1, 2], [24, 8, 2, 7, 1, 20, 0, 1, 0], [24, 8, 2, 7, 1, 18, 0, 3, 5], [22, 7, 3, 7, 1, 3, 0, 1, 0]], { lfo: { hz: 11, pm: 40, am: 3, wait: 0 } }),
    };
  }
  function render(core, P, d, sr) { // 一つ分の波形
    const BLK = core.BLK, n = Math.ceil(d.len * sr / BLK) * BLK, a = new Float32Array(n), buf = new Float32Array(BLK);
    for (const list of [d.notes, d.low]) {
      if (!list) continue; const ch = new core.Fm(sr); let i = 0, stop = -1;
      for (let o = 0; o < n; o += BLK) { const t = o / sr; if (stop >= 0 && t >= stop) { ch.off(); stop = -1; } while (i < list.length && list[i][0] <= t) { const [, p, m, l, v, s] = list[i++]; ch.set(P[p]); ch.key(m, (127 - v) * 8, s || 0, false); stop = t + l; } buf.fill(0); if (ch.run(buf)) for (let k = 0; k < BLK; k++) a[o + k] += buf[k] * 0.5; }
    }
    let r = 0x1357; const rnd = () => { r ^= r << 13; r ^= r >>> 17; r ^= r << 5; return (r >>> 0) / 2147483648 - 1; };
    for (const [t, l, lo, hi, amp, fall] of d.noise || []) { const kl = 1 - Math.exp(-6.283 * hi / sr), kh = 1 - Math.exp(-6.283 * lo / sr), at = Math.round(t * sr), m = Math.round(l * sr); let x = 0, y = 0; for (let i = 0; i < m && at + i < n; i++) { x += kl * (rnd() - x); y += kh * (x - y); a[at + i] += (x - y) * amp * 0.7 * Math.exp(-fall * i / sr) * Math.min(1, i / 60, (m - i) / 400); } }
    let top = 0; for (let i = 0; i < n; i++) { if (i > n - 400) a[i] *= (n - i) / 400; a[i] = Math.tanh(a[i]); top = Math.max(top, Math.abs(a[i])); } if (top > 0) for (let i = 0; i < n; i++) a[i] /= top; return a; // 大きさは gain でそろえる
  }

  function create({ store, key = 'oto' } = {}) {
    let on = true, awake = false, want = null, got, music = null, ctx = null, out = null, core = null, P = null, broken = false; const bank = {}; try { on = store.getItem(key) !== '0'; } catch { /* 覚えられない所では、いつも「あり」から */ }
    const AC = root.AudioContext || root.webkitAudioContext;
    function open() { // はじめて音が要るときに、一度だけ
      if (music || broken || !AC) return !!music;
      try {
        core = root.FMCore(); P = patches(); const songs = {}; for (const [id] of Object.values(SONG)) songs[id] = root.MusicSongs[id];
        music = root.GameMusic.create({ core, songs, volume: 0.8, AudioContext: function (o) { try { ctx = new AC({ ...o, latencyHint: 'interactive' }); } catch { ctx = new AC(); } out = ctx.createGain(); out.connect(ctx.destination); return ctx; } });
      } catch (e) { broken = true; music = null; } return !!music;
    }
    function sync(fade = 0.5) { // いまの場面の曲にそろえる
      if (!on || !awake || got === want || !open()) return; got = want;
      try { if (want) music.play(SONG[want][0], fade, SONG[want][1] || '', true); else music.stop(fade); } catch { broken = true; }
    }
    return {
      get on() { return on; },
      wake() { awake = true; if (on && music) try { music.unlock(); if (ctx && ctx.state !== 'running') ctx.resume(); } catch { /* つぎに押したときに、また試す */ } }, // ボタンを押した処理の中で呼ぶ
      music(name, fade) { want = name; sync(fade); }, sync,
      toggle() { on = !on; try { store.setItem(key, on ? '1' : '0'); } catch { /* 今回だけ */ } if (music) try { music.setMuted(!on); } catch { broken = true; } if (on) sync(); return on; },
      sfx(name, { vol = 1, pitch = 1 } = {}) {
        if (!on || !ctx || ctx.state !== 'running') return; const d = DEF[name];
        try { if (!bank[name]) { const a = render(core, P, d, ctx.sampleRate), b = ctx.createBuffer(1, a.length, ctx.sampleRate); b.getChannelData(0).set(a); bank[name] = b; } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bank[name]; s.playbackRate.value = pitch; g.gain.value = d.gain * vol; s.connect(g); g.connect(out); s.onended = () => { s.disconnect(); g.disconnect(); }; s.start(); } catch { /* 音が出なくても、遊びは続ける */ }
      },
    };
  }
  root.Sound = { create, render, patches, DEF, SONG };
})(typeof window === 'undefined' ? globalThis : window);
