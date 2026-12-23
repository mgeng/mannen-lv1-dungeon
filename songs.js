// 曲データ。音色、楽譜（MML）、並び順。音を直すのは、このファイルだけでいい。
// 3曲とも「1・2・3・4と上がって、1へ落ちる」音形を使っている（bell、motif、ベースのriff）。
(function (root) {
  'use strict';
  // ── 書くのを楽にする小道具
  const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const N = s => { const m = /^([a-g])([+-]?)(\d)$/.exec(s); if (!m) throw new Error('音名 ' + s); return PC[m[1]] + (m[2] === '+' ? 1 : m[2] === '-' ? -1 : 0) + (+m[3] + 1) * 12; };
  const list = s => s.trim().split(/\s+/);
  // 和音をのばす。'g3 b3 e4*4' の*は拍の数（なければ4拍）
  const pads = (s, v = 110) => { const out = { pad1: [], pad2: [], pad3: [] }; let t = 0; for (const c of s.split(/[,\n]/).map(x => x.trim()).filter(Boolean)) { const [a, b] = c.split('*'), d = (+b || 4) * 48; list(a).forEach((n, i) => { const o = out['pad' + (i + 1)], z = o[o.length - 1]; if (z && z.n === N(n) && z.t + z.d === t) z.d += d; else o.push({ t, d, n: N(n), v }); }); t += d; } return out; };
  const MODE = { m: [0, 2, 3, 5, 7, 8, 10, 12], M: [0, 2, 4, 5, 7, 9, 10, 12], p: [0, 1, 3, 5, 7, 8, 10, 12], h: [0, 2, 3, 5, 6, 8, 10, 12] };
  // 低音の型。'e2m d2M*2' は根音と長短（*は拍）、patは16分ごとの度数（1〜8、.休み、-のばす、大文字Aは次の根音の半音下）
  const riff = (roots, pats, v = 110) => {
    const out = []; let t = 0; pats = [].concat(pats); const R = list(roots).map(x => { const m = /^([a-g][+-]?\d)([mMph])(?:\*(\d))?$/.exec(x); return { r: N(m[1]), q: MODE[m[2]], d: (+m[3] || 4) * 4 }; });
    R.forEach((c, i) => { for (let k = 0; k < c.d; k++, t += 12) { const P = pats[Math.floor(t / 192) % pats.length], ch = P[(t / 12) % P.length]; if (ch === '.') continue; if (ch === '-') { const z = out[out.length - 1]; if (z) z.d += 12; continue; } const n = ch === 'A' ? R[(i + 1) % R.length].r - 1 : c.r + c.q[+ch - 1]; out.push({ t, d: 11, n, v: v + (t % 48 === 0 ? 4 : t % 24 ? -6 : -1) }); } });
    return out;
  };
  // 分散和音。和音は低い順、patは16分ごとの番号
  const arp = (chords, pats, v = 110, step = 12) => { const out = []; let t = 0; pats = [].concat(pats); for (const c of chords.split(/[,\n]/).map(x => x.trim()).filter(Boolean)) { const [a, b] = c.split('*'), ns = list(a).map(N), end = t + (+b || 4) * 48; for (; t < end; t += step) { const P = pats[Math.floor(t / 192) % pats.length], ch = P[(t / step) % P.length]; if (ch !== '.') out.push({ t, d: step - 1, n: ns[+ch] ?? ns[+ch % ns.length] + 12, v: v + (t % 48 ? -5 : 3) }); } } return out; };
  // 五つでひと回り（1・2・3・4・下の1）。4拍子の上で頭がずれ続けるので、同じ形がなかなか重ならない
  const five = (chords, phase = 0, v = 108, skip = '') => { const out = []; let t = 0, i = phase; for (const c of chords.split(/[,\n]/).map(x => x.trim()).filter(Boolean)) { const [a, b] = c.split('*'), ns = list(a).map(N), end = t + (+b || 8) * 48; for (; t < end; t += 24, i++) { const k = i % 5; if (skip && skip[(t / 24) % skip.length] === '.') continue; out.push({ t, d: 23, n: ns[k], v: v + [3, -4, -2, 0, -3][k] + (Math.sin(t / 192 * 1.7) * 3 | 0) }); } } return out; };
  // リズム。1文字が16分。x ふつう、X 強く、o 弱く、' ごく弱く
  const beat = (bars, rows, fill, n = 16) => { // nは一小節の刻み。12なら三つ割り
    const out = []; for (let b = 0; b < bars; b++) { const R = fill && fill[b - bars] || rows; for (const d in R) { if (d === 'pn') continue; const P = [].concat(R[d]), s = P[b % P.length]; for (let k = 0; k < n; k++) { const c = s[k % s.length]; if (c !== '.') out.push({ t: b * 192 + k * 192 / n, d, v: { X: 116, x: 110, o: 101, "'": 92 }[c], pn: { hh: 0.35, oh: 0.35, cy: -0.3, tl: 0.4, th: -0.4, rim: -0.35, dp: k % 8 > 3 ? 0.6 : -0.6 }[d] || 0 }); } } } return out; };

  // ── 音色 [AR, DR, SR, RR, SL, TL, KS, MUL, DT]
  const op = a => { const [ar, dr, sr, rr, sl, tl, ks, mul, dt] = a; return { ar, dr, sr, rr, sl, tl, ks, mul, dt }; };
  const V = (alg, fb, ops, more) => ({ alg, fb, op: ops.map(op), ...more });
  const P = {
    // 旋律
    brass: V(4, 6, [[20, 9, 0, 7, 1, 20, 0, 1, 2], [23, 8, 1, 8, 1, 3, 0, 1, 0], [22, 10, 0, 7, 2, 25, 0, 2, 6], [23, 8, 1, 8, 1, 7, 0, 1, 6]], { bright: 0.25, lfo: { hz: 5.7, pm: 13, wait: 0.2 } }),
    reed: V(4, 5, [[20, 8, 0, 7, 1, 25, 0, 1, 1], [21, 7, 1, 8, 1, 3, 0, 1, 0], [22, 9, 0, 7, 2, 30, 0, 3, 5], [21, 7, 1, 8, 1, 13, 0, 2, 5]], { bright: 0.25, lfo: { hz: 5.4, pm: 12, wait: 0.24 } }),
    flute: V(4, 3, [[17, 9, 0, 6, 2, 34, 0, 1, 1], [17, 6, 1, 7, 1, 3, 0, 1, 0], [24, 12, 2, 6, 4, 33, 0, 2, 5], [18, 7, 1, 7, 2, 13, 0, 1, 5]], { bright: 0.2, lfo: { hz: 4.9, pm: 12, am: 1.4, wait: 0.32 } }),
    bell: V(4, 1, [[31, 11, 5, 5, 5, 30, 1, 7, 1], [31, 10, 6, 6, 3, 13, 1, 2, 0], [31, 10, 5, 5, 5, 31, 1, 3, 5], [31, 9, 6, 6, 2, 4, 1, 1, 0]], { bright: 0.2 }),
    // 分散和音
    pluck: V(4, 4, [[31, 13, 6, 6, 5, 25, 1, 3, 1], [31, 11, 7, 7, 3, 6, 1, 1, 0], [31, 11, 6, 6, 5, 24, 1, 1, 5], [31, 11, 7, 7, 4, 8, 1, 1, 5]], { bright: 0.3 }),
    // 和音
    strings: V(4, 6, [[15, 5, 0, 5, 1, 25, 0, 1, 3], [13, 5, 0, 6, 1, 4, 0, 1, 1], [15, 5, 0, 5, 1, 29, 0, 2, 7], [12, 5, 0, 6, 1, 6, 0, 1, 7]], { bright: 0.15, lfo: { hz: 4.4, pm: 5, wait: 0.5 } }),
    air: V(4, 5, [[11, 4, 0, 4, 1, 33, 0, 1, 2], [11, 4, 0, 5, 1, 4, 0, 1, 1], [12, 5, 0, 4, 2, 36, 0, 2, 6], [10, 4, 0, 5, 1, 6, 0, 1, 6]], { bright: 0.15, lfo: { hz: 0.23, pm: 4, am: 2.2, wait: 0 } }),
    // 低音
    slap: V(4, 6, [[31, 12, 4, 8, 4, 15, 1, 1, 0], [31, 9, 5, 9, 2, 3, 1, 1, 0], [31, 14, 6, 9, 5, 16, 1, 3, 0], [31, 11, 6, 9, 4, 8, 1, 2, 0]], { bright: 0.3 }),
    drive: V(3, 6, [[31, 11, 3, 8, 3, 18, 1, 1, 1], [31, 12, 4, 8, 4, 26, 1, 2, 0], [31, 11, 4, 8, 4, 22, 1, 3, 0], [31, 9, 5, 9, 2, 3, 1, 1, 0]], { bright: 0.3 }),
    deep: V(4, 3, [[24, 9, 2, 6, 3, 24, 0, 1, 0], [22, 7, 3, 6, 3, 4, 0, 1, 0], [26, 11, 3, 6, 4, 27, 0, 2, 1], [22, 8, 3, 6, 4, 11, 0, 2, 0]], { bright: 0.2 }),
    // 矩形波
    sq: { dec: 85, sus: 34, rel: 260 }, sqLong: { dec: 9, sus: 10, rel: 160, att: 0.004, lfo: { hz: 5.6, pm: 10, wait: 0.2 } }, sqSoft: { dec: 34, sus: 40, rel: 90, att: 0.003 }, tick: { dec: 230, sus: 58, rel: 400 },
  };

  // ══ タイトル
  const T_A = '| b4 >e4. d8e8f+8 | f+4. e8 d4 <a4 | >g4. e8 g4 f+8e8 | d2^8 <b4. | >c4 e4. d8c8e8 | e4. d8 <b4 g4 | a4 >c4 e4 f+4 | f+4. e8 d+4 <b4 |';
  const T_A2 = '| b4 >e4. d8e8f+8 | f+4. a8 f+4 d4 | g4. b8 g4 f+8e8 | d2^8 <b8>d8g8 | c4 e4. g8f+8e8 | f+4. g8 a4 d4 | b2 a4. g8 | f+4 g8f+8 d+2 |';
  const T_Apad = 'g3 b3 e4, f+3 a3 d4, g3 c4 e4, g3 b3 d4, a3 c4 e4, g3 b3 e4, a3 c4 e4, f+3 a3 d+4';
  const T_A2pad = 'g3 b3 e4, f+3 a3 d4, g3 c4 e4, g3 b3 d4, a3 c4 e4, a3 d4 f+4, g3 b3 d4, f+3 a3 d+4';
  const T_B = end => `| e4. a4. g4 | e2. c8d8 | c4. e4. a4 | f+2. d+8f+8 | g4. b4. a4 | g2. e8f+8 | g4. e4. g4 | ${end} |`;
  const T_C = '| e8g8b4. a8g4 | a4. f+8 d2 | d8f+8a4. g8f+4 | g4. e8 <b2 | >c8e8g4. f+8e4 | f+4 g8a8 >c4 <b8a8 | b2. g8a8 | b4 a4 f+4 d+4 | e8g8b4. a8g4 | a4. b8 >d2 | d8<b8a4. f+8a4 | g+4. e8 b2 | >c4. <b8 a4 e4 | d+8f+8a4 b4 a8f+8 | @bell e8f+8g8a8 <e2 | r1 |';
  const T_Csub = '| <g8>e8g4. f+8e4 | f+4. d8 <a2 | b8>d8f+4. e8d4 | e4. <b8 g2 | a8>c8e4. d8c4 | d4 e8f+8 a4 g8f+8 | g2 d4 e8f+8 | f+4 f+4 d+4 <b4 | g8>e8g4. f+8e4 | f+4. g8 a2 | a8f+8f+4. d8f+4 | e4. <b8 >g+2 | a4. g8 e4 c4 | <b8>d+8f+4 f+4 f+8d+8 | <e8f+8g8a8 <e2 | r1 |';
  const chC = 'e3 g3 b3, d3 f+3 a3, d3 f+3 a3, e3 g3 d4, e3 g3 c4, f+3 a3 c4, g3 b3 d4, f+3 a3 d+4, e3 g3 b3, d3 f+3 a3, d3 f+3 a3, e3 g+3 d4, e3 g3 c4, f+3 a3 d+4, g3 b3 e4, g3 c4 e4*2, f+3 a3 d4*2';
  const chCarp = 'e4 g4 b4 c5, d4 f+4 a4 c5, d4 f+4 a4 b4, d4 e4 g4 b4, c4 e4 g4 a4, c4 d4 f+4 a4, d4 f+4 g4 b4, d+4 f+4 a4 b4, e4 g4 b4 c5, d4 f+4 a4 c5, d4 f+4 a4 b4, d4 e4 g+4 b4, c4 e4 g4 a4, d+4 f+4 a4 b4, e4 g4 b4 e5, e4 g4 c5 e5*2, d4 f+4 a4 d5*2';
  const chCbass = 'c2M c2M b1m e2m a1m d2M g1M d+2h c2M c2M b1m g+1h a1m b1M e2m c2M*2 d2M*2';
  const T_drive = { bd: ['x.....x.x.....o.', 'x.....x.x...o.x.'], sd: '....X.......X...', hh: "x'o'x'o'x'o'x'o'", oh: '..............o.' };
  const title = {
    id: 'title', name: 'タイトル', bpm: 138, db: -3, echo: { ticks: 36, fb: 0.34, wet: 0.5, hz: 3400 }, patches: P, order: ['I', '*', 'A', 'A2', 'B', 'C', 'J', 'B2', 'C:+2', 'T'],
    tracks: [
      { id: 'lead', type: 'fm', p: 'reed', o: 4, v: 114, db: -5.5, pan: 0.05, echo: 0.3 },
      { id: 'sub', type: 'fm', p: 'reed', o: 5, v: 104, db: -5, pan: -0.4, det: 5, echo: 0.25 },
      { id: 'bass', type: 'fm', p: 'slap', v: 112, db: -3 },
      { id: 'pad1', type: 'fm', p: 'strings', db: -14, pan: -0.55, echo: 0.2 }, { id: 'pad2', type: 'fm', p: 'strings', db: -14, pan: 0.1, det: 3, echo: 0.2 }, { id: 'pad3', type: 'fm', p: 'strings', db: -14, pan: 0.55, det: -3, echo: 0.2 },
      { id: 'sq1', type: 'ssg', p: 'sq', db: -2, pan: 0.5, echo: 0.35 }, { id: 'sq2', type: 'ssg', p: 'sq', db: -7, pan: -0.55, echo: 0.2 }, { id: 'sq3', type: 'ssg', p: 'sqLong', o: 4, db: -11, pan: -0.15 },
      { id: 'dr', type: 'drum', db: 1.5, echo: 0.04 },
    ],
    sections: {
      I: { bars: 8, lead: '@bell o5 l8 | ef+ga <e2 | >ef+ga <g2 | >gab>d <<b2 | >ab>d<f+ <a2 | >ef+ga <e2 | >ef+ga >c2 | <egb>e d4<b4 | l4 b a f+ d+ |', ...pads('g3 b3 f+4, g3 b3 e4, g3 b3 d4, f+3 a3 d4, g3 b3 f+4, g3 c4 e4, g3 c4 e4, f+3 b3 e4*2, f+3 a3 d+4*2', 106),
        sq1: arp('e4 g4 b4 f+5, e4 g4 b4 e5, d4 g4 b4 d5, d4 f+4 a4 d5, e4 g4 b4 f+5, e4 g4 b4 e5, e4 g4 a4 c5, d+4 f+4 a4 b4', ['0.1.2.3.2.1.2.1.', '0.1.2.3.2.1.3.2.'], 104), sq2: { copy: 'sq1', wait: 36, down: 6 },
        bass: '@deep o2 | r1 | r1 | r1 | r1 | e1 | c1 | <a1 | b2. b8>d+8 |', dr: beat(8, { hh: "................" }, { '-4': { hh: "..'...'...'...'." }, '-3': { hh: "..'...'...'...'." }, '-2': { hh: "..o...o...o...o.", bd: 'o...............' }, '-1': { bd: 'x.......x.......', sd: '........o.o.xxXX', hh: 'o.o.o.o.o.o.....' } }) },
      A: { bars: 8, lead: T_A, sub: { copy: 'lead', wait: 36, down: 11 }, ...pads(T_Apad), sq1: arp('e4 g4 b4 e5, d4 f+4 a4 d5, e4 g4 c5 e5, d4 g4 b4 d5, c4 e4 a4 c5, e4 g4 b4 e5, c4 e4 a4 c5, d+4 f+4 a4 b4', ['..0.1.2...3.2.1.', '..0.1.3...2.1.2.'], 106), sq2: { copy: 'sq1', wait: 36, down: 7 },
        bass: riff('e2m d2M c2M b1m a1m g1M f+1h b1M', ['1..11.8.1..1.5A.', '1..11.8.1..15.7A']), dr: beat(8, { bd: ['x.....x.x.......', 'x.....x.x.....o.'], sd: '....x.......x...', hh: 'x.o.x.o.x.o.x.o.' }, { '-8': { bd: 'x.....x.x.......', sd: '....x.......x...', hh: 'x.o.x.o.x.o.x.o.', cy: 'x...............' } }) },
      A2: { bars: 8, lead: T_A2, sub: { copy: 'lead', wait: 36, down: 11 }, ...pads(T_A2pad), sq1: arp('e4 g4 b4 e5, d4 f+4 a4 d5, e4 g4 c5 e5, d4 g4 b4 d5, c4 e4 a4 c5, d4 f+4 a4 d5, d4 g4 b4 d5, d+4 f+4 a4 b4', ['0.120.131.232.1.', '0.121.231.323.2.'], 106), sq2: { copy: 'sq1', wait: 36, down: 7 },
        bass: riff('e2m d2M c2M b1m a1m d2M g1M b1M', ['1..11.8.1..1.5A.', '1..11.8.1..15.7A']), dr: beat(8, { bd: ['x.....x.x.......', 'x.....x.x.....o.'], sd: '....x.......x...', hh: "x'o.x'o.x'o.x'o." }, { '-1': { bd: 'x.....x.x.......', sd: '....x.....x.x.xX', hh: 'x.o.x.o.........', th: '........xx......' } }) },
      B: { bars: 8, lead: '@flute v113 o5 ' + T_B('e8f+8g8a8 >d4 <a8b8'), sub: { copy: 'lead', wait: 24, down: 12 }, ...pads('a3 c4 e4, g3 c4 e4, a3 c4 e4, a3 b3 d+4, g3 b3 e4, g3 b3 d4, g3 b3 e4, g3 c4 e4*2, a3 d4 f+4*2', 110), sq3: '@sqLong o4 v108 | c1 | c1 | c1 | <b1 | b1 | b1 | b1 | >c2 d2 |', sq1: arp('c5 e5 a5, c5 e5 g5, c5 e5 a5, d+5 f+5 a5, e5 g5 b5, d5 g5 b5, c+5 e5 g5, e5 g5 c6*2, f+5 a5 d6*2', '....2.......1...', 100),
        bass: '@slap o1 q7 | a4.a8 r4 >a8<a8 | g4.g8 r4 >g8<g8 | f+4.f+8 r4 >f+8<f+8 | b4.b8 r4 >b8<b8 | >e4.e8 r4 >e8<e8 | d4.d8 r4 >d8<d8 | c+4.c+8 r4 >c+8<c+8 | q5 l8 cccc dddd |', dr: beat(8, { bd: 'x.......o.x.....', sd: '........x.......', hh: 'o...o...o...o...', rim: ['......o.......o.', '......o.....o...'] }, { '-8': { bd: 'x.......o.x.....', sd: '........x.......', hh: 'o...o...o...o...', cy: 'x...............' }, '-1': { bd: 'x...x...x...x...', sd: 'o.o.o.o.xxxxXXXX' } }) },
      C: { bars: 16, lead: '@brass v116 o5 ' + T_C, sub: '@brass v106 o5 ' + T_Csub, ...pads(chC, 113), sq1: arp(chCarp, ['0123012301230123', '0123213201231323'], 106), sq2: { copy: 'sq1', wait: 36, down: 8 }, bass: riff(chCbass, ['1.181.811.181.8A', '1.181.811.185.7A']),
        dr: beat(16, T_drive, { '-16': { ...T_drive, cy: 'x...............' }, '-9': { bd: 'x.....x.x.......', sd: '....X.......X.xx', hh: "x'o'x'o'x'o'....", tl: '..........x.....' }, '-8': { ...T_drive, cy: 'x...............' }, '-2': { bd: 'x...............', cy: 'x...............', sd: '....X...........' }, '-1': { bd: 'x.....x.x.......', sd: '....x...x.x.xxXX', th: '..........x.....', hh: 'o.o.o.o.........' } }) },
      J: { bars: 8, lead: '@bell o5 l8 v112 | ef+ga <e2 | >ef+ga <g2 | >gab>d <<b2 | >ab>d<f+ <a2 | >ef+ga <e2 | >ef+ga >c2 | <egb>e d4<b4 | l4 b a f+ d+ |', sub: { copy: 'lead', wait: 36, down: 12 }, ...pads('g3 b3 e4, g3 b3 e4, g3 b3 d4, f+3 a3 d4, g3 b3 e4, g3 c4 e4, g3 c4 e4, f+3 a3 d+4', 106),
        sq1: arp('e4 g4 b4 e5, e4 g4 b4 e5, d4 g4 b4 d5, d4 f+4 a4 d5, e4 g4 b4 e5, e4 g4 b4 e5, e4 g4 a4 c5, d+4 f+4 a4 b4', ['0.120.131.232.1.', '0.121.231.323.2.'], 105), sq2: { copy: 'sq1', wait: 36, down: 7 }, bass: riff('e2m c2M g1M d2M e2m c2M a1m b1M', ['1.....1.8.....1.', '1.....1.5.7.8.A.'], 108), dr: beat(8, { bd: ['x.....x.........', 'x.....x...x.....'], rim: '....x.......x...', hh: "o'o.o'o.o'o.o'o." }, { '-8': { bd: 'x.....x.........', rim: '....x.......x...', hh: "o'o.o'o.o'o.o'o.", cy: 'o...............' } }) },
      T: { bars: 4, lead: '@bell o5 l8 v113 | f+g+ab <f+2 | >f+g+ab <a2 | >ef+ga <g2 | r2 l8 bab>d+ |', ...pads('a3 c+4 f+4, a3 d4 f+4, g3 c4 e4, a3 b3 f+4*2, a3 b3 d+4*2', 111), sq1: arp('f+4 a4 c+5 f+5, f+4 a4 d5 f+5, e4 g4 c5 e5, d+4 f+4 a4 b4', ['0.120.131.232.1.'], 104), sq2: { copy: 'sq1', wait: 36, down: 7 }, bass: riff('f+2m d2M c2M b1M', ['1.....1.8.....1.', '1.....1.5.7.8.A.'], 109), dr: beat(4, { bd: 'x.....x.........', rim: '....x.......x...', hh: "o'o.o'o.o'o.o'o." }, { '-4': { cy: 'x...............', bd: 'x.....x.........', rim: '....x.......x...', hh: "o'o.o'o.o'o.o'o." }, '-1': { bd: 'x.......x.......', sd: '....o...x.x.xxXX', tl: '......x...x.....' } }) },
    },
  };
  title.sections.B2 = { ...title.sections.B, lead: '@flute v113 o5 ' + T_B('e8f+8g8a8 b4 g+8b8'), ...pads('a3 c4 e4, g3 c4 e4, a3 c4 e4, a3 b3 d+4, g3 b3 e4, g3 b3 d4, g3 b3 e4, g3 c4 e4*2, g+3 b3 e4*2', 110), sq3: '@sqLong o4 v108 | c1 | c1 | c1 | <b1 | b1 | b1 | b1 | >c2 <b2 |', sq1: arp('c5 e5 a5, c5 e5 g5, c5 e5 a5, d+5 f+5 a5, e5 g5 b5, d5 g5 b5, c+5 e5 g5, e5 g5 c6*2, e5 g+5 b5*2', '....2.......1...', 100), bass: title.sections.B.bass.replace('dddd', 'eeee') };

  // ══ 迷宮を歩く
  const D_Apad = 'g3 b3 f+4*8, g3 b3 e4*8, g3 c4 e4*8, a3 d4 f+4*8, g3 b3 f+4*8, g3 b3 e4*8, g3 b3 e4*8, a3 e4 f+4*4, a3 d+4 f+4*4';
  const D_Aset = 'e4 f+4 g4 a4 e3, e4 f+4 g4 b4 g3, c4 e4 g4 b4 a3, d4 f+4 a4 b4 b3, e4 f+4 g4 a4 e3, c+4 e4 g4 a4 a3, e4 f+4 g4 b4 g3, e4 f+4 a4 b4 b3*4, d+4 f+4 a4 b4 b3*4';
  const D_Abass = '| e1 | r2. <b8>e8 | c1 | r2. g8c8 | <a1 | r2. e8a8 | b1 | r2. f+8b8 | >e1 | r2. <b8>e8 | c+1 | r2. <a8>c+8 | c1 | r2. g8c8 | <b1 | r4 b4 f+4 b4 |';
  const hush = { bd: ['o.o.............', "o.......'......."], rim: ["............'...", '................'], hh: ["....'.......'...", "....'.......'.'."] };
  const dungeon = {
    id: 'dungeon', name: '迷宮を歩く', bpm: 84, db: 0.5, echo: { ticks: 36, fb: 0.5, wet: 0.8, hz: 2300 }, patches: P, order: ['*', 'A', 'B', 'C', 'A2', 'D', 'C2'],
    tracks: [
      { id: 'lead', type: 'fm', p: 'flute', o: 4, v: 112, db: -7, pan: -0.1, echo: 0.42 },
      { id: 'five', type: 'fm', p: 'pluck', db: -6, pan: 0.3, echo: 0.5 },
      { id: 'bass', type: 'fm', p: 'deep', o: 2, v: 112, db: -7 },
      { id: 'pad1', type: 'fm', p: 'air', db: -17.5, pan: -0.6, echo: 0.25 }, { id: 'pad2', type: 'fm', p: 'air', db: -17.5, pan: 0, det: 3, echo: 0.25 }, { id: 'pad3', type: 'fm', p: 'air', db: -17.5, pan: 0.6, det: -3, echo: 0.25 },
      { id: 'sq1', type: 'ssg', p: 'sqSoft', o: 5, db: -19, pan: -0.5, echo: 0.6 }, { id: 'sq2', type: 'ssg', p: 'sqLong', o: 4, db: -13, pan: 0.4, echo: 0.4 },
      { id: 'dr', type: 'drum', db: -2, echo: 0.25 },
    ],
    sections: {
      A: { bars: 16, five: five(D_Aset, 0), bass: D_Abass, ...pads(D_Apad), dr: beat(16, hush), lead: '| r1 | r4 b4 >e4 d4 | b2. a4 | g4. f+8 e2 | r4 c4 e4 d4 | g2. e4 | f+2 d4 e4 | <b2. r4 | r1 | r4 b4 >e4 d4 | >c+2. <b4 | a4. g8 e2 | g4. f+8 e4 d4 | e2. <b4 | >e2 f+2 | d+2. r4 |' },
      B: { bars: 16, five: five('a3 c4 e4 g4 f3, g3 b3 d4 g4 e3, g3 b-3 d4 f4 e-3, a3 c4 d4 g4 d3*6, a3 c4 d4 f+4 d3*2, b-3 d4 f4 a4 g3, b-3 d4 e4 g4 g3, a3 c4 e4 a4 f+3, a3 b3 d+4 f+4 f+3', 3, 106), ...pads('a3 c4 e4*8, g3 b3 d4*8, g3 b-3 d4*8, g3 a3 c4*6, f+3 a3 c4*2, f3 b-3 d4*8, e3 b-3 d4*8, e3 a3 c4*8, d+3 a3 b3*8'),
        bass: '| f1 | r2. c8f8 | e1 | r2. <b8>e8 | e-1 | r2. <b-8>e-8 | d1 | r2 d4 <a4 | g1 | r2. >d8<g8 | >c1 | r2. <g8>c8 | <f+1 | r2. >c8<f+8 | b1 | r2 b4 >d+4 |', dr: beat(16, { bd: hush.bd, dp: ['................', "..........'.....", '................', "...'............"] }),
        lead: '@bell v106 | a4 >c4 e2 | r4 g4 e4 c4 | d2. <b4 | g2 r2 | g4 b-4 >d2 | r4 f4 d4 <b-4 | >c2. <a4 | g2 f+2 | b-4 >d4 a2 | r4 g4 f4 d4 | e2. d4 | <b-2 g2 | a4 >c4 e2 | r4 f+4 e4 c4 | d+2. <b4 | a2 f+2 |' },
      C: { bars: 8, ...pads('g3 b3 e4*16, a3 c4 e4*8, g3 b3 f+4*8', 108), bass: '| e1 | r1 | e1 | r1 | e1 | r1 | e1 | r2. <b8>e8 |', lead: '@bell o5 v104 | e2 f+2 | g2 a2 | <e1 | r1 | >b2 a2 | g2 f+2 | <b1 | r1 |', dr: beat(8, { dp: ["......'.........", '................', "..'.........'...", "........'......."] }), sq2: 'v104 | r1 | r1 | r2 b2 | e1 | r1 | r1 | r2 f+2 | <b1 |' },
      A2: { bars: 16, five: five(D_Aset, 2, 108), bass: D_Abass, ...pads(D_Apad), dr: beat(16, { ...hush, hh: ["....'..'....'...", "....'.......'.''"] }), lead: '@bell v104 | r1 | r1 | r1 | r2 e4 f+4 | g2. a4 | e1 | r1 | r1 | r1 | r2. e4 | a2. g4 | e1 | r1 | r2 g4 f+4 | e2 b2 | a4 f+4 d+2 |',
        sq2: 'v110 | r4 b4 >e4 d4 | b2^4 a8g8 | f+2 g2 | e1 | r4 <a4 >c4 e4 | g2 a2 | f+2 d2 | <b1 | r4 b4 >e4 d4 | b2^4 >d4 | c+2 <b2 | a2 g2 | f+4. g8 e2 | r4 <b4 >e2 | f+2 e2 | d+1 |' },
      D: { bars: 16, five: five('c4 e4 g4 b4 a3, c4 e4 f+4 a4 a3, b3 d4 f+4 a4 g3, b3 d4 e4 g4 g3, a3 c4 e4 a4 f+3, a3 b3 d+4 f+4 f+3, e4 f+4 g4 a4 e3*16', 0, 108), ...pads('g3 c4 e4*8, f+3 c4 e4*8, f+3 b3 d4*8, e3 b3 d4*8, e3 a3 c4*8, d+3 a3 b3*8, g3 b3 f+4*16', 112),
        bass: '| <a1 | r2. >e8<a8 | >d1 | r2. <a8>d8 | <g1 | r2. >d8<g8 | >c1 | r2. <g8>c8 | <f+1 | r2. >c8<f+8 | b1 | r4 b4 >d+4 <b4 | >e1 | r2. <b8>e8 | e1 | r1 |', dr: beat(16, { bd: hush.bd, rim: ["............'...", "......'........."], hh: ["..'...'...'...'.", "..'...'...'..''."] }),
        lead: 'o5 v113 | e4. d8 c4 <b4 | >c2 e2 | f+4. e8 d4 <a4 | >c2. r4 | <b4 >d4 f+4. g8 | a2 d2 | g4. f+8 e4 <b4 | >d2. r4 | c4 e4 a4. g8 | f+2 e2 | d+4. e8 f+4 a4 | g4 f+4 d+2 | e8f+8g8a8 <e2 | r1 | r1 | r1 |', sq2: 'o4 v104 | r1 | r1 | r1 | r1 | d2 a2 | f+2 b2 | b2 g2 | b1 | r1 | r1 | b1 | a1 | b1 | f+1 | r1 | r1 |' },
      C2: { bars: 8, ...pads('g3 b3 e4*16, a3 c4 e4*8, a3 d+4 f+4*8', 108), bass: '| c1 | r1 | c1 | r1 | <a1 | r1 | b1 | r4 b4 f+4 b4 |', lead: '@bell o5 v104 | e2 f+2 | g2 a2 | <g1 | r1 | >e2 g2 | b2 a2 | f+1 | r1 |', sq2: 'v102 | r1 | r2 e2 | g2 b2 | f+1 | r1 | r2 c2 | <b1 | r1 |', dr: beat(8, { dp: ['................', "..'.............", "......'...'.....", '................'] }, { '-1': { bd: "o.o.....'......." } }) },
    },
  };

  // ══ 迎えに行く
  const R_pat = ['1121314111811715', '1121314118117151'], R_run = '1181118111811181';
  const R_drum = { bd: 'x..x..x...x..x..', sd: '....X.......X...', hh: 'x.o.x.o.x.o.x.o.', oh: '..............o.' };
  const R_fill = { bd: 'x..x..x.........', sd: '....X...x.xxxXXX', th: '........x.x.....', hh: 'x.o.x.o.........' };
  const R_call = '| f+2. r4 | r2. r8 f+8 | b2. r4 | r1 | f+2. r4 | r2. r8 g8 | e2 c+2 | <a+1 |';
  const rescue = {
    id: 'rescue', name: '迎えに行く', bpm: 148, db: -2.5, echo: { ticks: 36, fb: 0.32, wet: 0.45, hz: 3000 }, patches: P, order: ['I', '*', 'A', 'M', 'B', 'C', 'K', 'M2', 'B', 'C', 'Z'],
    tracks: [
      { id: 'lead', type: 'fm', p: 'brass', o: 5, v: 113, db: -6, pan: 0.05, echo: 0.28 },
      { id: 'sub', type: 'fm', p: 'brass', o: 4, v: 104, db: -6, pan: -0.45, det: 5, echo: 0.2 },
      { id: 'bass', type: 'fm', p: 'drive', v: 112, db: -2.5 },
      { id: 'pad1', type: 'fm', p: 'strings', db: -15.5, pan: -0.55, echo: 0.15 }, { id: 'pad2', type: 'fm', p: 'strings', db: -15.5, pan: 0.1, det: 3, echo: 0.15 }, { id: 'pad3', type: 'fm', p: 'strings', db: -15.5, pan: 0.55, det: -3, echo: 0.15 },
      { id: 'sq1', type: 'ssg', p: 'sq', db: -3, pan: 0.5, echo: 0.3 }, { id: 'sq2', type: 'ssg', p: 'sq', db: -7, pan: -0.5, echo: 0.2 }, { id: 'sq3', type: 'ssg', p: 'tick', o: 6, db: -12, pan: 0.2, echo: 0.2 },
      { id: 'dr', type: 'drum', db: 0, echo: 0.05 },
    ],
    sections: {
      I: { bars: 4, bass: riff('b1m b1m b1m b1m', ['1...............', '1...........1.1.', '1.2.3.4.1.......', '1121314111213141'], 110), ...pads('b3 d4 f+4*8, g3 c4 e4*4, a+3 c+4 e4*4', 106), sq3: '[c16r16r8r4]8', dr: beat(4, { bd: 'x...............' }, { '-4': { bd: 'x...............', cy: 'x...............' }, '-1': { bd: 'x...x...x...x...', sd: '........o.o.xxXX', tl: '....x.x.........' } }) },
      A: { bars: 8, bass: riff('b1m b1m b1p b1m b1m a1M g1M f+1M', R_pat), ...pads('f+3 b3 d4*8, g3 c4 e4, f+3 b3 d4*8, e3 a3 c+4, g3 b3 d4, f+3 a+3 e4', 108), sq1: arp('f+4 b4 d5 f+5*8, e4 g4 c5 e5, f+4 b4 d5 f+5*8, e4 a4 c+5 e5, d4 g4 b4 d5, e4 f+4 a+4 c+5', ['..3...2.....1...', '..3...2...1.0.1.'], 106), sq2: { copy: 'sq1', wait: 36, down: 6 },
        lead: '| r1 | r2. r8 !f+8 | r1 | r2. r8 !b8 | r1 | r2 r8 !a8 r8 !e8 | r1 | l8 f+r f+r a+r >c+r |', sub: 'o5 v108 | r1 | r2. r8 !d8 | r1 | r2. r8 !f+8 | r1 | r2 r8 !c+8 r8 <!a8 | r1 | l8 a+r a+r >c+r er |', dr: beat(8, { bd: R_drum.bd, hh: R_drum.hh, rim: '....x.......x...' }, { '-8': { ...R_drum, cy: 'x...............' }, '-1': R_fill }) },
      M: { bars: 8, bass: riff('b1m b1m b1p b1m b1m a1M g1M f+1M', R_pat), ...pads('f+3 b3 d4*8, g3 c4 e4, f+3 b3 d4*8, e3 a3 c+4, g3 b3 d4, f+3 a+3 e4', 111), sq1: arp('f+4 b4 d5 f+5*8, e4 g4 c5 e5, f+4 b4 d5 f+5*8, e4 a4 c+5 e5, d4 g4 b4 d5, e4 f+4 a+4 c+5', '3.2.1.2.3.2.1.2.', 101), sq2: { copy: 'sq1', wait: 36, down: 6 },
        lead: '@reed | f+4. e8 d8c+8 <b4 | >d2 r8 <b8>c+8d8 | e4. d8 c8<b8 g4 | f+2 r8 b8>c+8d8 | f+4. g8 f+8e8 d4 | e4. c+8 <a2 | b8>d8 g4. f+8e4 | c+4 e4 f+4 a+4 |', sub: { copy: 'lead', wait: 36, down: 9 }, dr: beat(8, R_drum, { '-8': { ...R_drum, cy: 'x...............' }, '-1': { ...R_fill, tl: '..........x.....' } }) },
      B: { bars: 8, bass: riff('e2m f+2M g2M a1M b1m c+2h g1M f+1M', R_run + ''), ...pads('g3 b3 e4, a+3 c+4 e4, b3 d4 g4, a3 c+4 e4, b3 d4 f+4, b3 e4 g4, b3 d4 g4, a+3 c+4 f+4', 112), sq1: arp('e4 g4 b4 e5, e4 f+4 a+4 c+5, d4 g4 b4 d5, e4 a4 c+5 e5, d4 f+4 b4 d5, e4 g4 b4 c+5, d4 g4 b4 d5, e4 f+4 a+4 c+5', '0123012301230123', 103), sq2: { copy: 'sq1', wait: 36, down: 7 },
        lead: 'o4 | r8 b8 >e8 g4. f+8e8 | r8 <a+8 >c+8 f+4. e8c+8 | r8 d8 g8 b4. a8g8 | r8 c+8 e8 a4. g8e8 | r8 f+8 b8 >d4. c+8<b8 | r8 g8 b8 >e4. d8c+8 | d4 <b4 g4 b4 | a+2 >c+2 |', sub: 'v108 | [e8 r4.]2 | [c+8 r4.]2 | [d8 r4.]2 | [e8 r4.]2 | [f+8 r4.]2 | [g8 r4.]2 | g4 g4 d4 g4 | f+2 a+2 |', dr: beat(8, { bd: 'x...x...x...x...', sd: '....x.......x...', hh: '..x...x...x...x.' }, { '-8': { bd: 'x...x...x...x...', sd: '....x.......x...', hh: '..x...x...x...x.', cy: 'x...............' }, '-1': { bd: 'x...x...x...x...', sd: 'x...x...x.x.xXXX', th: '..........x.....' } }) },
      C: { bars: 16, bass: riff('g1M a1M f+1m b1m e2m f+2M b1m d+2h g1M a1M f+1m d+2h e2m f+2M b1m b1m', ['1.18.1181.18.15A', '1.18.1181.18517A']),
        ...pads('d3 g3 b3, e3 a3 c+4, e3 a3 c+4, f+3 b3 d4, g3 b3 d4, f+3 a+3 e4, f+3 b3 d4, f+3 a3 b3, g3 b3 d4, e3 a3 c+4, e3 a3 c+4, f+3 a3 b3, g3 b3 d4, f+3 a+3 e4, f+3 b3 d4*8', 114),
        sq1: arp('d4 g4 b4 d5, e4 a4 c+5 e5, e4 f+4 a4 c+5, d4 f+4 b4 d5, d4 e4 g4 b4, e4 f+4 a+4 c+5, d4 f+4 b4 d5, d+4 f+4 a4 b4, d4 g4 b4 d5, e4 a4 c+5 e5, e4 f+4 a4 c+5, d+4 f+4 a4 b4, d4 e4 g4 b4, e4 f+4 a+4 c+5, d4 f+4 b4 d5*8', ['0123213201232123', '0123213213231232'], 105), sq2: { copy: 'sq1', wait: 36, down: 8 },
        lead: 'o4 v115 | b8>d8f+4. e8d4 | e4. c+8 <a4 >e4 | <a8>c+8e4. d8c+4 | d4. <b8 f+2 | g8b8>d4. c+8<b4 | a+4 >c+4 e4 f+4 | f+2. d8e8 | f+4 a4 d+2 | <b8>d8f+4. e8d4 | e4. f+8 a2 | a8f+8e4. c+8e4 | d+4. <b8 >f+2 | g4. f+8 e4 <b4 | a+8>c+8e4 f+4 e8c+8 | <b8>c+8d8e8 <<b2 | r1 |',
        sub: 'o4 v106 | g8b8>d4. c+8<b4 | >c+4. <a8 e4 >c+4 | <f+8a8>c+4. <b8a4 | b4. f+8 d2 | e8g8b4. a8g4 | f+4 a+4 >c+4 c+4 | d2. <b8>c+8 | d+4 f+4 <b2 | g8b8>d4. c+8<b4 | >c+4. d8 e2 | e8c+8c+4. <a8>c+4 | <b4. f+8 >d+2 | e4. d8 <b4 g4 | f+8a+8>c+4 c+4 c+8<a+8 | r1 | r1 |',
        dr: beat(16, { bd: ['x.....x.x.x.....', 'x.....x.x.x...x.'], sd: '....X.......X...', hh: "x'o'x'o'x'o'x'o'" }, { '-16': { ...R_drum, cy: 'x...............' }, '-9': R_fill, '-8': { ...R_drum, cy: 'x...............' }, '-2': { ...R_drum, cy: 'x...............' }, '-1': R_fill }) },
      K: { bars: 8, bass: riff('b1m b1m b1m b1m b1p b1p f+1M f+1M', ['1.......1.......', '1.....1.1.......'], 106), ...pads('f+3 b3 c+4*16, g3 b3 e4*8, f+3 b3 e4*4, f+3 a+3 e4*4', 107), lead: '@bell v112 ' + R_call, sub: '@flute v102 | r1 | r2 b4 f+4 | r1 | r2 >d4 <b4 | r1 | r2 g4 b4 | r1 | c+2 r2 |', sq3: 'v110 [c16r16r8r4]15 c8c8c8c8', dr: beat(8, { bd: ['x.x.....x.x.....', 'x.x.....x.......'] }, { '-8': { bd: 'x.x.....x.x.....', cy: 'x...............' }, '-1': { bd: 'x...x...x...x...', tl: '..x...x.........', sd: '........x.x.xXXX' } }) },
      Z: { bars: 4, bass: riff('b1m b1m g1M f+1M', R_pat), ...pads('f+3 b3 d4*8, g3 b3 d4, f+3 a+3 e4', 109), sq1: arp('f+4 b4 d5 f+5*8, d4 g4 b4 d5, e4 f+4 a+4 c+5', '3.2.1.2.3.2.1.2.', 103), sq2: { copy: 'sq1', wait: 36, down: 6 }, lead: 'o4 | b8>c+8d8e8 <<b2 | r1 | >b8>d8g8b8 g2 | f+2 a+2 |', dr: beat(4, R_drum, { '-1': R_fill }) },
    },
  };
  rescue.sections.M2 = { ...rescue.sections.M, lead: '@reed | f+4. e8 d8c+8 <b4 | >d2 r8 <b8>c+8d8 | e4. g8 e8d8 c4 | <b2 r8 b8>c+8d8 | f+4. g8 f+8e8 d4 | e4. a8 e2 | d8g8 b4. a8g4 | f+4 e4 c+4 a+4 |', sq1: arp('f+4 b4 d5 f+5*8, e4 g4 c5 e5, f+4 b4 d5 f+5*8, e4 a4 c+5 e5, d4 g4 b4 d5, e4 f+4 a+4 c+5', ['3123212131232121'], 103) };

  const out = { title, dungeon, rescue };
  root.MusicKit = { mml: root.FMCore ? root.FMCore().mml : require('./fm.js')().mml, N, riff, arp, pads, beat, V, P }; // songs2.js が使う小道具と音色
  if (typeof module !== 'undefined') module.exports = out; else root.MusicSongs = out;
})(globalThis);
