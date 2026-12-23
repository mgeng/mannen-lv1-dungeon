// FM音源エンジン（計算だけ。ブラウザのWorkerでも、Nodeでも、同じ関数が同じ波形を出す）
// 80年代の国産PCの音源と同じ組み立て：4オペレーターFM×6、矩形波×3、リズム。
// 音色の数値は実機と同じ意味（AR DR SR RR SL TL KS MUL DT／アルゴリズム0〜7／フィードバック0〜7）。
// 実機にない味つけは、やまびこ（echo）と、最後の音割れ止めだけ。
function FMCore() {
  'use strict';
  const BLK = 16, TPQ = 48, TAB = 4096, MASK = TAB - 1, BIAS = TAB * 64;
  const SIN = new Float32Array(TAB); for (let i = 0; i < TAB; i++) SIN[i] = Math.sin((i + 0.5) / TAB * 2 * Math.PI);
  const AMP = new Float32Array(1025); for (let i = 0; i < 1024; i++) AMP[i] = Math.pow(10, -i * 0.09375 / 20); AMP[1023] = AMP[1024] = 0; // 減衰1目盛り＝0.09375dB
  const CARRIER = [[3], [3], [3], [3], [1, 3], [1, 2, 3], [1, 2, 3], [0, 1, 2, 3]];
  const DT = [0, 0.7, 1.5, 2.2, 0, -0.7, -1.5, -2.2]; // DTの一段を、中音域でのセントに直したもの
  const midi2hz = m => 440 * Math.pow(2, (m - 69) / 12);

  // ── FM 1チャンネル
  class Fm {
    constructor(sr) { this.sr = sr; this.ph = new Float64Array(4); this.att = new Float64Array(4).fill(1023); this.st = [4, 4, 4, 4]; this.g = new Float32Array(4); this.f1 = this.f2 = 0; this.on = false; this.p = null; this.pitch = 60; this.slide = 0; this.t = 0; this.vol = 0; this.det = 0; this.egps = 17757 * BLK / sr; this.inc = new Float64Array(16); this.exp = new Float64Array(4); this.sl = new Float64Array(4); this.pi = new Float64Array(4); this.g0 = new Float64Array(4); this.dg = new Float64Array(4); }
    set(p) { if (this.p === p) return; const was = this.mod; this.p = p; this.car = CARRIER[p.alg]; this.mod = [0, 1, 2, 3].map(i => !this.car.includes(i)); if (was) for (let i = 0; i < 4; i++) if (was[i] !== this.mod[i]) { this.g[i] = 0; this.att[i] = 1023; } /* 役が変わった所は、前の音色の強さを持ちこさない */ this.mul = p.op.map(o => (o.mul || 0.5) * Math.pow(2, DT[o.dt || 0] / 1200)); this.fb = p.fb ? Math.pow(2, p.fb - 10) * (this.mod[0] ? 1 : TAB * 4) : 0; }
    key(note, vol, slide, legato) {
      const p = this.p; if (slide > 0) { this.from = this.pitch; this.sT = 0; this.slide = slide; } else this.slide = 0;
      this.note = note; if (!slide) this.pitch = note; this.vol = vol;
      if (legato && this.on) return;
      let quiet = true; for (const i of this.car) if (this.att[i] < 640) quiet = false;
      if (quiet) { this.ph.fill(0); this.f1 = this.f2 = 0; } // 鳴っている最中の打ち直しでは位相を戻さない（プチ音よけ）
      const kc = Math.max(0, Math.min(31, Math.floor(note / 12 - 1) * 4 + Math.floor((note % 12) / 3)));
      for (let i = 0; i < 4; i++) { const o = p.op[i], ks = kc >> (3 - o.ks); [2 * o.ar + ks, o.dr ? 2 * o.dr + ks : 0, o.sr ? 2 * o.sr + ks : 0, 4 * o.rr + 2 + ks].forEach((x, j) => { const r = Math.min(63, x); this.inc[i * 4 + j] = r < 2 ? 0 : this.egps * Math.pow(2, (r >> 2) - 12) * (1 + (r & 3) / 4); if (j === 0) { this.exp[i] = r >= 62 ? 0 : Math.exp(-this.inc[i * 4] / 16); } }); this.sl[i] = o.sl === 15 ? 992 : o.sl * 32; this.st[i] = 0; }
      this.on = true; this.t = 0;
    }
    off() { if (this.on) { this.on = false; for (let i = 0; i < 4; i++) this.st[i] = 3; } }
    eg(i) { // 包絡線を1ブロック進める
      let a = this.att[i], s = this.st[i]; if (s === 4) return 1023; const inc = this.inc[i * 4 + s];
      if (s === 0) { const e = this.exp[i]; a = e ? a * e - inc / 16 : 0; if (a <= 0.5) { a = 0; s = 1; } }
      else { a += inc; const sl = this.sl[i]; if (s === 1 && a >= sl) { a = Math.max(a - inc, sl); s = 2; } if (a >= 1023) { a = 1023; if (s === 3) s = 4; } }
      this.att[i] = a; this.st[i] = s; return a;
    }
    run(out) { // BLKサンプル。無音ならfalse
      const p = this.p; if (!p) return false;
      let live = false; for (const i of this.car) if (this.st[i] !== 4) live = true; if (!live) { this.g.fill(0); return false; }
      const dt = BLK / this.sr; this.t += dt;
      let n = this.note; if (this.slide) { this.sT += dt; const k = Math.min(1, this.sT / this.slide); n = this.from + (this.note - this.from) * k; if (k >= 1) this.slide = 0; } this.pitch = n;
      const l = p.lfo; let am = 0, cents = this.det;
      if (l) { const k = Math.min(1, Math.max(0, (this.t - (l.wait || 0)) / 0.25)); const w = Math.sin(this.t * l.hz * 2 * Math.PI); cents += (l.pm || 0) * w * k; am = (l.am || 0) * (0.5 + 0.5 * w) * k / 0.09375; }
      const base = 440 * Math.pow(2, (n + cents / 100 - 69) / 12) * TAB / this.sr;
      const inc = this.pi, g0 = this.g0, dg = this.dg, ph = this.ph, bv = this.vol * (p.bright || 0);
      for (let i = 0; i < 4; i++) {
        const o = p.op[i], car = !this.mod[i];
        inc[i] = base * this.mul[i];
        const a = Math.min(1023, this.eg(i) + o.tl * 8 + (car ? this.vol + am : bv)), g = AMP[a | 0] * (car ? 1 : TAB * 4); // 変調側の全開は±4周期
        g0[i] = this.g[i]; dg[i] = (g - g0[i]) / BLK; this.g[i] = g;
      }
      let a0 = g0[0], a1 = g0[1], a2 = g0[2], a3 = g0[3], p0 = ph[0], p1 = ph[1], p2 = ph[2], p3 = ph[3], f1 = this.f1, f2 = this.f2; const d0 = dg[0], d1 = dg[1], d2 = dg[2], d3 = dg[3], i0 = inc[0], i1 = inc[1], i2 = inc[2], i3 = inc[3];
      const fb = this.fb, S = SIN; // FB7で±2周期
      const alg = p.alg;
      for (let k = 0; k < BLK; k++) {
        const o1 = S[(p0 + (f1 + f2) * fb + BIAS) & MASK] * a0; f2 = f1; f1 = o1; let y, x2, x3;
        switch (alg) {
          case 0: x2 = S[(p1 + o1 + BIAS) & MASK] * a1; x3 = S[(p2 + x2 + BIAS) & MASK] * a2; y = S[(p3 + x3 + BIAS) & MASK] * a3; break;
          case 1: x2 = S[p1 & MASK] * a1; x3 = S[(p2 + o1 + x2 + BIAS) & MASK] * a2; y = S[(p3 + x3 + BIAS) & MASK] * a3; break;
          case 2: x2 = S[p1 & MASK] * a1; x3 = S[(p2 + x2 + BIAS) & MASK] * a2; y = S[(p3 + o1 + x3 + BIAS) & MASK] * a3; break;
          case 3: x2 = S[(p1 + o1 + BIAS) & MASK] * a1; x3 = S[p2 & MASK] * a2; y = S[(p3 + x2 + x3 + BIAS) & MASK] * a3; break;
          case 4: x3 = S[p2 & MASK] * a2; y = S[(p1 + o1 + BIAS) & MASK] * a1 + S[(p3 + x3 + BIAS) & MASK] * a3; break;
          case 5: y = S[(p1 + o1 + BIAS) & MASK] * a1 + S[(p2 + o1 + BIAS) & MASK] * a2 + S[(p3 + o1 + BIAS) & MASK] * a3; break;
          case 6: y = S[(p1 + o1 + BIAS) & MASK] * a1 + S[p2 & MASK] * a2 + S[p3 & MASK] * a3; break;
          default: y = o1 + S[p1 & MASK] * a1 + S[p2 & MASK] * a2 + S[p3 & MASK] * a3;
        }
        out[k] = y; p0 += i0; p1 += i1; p2 += i2; p3 += i3; a0 += d0; a1 += d1; a2 += d2; a3 += d3;
      }
      this.ph[0] = p0 % TAB; this.ph[1] = p1 % TAB; this.ph[2] = p2 % TAB; this.ph[3] = p3 % TAB; this.f1 = f1; this.f2 = f2;
      return true;
    }
  }

  // ── 矩形波（と雑音）1チャンネル。音量は16段の階段で下がる
  class Ssg {
    constructor(sr) { this.sr = sr; this.ph = 0; this.a = 0; this.lv = 200; this.st = 2; this.g = 0; this.n = 1; this.det = 0; this.t = 0; this.pitch = 60; this.nh = 0; this.nv = 1; }
    set(p) { this.p = p; }
    key(note, vol, slide, legato) { this.note = this.pitch = note; this.vol = vol * 0.09375; if (legato && this.st === 0) return; this.lv = 0; this.st = 0; this.t = 0; }
    off() { if (this.st === 0) this.st = 1; }
    run(out) {
      const p = this.p; if (!p || this.st === 2) return false; const dt = BLK / this.sr; this.t += dt;
      if (this.st === 0) { if (this.lv < (p.sus ?? 90)) this.lv = Math.min(p.sus ?? 90, this.lv + (p.dec || 0) * dt); } else this.lv += (p.rel || 200) * dt;
      if (this.lv > 60) { this.lv = 60; if (this.st === 1) this.st = 2; }
      const step = Math.floor(this.lv / 2) * 2, att = Math.min(1, this.t / (p.att || 0.001)), g = this.st === 2 || step >= 58 ? 0 : Math.pow(10, -(step + this.vol) / 20) * 0.5 * att, dg = (g - this.g) / BLK;
      const l = p.lfo, vib = l ? l.pm * Math.sin(this.t * l.hz * 2 * Math.PI) * Math.min(1, Math.max(0, (this.t - (l.wait || 0)) / 0.25)) : 0;
      const inc = midi2hz(this.note + (vib + this.det) / 100) / this.sr; let a = this.g, ph = this.ph;
      for (let k = 0; k < BLK; k++) {
        let y = ph < 0.5 ? 1 : -1; let t = ph, z = ph < 0.5 ? ph + 0.5 : ph - 0.5; // 角を丸めて折り返しを減らす
        if (t < inc) { t /= inc; y += t + t - t * t - 1; } else if (t > 1 - inc) { t = (t - 1) / inc; y += t * t + t + t + 1; } if (z < inc) { z /= inc; y -= z + z - z * z - 1; } else if (z > 1 - inc) { z = (z - 1) / inc; y -= z * z + z + z + 1; }
        out[k] = y * a; a += dg; ph += inc; if (ph >= 1) ph -= 1;
      }
      this.ph = ph; this.g = g; return true;
    }
  }

  // ── リズム。起動時に短い波形を作っておき、鳴らすだけにする
  function drums(sr) {
    let seed = 0x1357; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2147483648 - 1; };
    const mk = (sec, f) => { const n = Math.ceil(sec * sr), a = new Float32Array(n); f(a, n); const tail = Math.min(n, Math.round(sr * 0.004)); for (let i = 0; i < tail; i++) a[n - 1 - i] *= i / tail; return a; };
    const E = Math.exp, T = 2 * Math.PI;
    const noise = (a, n, lo, hi, amp) => { let l = 0, h = 0; const kl = 1 - E(-T * hi / sr), kh = 1 - E(-T * lo / sr); for (let i = 0; i < n; i++) { const x = rnd(); l += kl * (x - l); h += kh * (l - h); a[i] += (l - h) * amp(i / sr); } };
    const metal = (a, n, fs, lo, amp) => { let h = 0; const kh = 1 - E(-T * lo / sr); for (let i = 0; i < n; i++) { let x = 0; for (const f of fs) x += Math.sin(T * f * i / sr + 2.2 * Math.sin(T * f * 1.483 * i / sr)); x /= fs.length; h += kh * (x - h); a[i] += (x - h) * amp(i / sr); } };
    const M = [3170, 4330, 5470, 6810];
    return {
      bd: mk(0.3, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (52 + 150 * E(-t * 38)) / sr; a[i] = Math.sin(T * p) * E(-t * 11) * 0.95 + Math.sin(T * p * 2) * E(-t * 30) * 0.25; } noise(a, n, 800, 5000, t => 0.5 * E(-t * 320)); }),
      sd: mk(0.26, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (178 + 90 * E(-t * 60)) / sr; a[i] = Math.sin(T * p + 0.8 * Math.sin(T * p * 1.6)) * E(-t * 24) * 0.55; } noise(a, n, 900, 8500, t => 0.95 * E(-t * 17)); }),
      rim: mk(0.07, (a, n) => { for (let i = 0; i < n; i++) { const t = i / sr; a[i] = (Math.sin(T * 1720 * t + 1.5 * Math.sin(T * 2450 * t)) * 0.6 + Math.sin(T * 480 * t) * 0.4) * E(-t * 95); } }),
      hh: mk(0.07, (a, n) => { noise(a, n, 6500, 15000, t => 0.6 * E(-t * 75)); metal(a, n, M, 5000, t => 0.35 * E(-t * 85)); }),
      oh: mk(0.32, (a, n) => { noise(a, n, 6000, 15000, t => 0.5 * E(-t * 13)); metal(a, n, M, 5000, t => 0.32 * E(-t * 14)); }),
      cy: mk(1.7, (a, n) => { noise(a, n, 3800, 15000, t => 0.6 * E(-t * 3.2)); metal(a, n, [2310, 3170, 4330, 5470, 6810], 3500, t => 0.28 * E(-t * 3.8)); }),
      tl: mk(0.4, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (98 + 60 * E(-t * 22)) / sr; a[i] = Math.sin(T * p + 0.5 * Math.sin(T * p * 1.5)) * E(-t * 10) * 0.8; } }),
      th: mk(0.34, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (155 + 80 * E(-t * 24)) / sr; a[i] = Math.sin(T * p + 0.5 * Math.sin(T * p * 1.5)) * E(-t * 12) * 0.75; } }),
      dp: mk(0.16, (a, n) => { let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (1050 + 900 * (1 - E(-t * 26))) / sr; a[i] = Math.sin(T * p) * E(-t * 34) * Math.min(1, t * 900) * 0.6; } }), // しずく
    };
  }

  // ── 曲を鳴らす人。renderを呼ぶたびに続きを書く。くり返しは時計を戻すだけなので、余韻は途切れない
  class Player {
    constructor(song, sr, only) { // song は compile の結果。only は確かめ用（鳴らすトラック名の配列）
      this.s = song; this.sr = sr; this.only = only || null; const k = 60 / (song.bpm * TPQ) * sr / BLK; this.at = t => Math.round(t * k);
      this.pos = 0; this.i = 0; this.pass = 0; this.end = this.at(song.end); this.loop = this.at(song.loop);
      this.ev = song.ev.map(e => ({ ...e, b: this.at(e.t) })); this.li = this.ev.findIndex(e => e.t > song.loop || (e.t === song.loop && e.k !== 0)); // くり返しの頭（そこで終わる音の分は飛ばす）
      this.ch = song.tracks.map(t => { const c = t.type === 'fm' ? new Fm(sr) : t.type === 'ssg' ? new Ssg(sr) : null; if (c) c.det = t.det || 0; return c; });
      this.pan = song.tracks.map(t => { const a = ((t.pan || 0) + 1) * Math.PI / 4; return [Math.cos(a) * Math.SQRT2 * t.gain, Math.sin(a) * Math.SQRT2 * t.gain, t.echo || 0]; });
      this.kit = drums(sr); this.hits = []; this.buf = new Float32Array(BLK); this.bl = new Float32Array(BLK); this.br = new Float32Array(BLK); this.el = new Float32Array(BLK); this.er = new Float32Array(BLK);
      const e = song.echo; this.dn = Math.max(BLK, Math.round(e.ticks * 60 / (song.bpm * TPQ) * sr)); this.dl = new Float32Array(this.dn); this.dr = new Float32Array(this.dn); this.di = 0; this.fl = this.fr = 0; this.ek = 1 - Math.exp(-2 * Math.PI * (e.hz || 3200) / sr);
      this.hk = 1 - Math.exp(-2 * Math.PI * 28 / sr); this.lk = 1 - Math.exp(-2 * Math.PI * 13000 / sr); this.h = [0, 0]; this.lp = [0, 0]; this.over = 0; this.peak = 0;
    }
    seek(tick) { this.pos = this.at(tick); this.i = this.ev.findIndex(e => e.b >= this.pos && e.k !== 0); } // 途中から
    fire(e) {
      if (this.only && !this.only.includes(this.s.tracks[e.c].id)) return; const c = this.ch[e.c];
      if (e.k === 0) c.off(); else if (e.k === 1) { c.set(this.s.patches[e.p]); c.key(e.n, e.v, e.s || 0, e.l); } else this.hits.push({ a: this.kit[e.d], i: 0, g: Math.pow(10, -e.v * 0.09375 / 20), c: e.c, pn: e.pn });
    }
    block() {
      if (this.pos >= this.end) { while (this.i < this.ev.length) this.fire(this.ev[this.i++]); this.pos = this.loop; this.i = this.li; this.pass++; }
      while (this.i < this.ev.length && this.ev[this.i].b <= this.pos) this.fire(this.ev[this.i++]);
      this.pos++;
      const { bl, br, el, er, buf } = this; bl.fill(0); br.fill(0); el.fill(0); er.fill(0);
      for (let c = 0; c < this.ch.length; c++) { const v = this.ch[c]; if (!v || !v.run(buf)) continue; const [l, r, s] = this.pan[c]; for (let k = 0; k < BLK; k++) { const x = buf[k]; bl[k] += x * l; br[k] += x * r; if (s) { el[k] += x * l * s; er[k] += x * r * s; } } }
      for (let j = this.hits.length - 1; j >= 0; j--) { const h = this.hits[j], [l, r, s] = this.pan[h.c], a = h.a, gl = h.g * l * (1 - Math.max(0, h.pn)), gr = h.g * r * (1 + Math.min(0, h.pn)); for (let k = 0; k < BLK && h.i < a.length; k++, h.i++) { const x = a[h.i]; bl[k] += x * gl; br[k] += x * gr; if (s) { el[k] += x * gl * s; er[k] += x * gr * s; } } if (h.i >= a.length) this.hits.splice(j, 1); }
      const fb = this.s.echo.fb, wet = this.s.echo.wet, ek = this.ek; let di = this.di, fl = this.fl, fr = this.fr;
      for (let k = 0; k < BLK; k++) { const x = this.dl[di], y = this.dr[di]; fl += ek * (x - fl); fr += ek * (y - fr); this.dl[di] = el[k] + fr * fb + 1e-20; this.dr[di] = er[k] + fl * fb + 1e-20; if (++di === this.dn) di = 0; bl[k] += fl * wet; br[k] += fr * wet; } // 左右に行き来するやまびこ
      this.di = di; this.fl = fl; this.fr = fr;
    }
    render(L, R) { // 長さはBLKの倍数
      const G = this.s.gain, h = this.h, q = this.lp;
      for (let o = 0; o < L.length; o += BLK) {
        this.block();
        for (let k = 0; k < BLK; k++) {
          let x = this.bl[k] * G, y = this.br[k] * G; q[0] += this.lk * (x - q[0]); q[1] += this.lk * (y - q[1]); h[0] += this.hk * (q[0] - h[0]); h[1] += this.hk * (q[1] - h[1]); x = q[0] - h[0]; y = q[1] - h[1];
          const m = Math.max(Math.abs(x), Math.abs(y)); if (m > this.peak) this.peak = m; if (m > 0.7) this.over++;
          L[o + k] = x > 0.7 ? 0.7 + 0.25 * Math.tanh((x - 0.7) / 0.25) : x < -0.7 ? -0.7 + 0.25 * Math.tanh((x + 0.7) / 0.25) : x; R[o + k] = y > 0.7 ? 0.7 + 0.25 * Math.tanh((y - 0.7) / 0.25) : y < -0.7 ? -0.7 + 0.25 * Math.tanh((y + 0.7) / 0.25) : y;
        }
      }
    }
  }

  // ── 楽譜（MML）を読む
  // 音 c d e f g a b（+ - で半音）と長さ（4 8. など、^で足す）、r 休み、o オクターブ、> 上へ < 下へ、l 長さの既定、
  // v 音量0〜127、q 音の切り方1〜8、@名前 音色、~ 前の音からすべらせる、! 強く、[ ]回数 くり返し、| 小節線（ずれていたら読み込みで止まる）
  const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function mml(src, st, where) {
    for (let g = 0; g < 9 && src.includes('['); g++) src = src.replace(/\[([^\[\]]*)\](\d+)/g, (_, a, n) => (a + ' ').repeat(+n));
    const out = [], re = /\s+|\|([:]?)|@([a-zA-Z]\w*)|([ovlq])(\d+)(\.*)|([<>])|([~!]*)([a-gr])([+-]?)(\d*)(\.*)((?:\^\d+\.*)*)/y; let t = 0, m, { o = 4, l = 48, v = 110, q = 8, p } = st;
    const len = (n, dots, dflt) => { let x = n ? 192 / +n : dflt, y = x; for (const _ of dots || '') x += (y /= 2); if (!Number.isInteger(x)) throw new Error(`${where}: 長さ ${n}${dots}`); return x; };
    while (re.lastIndex < src.length) {
      const at = re.lastIndex; m = re.exec(src); if (!m) throw new Error(`${where}: 読めない「${src.slice(at, at + 12)}」`);
      if (m[0] === '|') { if (t % 192) throw new Error(`${where}: 小節線がずれている（${t / 192}小節、「${src.slice(Math.max(0, at - 30), at)}」）`); }
      else if (m[2]) p = m[2];
      else if (m[3]) { if (m[3] === 'o') o = +m[4]; if (m[3] === 'v') v = +m[4]; if (m[3] === 'l') l = len(m[4], m[5]); if (m[3] === 'q') q = +m[4]; }
      else if (m[6]) o += m[6] === '>' ? 1 : -1;
      else if (m[8]) { let d = len(m[10], m[11], l); for (const x of m[12].matchAll(/\^(\d+)(\.*)/g)) d += len(x[1], x[2]); if (m[8] !== 'r') out.push({ t, d: Math.max(3, Math.round(d * q / 8)), n: (o + 1) * 12 + NOTE[m[8]] + (m[9] === '+' ? 1 : m[9] === '-' ? -1 : 0), v: Math.min(127, v + (m[7].includes('!') ? 8 : 0)), p, s: m[7].includes('~') ? 0.07 : 0 }); t += d; }
    }
    return { out, t };
  }

  // ── 曲データを、時刻順の出来事に直す
  function compile(song) {
    const names = Object.keys(song.patches), ev = [], bars = [], notes = []; let T = 0, loop = 0;
    const tr = song.tracks.map(t => ({ gain: 1, ...t, gain: Math.pow(10, (t.db || 0) / 20) }));
    for (const item of song.order) {
      if (item === '*') { loop = T; continue; }
      const [nm, up = 0] = item.split(':'), sec = song.sections[nm], L = sec.bars * 192; bars.push({ name: item, bar: T / 192, bars: sec.bars });
      const got = {}; const get = id => {
        if (got[id]) return got[id]; const t = tr.find(x => x.id === id); let d = sec[id];
        if (!d) return got[id] = [];
        if (d.copy) return got[id] = get(d.copy).map(x => ({ ...x, t: x.t + (d.wait || 0), d: Math.min(x.d, L - x.t - (d.wait || 0)), n: x.n + (d.up || 0), v: x.v - (d.down || 0), p: d.p || x.p })).filter(x => x.d > 2);
        if (typeof d === 'string') { const r = mml(d, { ...t }, `${song.id}/${nm}/${id}`); if (r.t !== L) throw new Error(`${song.id}/${nm}/${id}: ${r.t / 192}小節（${sec.bars}小節のはず）`); d = r.out; }
        return got[id] = d.map(x => ({ v: t.v || 110, s: 0, ...x, p: x.p || t.p }));
      };
      tr.forEach((t, c) => {
        if (t.type === 'drum') { for (const x of sec[t.id] || []) ev.push({ t: T + x.t, k: 2, c, d: x.d, v: (127 - (x.v ?? 110)) * 8, pn: x.pn || 0 }); return; }
        const ns = get(t.id).slice().sort((a, b) => a.t - b.t);
        ns.forEach((x, i) => {
          const nx = ns[i + 1], e = Math.min(x.t + x.d, nx ? nx.t : L, L), tie = nx && nx.s && nx.t === e; if (names.indexOf(x.p) < 0) throw new Error(`音色がない：${x.p}`);
          ev.push({ t: T + x.t, k: 1, c, n: x.n + +up, v: (127 - x.v) * 8, p: x.p, s: x.s, l: !!x.s }); if (!tie) ev.push({ t: T + e, k: 0, c });
          notes.push({ id: t.id, t: T + x.t, d: e - x.t, n: x.n + +up, v: x.v, p: x.p, bar: Math.floor((T + x.t) / 192), sec: item });
        });
      });
      T += L;
    }
    ev.sort((a, b) => a.t - b.t || a.k - b.k);
    return { id: song.id, bpm: song.bpm, gain: Math.pow(10, (song.db || 0) / 20), echo: song.echo, patches: song.patches, tracks: tr, ev, loop, end: T, map: bars, notes, chords: song.chords, seconds: T / TPQ * 60 / song.bpm, loopSeconds: (T - loop) / TPQ * 60 / song.bpm };
  }
  return { compile, Player, Fm, mml, BLK, TPQ };
}
if (typeof module !== 'undefined') module.exports = FMCore; else globalThis.FMCore = FMCore;
