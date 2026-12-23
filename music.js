// 曲を流す係。計算は裏方（Worker）が少し先まで済ませ、ここはつないで鳴らすだけ。
// 使い方：
//   const music = GameMusic.create();           // fm.js と songs.js を先に読んでおく
//   music.scene('title');                       // 場面を伝える。最初の一回は、必ずボタンを押した処理の中で呼ぶ（iPhoneのため）
//   music.scene('dive'); music.scene('rescue'); // 場面が変わるたびに呼ぶ。同じ曲なら何も起きない
//   music.setVolume(0.6); music.setMuted(true); music.stop();
(function (root) {
  'use strict';
  // 場面 → 曲。resume は、戻ってきたとき前の続きから鳴らす曲
  const SCENES = { title: 'title', gate: 'ideaA', dive: 'ideaA', dungeon: 'ideaA', battle: 'battle', rescue: 'rescue' }, RESUME = { ideaA: true };
  const SEC = 0.5, AHEAD = 2.5, LAP = 64; // 0.5秒ずつ作り、2.5秒先まで用意する。つなぎ目は64サンプルだけ重ねる

  // 裏方の仕事。頼まれた曲の続きを、一かけら作って返す
  function maker(core, reply) {
    const S = {};
    return m => {
      if (m.song) { S[m.id] = { p: new core.Player(m.song, m.sr), l: null }; if (m.from) S[m.id].p.seek(m.from); return; }
      const s = S[m.id], n = m.n, L = new Float32Array(n + LAP), R = new Float32Array(n + LAP);
      if (s.l && !m.fresh) { L.set(s.l); R.set(s.r); } else s.p.render(L.subarray(0, LAP), R.subarray(0, LAP));
      s.p.render(L.subarray(LAP), R.subarray(LAP)); s.l = L.slice(n); s.r = R.slice(n);
      for (let i = 0; i < LAP; i++) { const k = i / LAP; L[i] *= k; R[i] *= k; L[n + i] *= 1 - k; R[n + i] *= 1 - k; }
      reply({ id: m.id, gen: m.gen, L, R }, [L.buffer, R.buffer]);
    };
  }

  function create(opt = {}) {
    const core = opt.core || root.FMCore(), songs = {}; for (const [k, v] of Object.entries(opt.songs || root.MusicSongs)) songs[k] = core.compile(v);
    const AC = opt.AudioContext || root.AudioContext || root.webkitAudioContext;
    let ctx = null, master = null, cur = null, gen = 0, vol = opt.volume ?? 0.7, muted = !!opt.muted, worker = null, inline = null, timer = 0, known = {}, paused = false;
    const send = m => worker ? worker.postMessage(m) : setTimeout(() => inline(m), 0);
    function crew() { // 裏方が使えない所では、この場で計算する
      inline = maker(core, take);
      try {
        const src = `const LAP=${LAP};const make=${maker};const work=make((${root.FMCore || opt.FMCore})(),(m,t)=>postMessage(m,t));onmessage=e=>work(e.data);`;
        worker = new root.Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        worker.onmessage = e => take(e.data);
        worker.onerror = () => { worker = null; known = {}; if (cur) { const id = cur.id; cur = null; begin(id); } };
      } catch { worker = null; }
    }
    function boot() {
      if (ctx || !AC) return; try { ctx = new AC({ sampleRate: 44100, latencyHint: 'playback' }); } catch { ctx = new AC(); }
      master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination); crew(); timer = setInterval(pump, 200);
    }
    const level = () => muted ? 0 : vol * vol;
    const ramp = (g, v, s) => { const t = ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); };
    function pump() { // 先の分が足りなければ頼む
      if (!cur || !ctx || ctx.state !== 'running') return; const n = Math.round(SEC * ctx.sampleRate / 16) * 16, have = cur.at === null ? 0 : cur.at - ctx.currentTime;
      while (have + cur.wait * n / ctx.sampleRate < AHEAD && cur.wait < 5) { send({ id: cur.id, gen: cur.gen, n, fresh: cur.fresh }); cur.fresh = false; cur.wait++; }
    }
    function take(m) {
      if (!cur || m.gen !== cur.gen) return; cur.wait--; const n = m.L.length, now = ctx.currentTime;
      if (cur.at === null || cur.at < now + 0.02) { if (cur.at !== null) cur.late++; cur.at = Math.ceil((now + 0.1) * ctx.sampleRate) / ctx.sampleRate; if (!cur.t0) cur.t0 = cur.at; }
      const b = ctx.createBuffer(2, n, ctx.sampleRate); b.getChannelData(0).set(m.L); b.getChannelData(1).set(m.R);
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(cur.out); s.start(cur.at); cur.src.add(s); const mine = cur; s.onended = () => { mine.src.delete(s); s.disconnect(); };
      cur.at += (n - LAP) / ctx.sampleRate; cur.done += (n - LAP) / ctx.sampleRate; pump();
    }
    function drop(fade) { if (!cur) return; const c = cur; cur = null; ramp(c.out.gain, 0, fade); const t = ctx.currentTime + fade + 0.05; for (const s of c.src) s.stop(t); setTimeout(() => c.out.disconnect(), (fade + 0.3) * 1000); }
    function begin(id, fade = 0.03, from = 0, resume = false) {
      const out = ctx.createGain(); out.gain.value = 0; out.connect(master); const cont = resume && RESUME[id] && known[id] && !from;
      if (!cont) { send({ id, song: songs[id], sr: ctx.sampleRate, from }); known[id] = { sec: from / core.TPQ * 60 / songs[id].bpm }; }
      cur = { id, gen: ++gen, out, at: null, wait: 0, fresh: true, src: new Set(), late: 0, done: 0, t0: 0, base: known[id].sec }; ramp(out.gain, 1, fade); pump();
    }
    const mark = () => { known[cur.id].sec = cur.base + cur.done + cur.wait * SEC; }; // 裏方が作り終えた所まで進んでいる
    const wake = () => { if (!ctx || paused || muted || !cur) return; const p = ctx.resume(); if (p && p.then) p.then(pump, () => {}); else pump(); };
    const api = {
      play(id, fade = 0.8, section = '', resume = false) { // 曲を名前で鳴らす。sectionを渡すと、その部分から
        if (!songs[id]) throw new Error('曲がない：' + id); boot(); if (!ctx) return false;
        const at = section ? songs[id].map.find(m => m.name === section).bar * 192 : 0;
        if (!cur || cur.id !== id || at) { const had = !!cur; if (cur) mark(); drop(fade); begin(id, had ? fade : 0.03, at, resume); } wake(); return true;
      },
      scene(name) { return api.play(SCENES[name] || name, 0.8, '', true); },
      stop(fade = 0.4) { if (!cur) return; mark(); drop(fade); },
      setVolume(v) { vol = Math.min(1, Math.max(0, v)); if (ctx) ramp(master.gain, level(), 0.05); },
      setMuted(m) { muted = !!m; if (!ctx) return; ramp(master.gain, level(), 0.08); if (muted) setTimeout(() => { if (muted) ctx.suspend(); }, 150); else wake(); }, // 消している間は計算も止まる
      unlock: () => wake(), // 電話などで止まったあと、どこかを押したときに呼ぶと鳴り直す
      time() { if (!cur || cur.at === null) return cur ? cur.base : 0; const s = songs[cur.id], t = Math.max(0, cur.base + cur.done - Math.max(0, cur.at - ctx.currentTime)), a = s.seconds - s.loopSeconds; return t < s.seconds ? t : a + (t - a) % s.loopSeconds; }, // いま曲のどこか（秒）
      get playing() { return cur && cur.id; }, get volume() { return vol; }, get muted() { return muted; }, get late() { return cur ? cur.late : 0; }, songs,
    };
    if (root.document) root.document.addEventListener('visibilitychange', () => { paused = root.document.hidden; if (!ctx) return; if (paused) ctx.suspend(); else wake(); });
    return api;
  }
  const out = { create, maker, SCENES }; if (typeof module !== 'undefined') module.exports = out; else root.GameMusic = out;
})(globalThis);
