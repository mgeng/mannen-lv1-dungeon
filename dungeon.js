// 一人称の通路を描く。階ごとの岩肌、灯り、色もここで決める（絵のファイルは使わない）。
(function (root) {
  'use strict';
  const EYE = 0.52, TS = 256, LM = 12; // LM：1マスあたりの明るさの細かさ

  // rock：岩の色（暗い所、明るい所、混ぜる色）　frame：柱の色と太さ　cell：割れ目の細かさ　wet：水たまりの広さ
  // tint：灯りの色　haze：暗がりの色　torch：手もとの灯り　high：天井の高さ　look：灯り・札・縦穴
  // ramp：使ってよい16色（暗い順に10色と、差し色6色）
  const THEMES = {
    mine: { rock: [[92, 78, 82], [150, 128, 112], [104, 104, 98]], soil: [62, 46, 40], frame: [[112, 104, 108], [134, 74, 48], 0.062], cell: [5, 6], wet: 0.4, ground: [[74, 58, 52], [122, 98, 82]], tint: [1.1, 0.93, 0.72], haze: [13, 7, 15], torch: 0.6, high: 1.16, look: { lamp: 3, sign: 1 },
      ramp: '000000 1a121e 30222a 483234 60443c 7a5a48 96745c b6987a d6be9a f2e4c2 58291f 8a472b 383846 5a5a6a 82828a 782434' },
    water: { rock: [[46, 66, 74], [88, 114, 110], [54, 90, 80]], soil: [26, 52, 54], frame: [[70, 92, 92], [52, 84, 70], 0.03], cell: [5, 5], wet: 0.56, ground: [[40, 62, 66], [84, 110, 104]], tint: [0.7, 1.08, 0.98], haze: [3, 12, 17], torch: 0.62, high: 1.16, glow: 'moss', power: 0.5, look: { lamp: 2, sign: 1 },
      ramp: '000000 07131a 0f242c 183840 245055 356b6a 4c8a7e 74ab94 a6cfae def0cc 1c4a34 2f7a4e 58c48a 2a3a5a 4a6488 6a4a3a' },
    road: { rock: [[104, 88, 66], [164, 142, 104], [120, 106, 80]], soil: [80, 60, 38], frame: [[128, 88, 52], [92, 58, 34], 0.1], cell: [4, 5], wet: 0.3, ground: [[92, 72, 48], [148, 120, 84]], tint: [1.15, 0.95, 0.62], haze: [15, 9, 6], torch: 0.62, high: 1.16, look: { lamp: 3, sign: 1 },
      ramp: '000000 1a110a 2f2013 48321c 634727 806035 a07e48 c0a066 dcc48c f6e8c0 4a2212 7c3c1c b06028 3a3a34 646054 5a2030' },
    town: { rock: [[116, 98, 92], [168, 146, 128], [132, 116, 116]], soil: [70, 56, 56], frame: [[96, 66, 48], [74, 48, 38], 0.05], brick: 1, cell: [6, 6], wet: 0.36, ground: [[92, 82, 80], [140, 126, 116]], tint: [1.2, 0.95, 0.66], haze: [10, 7, 18], torch: 0.45, high: 1.7, glow: 'window', power: 0.62, look: { lamp: 2 },
      ramp: '000000 140f1c 2a2030 42323e 5c464a 785e58 967a68 b89a7c dabd90 fce8b0 6a3018 a85c24 e0a040 2c3454 4c5a80 7a2c3c' },
    shaft: { rock: [[70, 72, 88], [118, 118, 132], [84, 88, 104]], soil: [40, 40, 52], frame: [[80, 82, 92], [92, 66, 60], 0.0], cell: [3, 4], wet: 0.2, ground: [[62, 62, 74], [104, 104, 116]], tint: [1.0, 0.94, 0.9], haze: [3, 4, 9], torch: 1.3, high: 1.9, look: { pit: 0.34 },
      ramp: '000000 0b0c14 181a26 272a3a 393d50 4e5368 686d82 888c9e aeb0bc dcdce0 2a2030 4a3440 6a5048 20304a 38506e 5a2430' },
    black: { rock: [[44, 44, 54], [88, 86, 98], [60, 52, 62]], soil: [28, 24, 30], frame: [[60, 60, 70], [60, 60, 70], 0.0], cell: [8, 9], wet: 0.0, ground: [[42, 40, 48], [80, 76, 84]], tint: [1.2, 0.92, 0.74], haze: [6, 2, 5], torch: 1.4, high: 1.1, look: {},
      ramp: '000000 0c0a10 18151d 26222b 36303a 48414b 5e555c 7a6e70 9c8e88 c8b8a4 3a1414 642018 96381c 1e2430 343c4c 5a1c2c' },
    dish: { rock: [[108, 100, 98], [168, 158, 146], [128, 112, 104]], soil: [76, 68, 66], frame: [[90, 90, 90], [90, 90, 90], 0.0], cell: [4, 7], wet: 0.12, ground: [[96, 88, 84], [152, 142, 130]], tint: [1.02, 0.96, 0.86], haze: [5, 5, 10], torch: 1.15, high: 2.2, look: { pit: 0.3 },
      ramp: '000000 100f14 211f26 34313a 4b464e 666064 847c7a a59b92 c8bdae ece4d2 3c2a26 664436 8c6a50 2a3244 48546c 6a2030' },
  };
  const hex = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));

  // 迷宮だけ16色に減らす。人物と魔物の絵の色は変えない
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function reducer(ramp) {
    const pal = ramp.split(' ').map(hex), lut = new Uint8Array(4096);
    for (let i = 0; i < 4096; i++) {
      const r = (i >> 8) * 17, g = (i >> 4 & 15) * 17, b = (i & 15) * 17; let m = 1e9;
      pal.forEach((p, k) => { const e = (p[0] - r) ** 2 * 0.35 + (p[1] - g) ** 2 * 0.5 + (p[2] - b) ** 2 * 0.15; if (e < m) { m = e; lut[i] = k; } });
    }
    return (d, w, h) => {
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        const t = (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * 2.1, q = v => { v = v * 1.22 + t; return v < 0 ? 0 : v > 255 ? 15 : v >> 4; };
        const p = pal[lut[q(d[i]) << 8 | q(d[i + 1]) << 4 | q(d[i + 2])]];
        d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2];
      }
    };
  }

  function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function noise(seed, per) { // くり返せるノイズ
    const r = rng(seed), g = Float32Array.from({ length: per * per }, r);
    return (u, v) => {
      u *= per; v *= per;
      const x = Math.floor(u), y = Math.floor(v), f = u - x, h = v - y;
      const a = f * f * (3 - 2 * f), b = h * h * (3 - 2 * h), X = (x % per + per) % per, Y = (y % per + per) % per, X1 = (X + 1) % per, Y1 = (Y + 1) % per;
      return (g[Y * per + X] * (1 - a) + g[Y * per + X1] * a) * (1 - b) + (g[Y1 * per + X] * (1 - a) + g[Y1 * per + X1] * a) * b;
    };
  }
  function fbm(seed, base, oct) {
    const n = Array.from({ length: oct }, (_, i) => noise(seed + i * 77, base << i));
    return (u, v) => { let s = 0, a = 0.5; for (const f of n) { s += f(u, v) * a; a *= 0.5; } return s / (1 - Math.pow(0.5, oct)); };
  }
  // 岩の割れ目：近い点と次に近い点の差
  function cells(seed, nx, ny) {
    const r = rng(seed), P = Array.from({ length: nx * ny }, () => [r(), r(), r()]);
    return (u, v) => {
      const x = u * nx, y = v * ny, X = Math.floor(x), Y = Math.floor(y);
      let a = 9, b = 9, id = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const p = P[((Y + j + ny) % ny) * nx + (X + i + nx) % nx];
        const d = Math.hypot(X + i + p[0] - x, Y + j + p[1] - y);
        if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d;
      }
      return [b - a, id];
    };
  }
  function bake(height, color) { // 高さから陰影を付けて色にする
    const h = new Float32Array(TS * TS), t = new Uint8ClampedArray(TS * TS * 4);
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) h[y * TS + x] = height(x / TS, y / TS);
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const q = y * TS + x, dx = h[y * TS + (x + 1) % TS] - h[y * TS + (x + TS - 1) % TS], dy = h[((y + 1) % TS) * TS + x] - h[((y + TS - 1) % TS) * TS + x];
      const s = Math.max(0.25, Math.min(1.7, 1 - dx * 5 + dy * 7)), c = color(x / TS, y / TS, h[q]);
      t[q * 4] = c[0] * s; t[q * 4 + 1] = c[1] * s; t[q * 4 + 2] = c[2] * s; t[q * 4 + 3] = c[3] || 0; // 4つ目は濡れ具合
    }
    return t;
  }
  function textures(mk, H, seed) {
    const f1 = fbm(5 + seed, 4, 5), f2 = fbm(91 + seed, 8, 4), ck = cells(33 + seed, ...H.cell), ck2 = cells(71 + seed, 9, 9);
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const brick = (u, v) => { const y = v * 7, k = Math.floor(y), x = u * 4 + (k & 1) * 0.5, e = Math.min(x - Math.floor(x), Math.ceil(x) - x) * 1.75, f = Math.min(y - k, k + 1 - y); return [Math.min(e, f), ((Math.floor(x) & 3) * 37 + k * 53) % 17 / 17]; };
    const crack = H.brick ? brick : (u, v) => { const n = f1(u, v) * 0.16; return ck(u + n, v + n * 0.6); };
    const rockH = (u, v) => { const c = crack(u, v); return Math.min(0.32, c[0] * (H.brick ? 2.4 : 0.9)) + c[1] * (H.brick ? 0.08 : 0.2) + f2(u, v) * 0.22; };
    const rockC = (u, v) => {
      const n = f1(u, v), c = crack(u, v);
      let k = mix(H.rock[0], H.rock[1], n * 1.1 - 0.05);
      k = mix(k, H.rock[2], c[1] * 0.5);
      if (c[0] < 0.07) k = mix(k, [k[0] * 0.25, k[1] * 0.22, k[2] * 0.26], 1 - c[0] / 0.07);
      return mix(k, H.soil, Math.max(0, v - 0.72) * 2.2); // 下は湿った土
    };
    const rust = (u, v) => mix(H.frame[0], H.frame[1], Math.max(0, Math.min(1, f2(u, v) * 2.4 - 0.75)));
    const E = H.frame[2]; // 柱の幅
    const wallH = (u, v) => {
      const e = Math.min(u, 1 - u);
      if (e < E) return 0.75 + (e > E - 0.012 ? -0.1 : 0) + (Math.abs(e - 0.02) < 0.008 ? -0.05 : 0) + (Math.hypot(e - 0.04, (v * 7) % 1 / 7 - 0.07) < 0.011 ? 0.12 : 0);
      if (v > 0.93) return 0.42 + f2(u, v) * 0.3;
      return rockH(u, v);
    };
    const wallC = (u, v) => {
      const e = Math.min(u, 1 - u);
      if (e < E) return rust(u, v);
      const c = rockC(u, v);
      return E && e < E + 0.05 ? mix([20, 14, 20], c, (e - E) / 0.05 * 0.7 + 0.3) : c; // 柱の影
    };
    const wall = bake(wallH, wallC);
    const paint = (base, draw) => { // 札や灯りは小さな画面に描いて重ねる
      const c = mk(TS, TS), g = c.getContext('2d'), im = g.createImageData(TS, TS);
      for (let i = 0; i < base.length; i++) im.data[i] = i % 4 === 3 ? 255 : base[i];
      g.putImageData(im, 0, 0); draw(g);
      const d = new Uint8ClampedArray(g.getImageData(0, 0, TS, TS).data);
      for (let i = 3; i < d.length; i += 4) d[i] = 0;
      return d;
    };
    const bright = (d, x0, y0, x1, y1, on = () => 1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (on(x, y)) d[(y * TS + x) * 4 + 3] = 255; return d; };
    const cable = g => {
      if (!H.look.sign) return;
      for (const [y, w, c] of [[30, 5, '#1b151c'], [38, 3, '#3a2a33']]) {
        g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(TS / 2, y + 16, TS, y); g.stroke();
      }
    };
    const plain = paint(wall, cable);
    let lamp;
    if (H.glow === 'moss') { // 光る苔
      const at = (x, y) => f1(x / TS, y / TS) + f2(x / TS, y / TS) * 0.4 - Math.hypot((x - 128) / 150, (y - 150) / 120) * 0.62 > 0.34;
      lamp = paint(wall, g => { cable(g); for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (at(x, y)) { g.fillStyle = f2(y / TS, x / TS) > 0.5 ? '#a8f0b8' : '#58c48a'; g.fillRect(x, y, 1, 1); } });
      bright(lamp, 0, 0, TS, TS, at);
    } else if (H.glow === 'window') { // 街の窓
      lamp = paint(wall, g => { g.fillStyle = '#3a2620'; g.fillRect(74, 92, 108, 92); g.fillStyle = '#fce8b0'; g.fillRect(82, 100, 92, 76); g.fillStyle = '#e0a040'; g.fillRect(82, 148, 92, 28); g.fillStyle = '#3a2620'; g.fillRect(124, 100, 8, 76); g.fillRect(82, 134, 92, 7); g.fillStyle = '#6a3018'; g.fillRect(66, 184, 124, 10); });
      bright(lamp, 82, 100, 174, 176, (x, y) => !(x >= 124 && x < 132) && !(y >= 134 && y < 141));
    } else {
      lamp = paint(wall, g => {
        cable(g);
        g.fillStyle = '#2a2128'; g.fillRect(100, 48, 56, 12); g.fillRect(122, 34, 12, 20);
        g.fillStyle = '#fff3cf'; g.fillRect(104, 60, 48, 34);
        g.fillStyle = '#ffe0a0'; g.fillRect(104, 84, 48, 10);
        g.strokeStyle = '#3b2e35'; g.lineWidth = 4;
        for (const x of [104, 120, 136, 152]) { g.beginPath(); g.moveTo(x, 58); g.lineTo(x, 98); g.stroke(); }
        g.beginPath(); g.moveTo(100, 97); g.lineTo(156, 97); g.stroke();
      });
      bright(lamp, 104, 60, 152, 96); // 光っている所
    }
    const sign = name => paint(wall, g => {
      cable(g);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(63, 90, 134, 78);
      g.fillStyle = '#d8cdb8'; g.fillRect(60, 86, 134, 78);
      g.fillStyle = '#7d2233'; g.fillRect(60, 86, 134, 22);
      g.fillStyle = '#f0e6d2'; g.font = '700 17px "DotGothic16",sans-serif'; g.textAlign = 'center'; g.fillText('本 道', 127, 103);
      g.fillStyle = '#2b1c26'; g.font = '700 42px "DotGothic16",sans-serif'; g.fillText(name, 127, 150);
      g.fillStyle = 'rgba(80,45,30,.35)'; for (const [x, w, h] of [[70, 5, 40], [150, 8, 55], [178, 4, 30]]) g.fillRect(x, 108, w, h);
    });
    // チョークの印：リリスは花、カケは正の字、主人公は刀傷
    const mark = draw => paint(wall, g => { cable(g); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); draw(g); g.stroke(); });
    const flower = mark(g => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 128 + Math.cos(a) * 30, y = 124 + Math.sin(a) * 30; g.moveTo(x + 15, y); g.arc(x, y, 15, 0, 7); } g.moveTo(140, 124); g.arc(128, 124, 12, 0, 7); });
    const tally = mark(g => { for (const x of [66, 142]) for (const l of [[4, 90, 58, 90], [31, 90, 31, 150], [31, 118, 56, 118], [12, 112, 12, 150], [0, 150, 62, 150]]) { g.moveTo(x + l[0], l[1]); g.lineTo(x + l[2], l[3]); } });
    const cutm = mark(g => { for (const x of [92, 126, 160]) { g.moveTo(x + 14, 76); g.lineTo(x - 14, 168); } });
    // 小指を立てた手。下に、道をさす短い矢印
    const hand = g => { g.moveTo(96, 150); g.lineTo(92, 118); g.quadraticCurveTo(92, 104, 104, 106); g.lineTo(136, 106); g.quadraticCurveTo(146, 106, 146, 96); g.lineTo(150, 62); g.quadraticCurveTo(158, 50, 164, 64); g.lineTo(164, 122); g.quadraticCurveTo(162, 150, 140, 156); g.lineTo(104, 156); for (const x of [108, 122, 136]) { g.moveTo(x, 110); g.lineTo(x, 130); } g.moveTo(104, 184); g.lineTo(154, 184); g.lineTo(140, 174); g.moveTo(154, 184); g.lineTo(140, 194); };
    const yubi = paint(wall, g => { cable(g); g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[19, 'rgba(12,8,14,.55)'], [9, '#fffffe']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); hand(g); g.stroke(); } });
    for (let i = 0; i < yubi.length; i += 4) if (yubi[i] > 235 && yubi[i + 1] > 235 && yubi[i + 2] > 235) { yubi[i] = yubi[i + 1] = 236; yubi[i + 2] = 226; yubi[i + 3] = 255; } // 暗い所でも読めるように
    const stairs = paint(wall, g => { // 階段の口
      g.fillStyle = '#120e14'; g.fillRect(48, 40, 160, 216);
      for (let i = 0; i < 6; i++) { const v = 96 - i * 15, k = i * 11; g.fillStyle = `rgb(${v + 10},${v},${v})`; g.fillRect(48 + k, 232 - i * 25, 160 - k * 2, 8); g.fillStyle = `rgb(${v >> 1},${v >> 1},${v >> 1})`; g.fillRect(48 + k, 240 - i * 25, 160 - k * 2, 16); }
      g.strokeStyle = '#8a7a6a'; g.lineWidth = 8; g.strokeRect(46, 36, 164, 230);
    });
    const pit = new Uint8ClampedArray(TS * TS * 4); // 縦穴。遠くに、上の階の灯りがいくつか見える
    for (const [x, y, s] of [[40, 60, 2], [150, 40, 1], [205, 96, 2], [96, 120, 1]]) for (let j = 0; j < s * 2; j++) for (let i = 0; i < s; i++) { const q = ((y + j) * TS + x + i) * 4; pit[q] = 200; pit[q + 1] = 170; pit[q + 2] = 110; }
    for (let i = 3; i < pit.length; i += 4) pit[i] = 255;
    const fr = (u, v) => Math.min(u, 1 - u, v, 1 - v);
    const floor = bake(
      (u, v) => { const c = ck2(u, v); return f1(u, v) * 0.5 + f2(v, u) * 0.24 + (c[1] > 0.8 ? Math.min(0.13, c[0] * 0.5) : 0); },
      (u, v) => {
        const wet = Math.max(0, Math.min(1, (H.wet - f1(u, v)) * 9)), c = ck2(u, v);
        let k = mix(H.ground[0], H.ground[1], f1(u, v) * 1.2 - 0.1);
        if (c[1] > 0.8 && c[0] > 0.05) k = mix(k, H.rock[1], 0.6);
        k = mix(k, [k[0] * 0.4, k[1] * 0.4, k[2] * 0.5], wet * 0.7);
        return [k[0], k[1], k[2], wet * 255];
      });
    const cw = E && 0.055;
    const ceil = bake(
      (u, v) => fr(u, v) < cw ? 0.8 + (fr(u, v) > 0.045 ? -0.12 : 0) : rockH(v, u),
      (u, v) => { const e = fr(u, v); if (e < cw) return rust(u, v).map(x => x * 0.8); return rockC(v, u * 0.6).map(x => x * (0.62 + Math.min(1, (e - cw) * 9) * 0.3)); });
    return { plain, lamp, sign, flower, tally, cutm, pit, stairs, yubi, floor, ceil };
  }

  function lightmap(lv, power = 1) { // 灯りがどこまで届くか
    const W = lv.w * LM, H = lv.h * LM, m = new Float32Array(W * H), solid = lv.solid;
    const see = (x0, y0, x1, y1) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 8);
      for (let i = 1; i < n; i++) if (solid(Math.floor(x0 + (x1 - x0) * i / n), Math.floor(y0 + (y1 - y0) * i / n))) return false;
      return true;
    };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (!solid(Math.floor((i + 0.5) / LM), Math.floor((j + 0.5) / LM))) m[j * W + i] = 0.05;
    for (const l of lv.lamps) for (let j = Math.max(0, Math.floor((l.y - 4) * LM)); j < Math.min(H, (l.y + 4) * LM); j++) for (let i = Math.max(0, Math.floor((l.x - 4) * LM)); i < Math.min(W, (l.x + 4) * LM); i++) {
      const x = (i + 0.5) / LM, y = (j + 0.5) / LM, d = Math.hypot(x - l.x, y - l.y);
      if (d < 4 && m[j * W + i] && see(l.x, l.y, x, y)) m[j * W + i] += 0.95 * power / (1 + d * d * 1.7) * (1 - d / 4);
    }
    for (let k = 0; k < 2; k++) { // 壁の中へも少しにじませ、壁の面が隣の明るさを拾えるようにする
      const c = m.slice();
      for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i; if (!c[q]) m[q] = Math.max(c[q - 1], c[q + 1], c[q - W], c[q + W]); }
    }
    return m;
  }

  function create(mk) {
    const made = {}, signs = {}; // 岩肌は一度作ったら使い回す
    const skin = name => made[name] ??= { ...textures(mk, THEMES[name], Object.keys(THEMES).indexOf(name) * 131), post: reducer(THEMES[name].ramp) };
    let L, LW, solid, face, walls, T, H, WALLH;
    function load(lv, theme, label) { // これから描く階を決める
      T = skin(theme); H = THEMES[theme]; WALLH = H.high; L = lightmap(lv, H.power); LW = lv.w * LM; solid = lv.solid; face = lv.face; MW = lv.w;
      walls = [T.plain, T.lamp, signs[theme + label] ??= H.look.sign ? T.sign(label) : T.plain, T.flower, T.tally, T.cutm, T.pit, T.stairs, T.yubi];
    }
    let MW, buf = null, img, px, W = 0, HH = 0, zb, RE, RT, RK;
    const light = (x, y) => {
      let u = x * LM - 0.5, v = y * LM - 0.5; const i = u | 0, j = v | 0; u -= i; v -= j; const q = j * LW + i;
      return ((L[q] || 0) * (1 - u) + (L[q + 1] || 0) * u) * (1 - v) + ((L[q + LW] || 0) * (1 - u) + (L[q + LW + 1] || 0) * u) * v;
    };
    function size(w, h) {
      if (w === W && h === HH) return;
      W = w; HH = h; buf = mk(w, h); img = buf.getContext('2d').createImageData(w, h); px = new Uint32Array(img.data.buffer); zb = new Float32Array(w); RE = new Float32Array(h); RT = new Float32Array(h); RK = new Float32Array(h);
    }
    // cam: x,y,a  focal,horizon は画面の高さに対する割合
    function render(cam, w, h, focal, horizon, dim = 1) {
      size(w, h);
      const torch = H.torch * dim, [t0, t1, t2] = H.tint, [h0, h1, h2] = H.haze;
      const F = focal * h, hz = horizon * h, ca = Math.cos(cam.a), sa = Math.sin(cam.a), eye = EYE + (cam.bob || 0);
      // 距離ごとの暗さは、床と天井は行ごと、壁は列ごとに一度だけ計算する
      const tor = d => torch / (1 + d * d * 0.75), fog = d => Math.exp(-d * 0.13);
      for (let y = 0; y < h; y++) { const e = y + 0.5 < hz ? F * (WALLH - eye) / (hz - y - 0.5) : F * eye / Math.max(0.5, y + 0.5 - hz); RE[y] = e; RT[y] = tor(e); RK[y] = fog(e); }
      const lit = (r, g, b, l, t, k) => { // 灯り＝温かい色、暗がり＝赤紫
        const s = (l * 1.25 + t) * k, n = 0.05 * k;
        let R = r * (s * t0 + n * 1.2) + h0 * (1 - k) + 5, G = g * (s * t1 + n * 0.8) + h1 * (1 - k) + 3, B = b * (s * t2 + n * 1.5) + h2 * (1 - k) + 7;
        R = R > 255 ? 255 : R; G = G > 255 ? 255 : G; B = B > 255 ? 255 : B;
        return 0xff000000 | (B << 16) | (G << 8) | R;
      };
      for (let c = 0; c < w; c++) {
        const s = (c + 0.5 - w / 2) / F, rx = ca - sa * s, ry = sa + ca * s;
        let mx = Math.floor(cam.x), my = Math.floor(cam.y);
        const ix = Math.abs(1 / rx), iy = Math.abs(1 / ry), sx = rx < 0 ? -1 : 1, sy = ry < 0 ? -1 : 1;
        let tx = (rx < 0 ? cam.x - mx : mx + 1 - cam.x) * ix, ty = (ry < 0 ? cam.y - my : my + 1 - cam.y) * iy, side = 0, d = 0;
        for (let i = 0; i < 40; i++) {
          if (tx < ty) { d = tx; tx += ix; mx += sx; side = 0; } else { d = ty; ty += iy; my += sy; side = 1; }
          if (solid(mx, my)) break;
        }
        if (d < 0.02) d = 0.02;
        zb[c] = d;
        const hx = cam.x + rx * d, hy = cam.y + ry * d;
        let u = side ? hx - Math.floor(hx) : hy - Math.floor(hy);
        if (side ? sy > 0 : sx < 0) u = 1 - u;
        const fx = side ? mx : mx - sx, fy = side ? my - sy : my, k = side ? (sy > 0 ? 2 : 3) : (sx > 0 ? 0 : 1);
        const tex = walls[face[(fy * MW + fx) * 4 + k]], U = (u * TS) & 255;
        const wl = light(hx - rx * 0.05 / Math.max(1, d) - (side ? 0 : sx * 0.05), hy - (side ? sy * 0.05 : 0)) * (side ? 1 : 0.86);
        const y0f = hz - F * (WALLH - eye) / d, y1f = hz + F * eye / d, y0 = Math.max(0, Math.ceil(y0f)), y1 = Math.min(h, Math.ceil(y1f));
        const dv = TS / (y1f - y0f), wt = tor(d), wk = fog(d);
        for (let y = y0; y < y1; y++) {
          const V = ((y - y0f) * dv) | 0, q = ((V > 255 ? 255 : V) * TS + U) * 4, vv = V / TS;
          if (tex[q + 3] === 255) { const g = Math.exp(-d * 0.05); px[y * w + c] = 0xff000000 | (Math.min(255, tex[q + 2] * g) << 16) | (Math.min(255, tex[q + 1] * g) << 8) | Math.min(255, tex[q] * g); continue; }
          px[y * w + c] = lit(tex[q], tex[q + 1], tex[q + 2], wl * (1.2 - Math.abs(vv - 0.32) * 0.95), wt, wk);
        }
        for (let y = 0; y < y0; y++) {
          const e = RE[y], x = cam.x + rx * e, z = cam.y + ry * e;
          const q = ((((z * TS) & 255) * TS) + ((x * TS) & 255)) * 4;
          px[y * w + c] = lit(T.ceil[q], T.ceil[q + 1], T.ceil[q + 2], light(x, z) * 0.75, RT[y], RK[y]);
        }
        for (let y = y1; y < h; y++) {
          const e = RE[y], x = cam.x + rx * e, z = cam.y + ry * e;
          const q = ((((z * TS) & 255) * TS) + ((x * TS) & 255)) * 4, wet = T.floor[q + 3];
          let p = lit(T.floor[q], T.floor[q + 1], T.floor[q + 2], light(x, z), RT[y], RK[y]);
          if (wet > 8) { // 水たまりに壁と灯りを映す
            const m = Math.round(2 * y1f - y) + ((T.floor[q] >> 3) & 1);
            if (m >= 0 && m < y1) {
              const r = px[m * w + c], a = wet / 255 * 0.62, b = 1 - a * 0.7;
              p = 0xff000000 | (Math.min(255, ((p >> 16) & 255) * b + ((r >> 16) & 255) * a) << 16) | (Math.min(255, ((p >> 8) & 255) * b + ((r >> 8) & 255) * a) << 8) | Math.min(255, (p & 255) * b + (r & 255) * a);
            }
          }
          px[y * w + c] = p;
        }
      }
      T.post(img.data, w, h); // 色数を減らす
      buf.getContext('2d').putImageData(img, 0, 0);
      return buf;
    }
    return { load, render, depth: () => zb, WALLH: () => WALLH };
  }
  root.Dungeon = { create, EYE, THEMES, BAYER };
})(typeof window === 'undefined' ? globalThis : window);
