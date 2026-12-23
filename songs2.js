// 迷宮の3案と戦闘の曲。旋律は手書き（MML）、伴奏は和音の名前から組み立てる。
(function (root) {
  'use strict';
  if (typeof module !== 'undefined') require('./songs.js');
  const { beat, V, P: P0 } = root.MusicKit;
  // ── 和音の名前を読む。'D G/B Em7*2' の*は拍（なければ4拍）
  const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, Q = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], add9: [0, 4, 7, 14], sus: [0, 5, 7], '7sus': [0, 5, 7, 10], m7b5: [0, 3, 6, 10], dim: [0, 3, 6, 9], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9] };
  const pc = s => (PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
  const chords = s => { let t = 0; return s.replace(/\|/g, ' ').trim().split(/\s+/).map(x => { const m = /^([A-G][#b]?)([^/*]*)(?:\/([A-G][#b]?))?(?:\*(\d))?$/.exec(x); if (!m || !Q[m[2]]) throw new Error('和音 ' + x); const r = pc(m[1]), c = { name: x, t, d: (+m[4] || 4) * 48, r, q: Q[m[2]], pcs: Q[m[2]].map(i => (r + i) % 12), bass: m[3] ? pc(m[3]) : r }; t += c.d; return c; }); };
  // のばす和音。前の和音からいちばん近い動きを選ぶ
  const pad = (cs, v = 110, lo = 54, hi = 68) => {
    const out = { pad1: [], pad2: [], pad3: [] }; let prev = null;
    for (const c of cs) {
      const want = c.pcs.length > 3 ? c.pcs.slice(1) : c.pcs; let best = null, bs = 1e9;
      for (let a = lo; a <= hi; a++) for (let b = a + 2; b <= hi; b++) for (let d = b + 2; d <= hi; d++) { const s = new Set([a % 12, b % 12, d % 12]); if (s.size < 3 || !want.every(x => s.has(x))) continue; const w = (prev ? Math.abs(a - prev[0]) + Math.abs(b - prev[1]) + Math.abs(d - prev[2]) : Math.abs(b - 60)) + (d - a < 6 ? 2 : 0) + Math.abs((a + b + d) / 3 - 61) * 0.3; if (w < bs) { bs = w; best = [a, b, d]; } }
      best.forEach((n, i) => { const o = out['pad' + (i + 1)], z = o[o.length - 1]; if (z && z.n === n && z.t + z.d === c.t) z.d += c.d; else o.push({ t: c.t, d: c.d, n, v }); }); prev = best;
    } return out;
  };
  const up = (c, lo) => { const a = []; for (let n = lo; a.length < 6; n++) if (c.pcs.includes(n % 12)) a.push(n); return a; };
  const arp = (cs, pats, { v = 105, step = 12, lo = 62 } = {}) => { const out = []; pats = [].concat(pats); for (const c of cs) { const ns = up(c, lo); for (let t = c.t; t < c.t + c.d; t += step) { const p = pats[Math.floor(t / 192) % pats.length], ch = p[(t / step) % p.length]; if (ch !== '.') out.push({ t, d: step - 1, n: ns[+ch], v: v + (t % 48 ? -5 : 3) }); } } return out; };
  // 低音。1根音 3 5 7 8オクターブ上 A次の音の半音下 -のばす .休み
  const bass = (cs, pats, { v = 110, step = 12, lo = 29 } = {}) => {
    const out = []; pats = [].concat(pats); const at = p => { let n = lo; while (n % 12 !== p) n++; return n; };
    cs.forEach((c, i) => { const b = at(c.bass), nx = at(cs[(i + 1) % cs.length].bass), over = k => { let n = b + 1; while (n % 12 !== c.pcs[k]) n++; return n; }; for (let t = c.t; t < c.t + c.d; t += step) { const p = pats[Math.floor(t / 192) % pats.length], ch = p[(t / step) % p.length]; if (ch === '.') continue; if (ch === '-') { if (out.length) out[out.length - 1].d += step; continue; } const n = { 1: b, 8: b + 12, 5: over(2), 3: over(1), 7: c.pcs[3] !== undefined ? over(3) : b + 12, A: nx - 1 }[ch]; out.push({ t, d: step - 1, n, v: v + (t % 48 === 0 ? 4 : -4) }); } }); return out;
  };
  // 旋律の下につけるハモり。長い音は和音の音、短い音は音階の3度下
  const under = (notes, cs, scale, down = 9) => notes.map(x => { const c = cs.findLast(k => k.t <= x.t), long = x.d >= 40 || x.t % 96 === 0; const ok = n => long ? c.pcs.includes(n % 12) : scale.includes(n % 12); let n = x.n - 3; for (let i = 3; i <= 9; i++) if (ok(x.n - i)) { n = x.n - i; break; } return { ...x, n, v: x.v - down }; });
  const major = k => [0, 2, 4, 5, 7, 9, 11].map(i => (i + pc(k)) % 12), minor = k => [0, 2, 3, 5, 7, 8, 10].map(i => (i + pc(k)) % 12);
  const read = (s, o = 4, v = 114) => root.MusicKit.mml(s, { o, v, l: 48, q: 8 }, '旋律').out;

  const P = { ...P0,
    // 力のある金管（主役用）と、つよい弾き音
    horn: V(4, 5, [[19, 8, 0, 7, 1, 24, 0, 1, 1], [20, 7, 1, 8, 1, 3, 0, 1, 0], [20, 9, 0, 7, 1, 30, 0, 1, 6], [20, 7, 1, 8, 1, 6, 0, 1, 7]], { bright: 0.3, lfo: { hz: 5.2, pm: 11, wait: 0.28 } }),
    dist: V(3, 7, [[31, 9, 1, 8, 1, 15, 0, 1, 3], [28, 9, 1, 8, 2, 26, 0, 2, 0], [28, 9, 1, 8, 2, 24, 0, 1, 7], [28, 7, 2, 9, 1, 4, 0, 1, 0]], { bright: 0.25, lfo: { hz: 6, pm: 14, wait: 0.2 } }),
  };
  const band = (o = {}) => [
    { id: 'lead', type: 'fm', p: 'reed', o: 4, v: 114, db: -5.5, pan: 0.04, echo: 0.28, ...o.lead },
    { id: 'sub', type: 'fm', p: 'horn', o: 4, v: 106, db: -6.5, pan: -0.42, det: 4, echo: 0.22, ...o.sub },
    { id: 'bass', type: 'fm', p: 'slap', v: 112, db: -3, ...o.bass },
    { id: 'pad1', type: 'fm', p: 'strings', db: -14, pan: -0.55, echo: 0.2 }, { id: 'pad2', type: 'fm', p: 'strings', db: -14, pan: 0.1, det: 3, echo: 0.2 }, { id: 'pad3', type: 'fm', p: 'strings', db: -14, pan: 0.55, det: -3, echo: 0.2 },
    { id: 'sq1', type: 'ssg', p: 'sq', db: -3, pan: 0.5, echo: 0.32, ...o.sq1 }, { id: 'sq2', type: 'ssg', p: 'sq', db: -8, pan: -0.55, echo: 0.2, ...o.sq2 }, { id: 'sq3', type: 'ssg', p: 'sqLong', o: 4, db: -10, pan: -0.2, echo: 0.2, ...o.sq3 },
    { id: 'dr', type: 'drum', db: 1.5, echo: 0.04, ...o.dr },
  ];
  const late = (wait = 36, down = 7) => ({ copy: 'sq1', wait, down });

  // ══ 案1：五つの音で一歩ずつ。届く音が、くり返すたびに高くなる行進（ニ長調→サビでヘ長調）
  const a1 = '| a8>d8e4.d8f+4 | e4.f+8g2 | <a8>d8e4.d8a4 | g4.f+8e2 | d8e8f+4.e8b4 | a4.g8f+2 | g8f+8e4.d8f+4 | e2.r4 ', a1b = '| <a8>d8e4.d8f+4 | e4.f+8g2 | <a8>d8e4.d8a4 | g4.f+8e2 | d8e8f+4.e8b4 | b-4.a8g2 | f+4a4g8e8c+4 | d2.r4 |';
  const aCh = 'D G Bm A G D/F# Em7 A  D G Bm A G Gm/Bb D/A*2 A7*2 D', aC = chords(aCh), aCount = '| f+2a2 | b2g2 | f+2b2 | e2c+2 | d2g2 | a2f+2 | e2g2 | a4g4e4c+4 | f+2a2 | b2g2 | f+2b2 | e2c+2 | d2b2 | b-2g2 | a2g4e4 | f+2d2 |';
  const aP = '| b8>d8f+4.e8d4 | c+8f+8a4.f+8e4 | d8g8b4.a8g4 | b-4.g8>c2 |', aPc = chords('Bm F#m G C7sus*2 C7*2');
  const aX = '| c4f4g2 | f4a2. | c4f4g2 | e4>c2. | d4.c8<a2 | b-4.a-8f2 | a4.g8f4a4 | g2.r4 | c4f4g2 | f4a2. | c4f4g2 | e4>c2. | d4.c8<a4>c4 | d4.e8f2 | e4c4<b-4g4 | f2.r4 |', aXc = chords('F Dm Bb C Dm Bbm F/C C7 F Dm Bb C Dm Bb Gm7*2 C7*2 F');
  const aXs = '| c8f8g4.f8a4 | r2 f8d8<a4 | >d8f8g4.f8b-4 | g4.e8c2 | f2d4f4 | d-2 d-4f4 | c8f8g4.f8c4 | e4d4c4<b-4 | >c8f8g4.f8a4 | r2 f8d8<a4 | >d8f8g4.f8b-4 | g4.e8c2 | a4.f8d4f4 | b-4.>c8d2 | <b-4g4e4c4 | a2.r4 |';
  const march = { bd: 'x.......x.......', sd: "o..oo.o.o..oo'o'", hh: '................' }, march2 = { bd: ['x.....x.x.......', 'x.....x.x...x...'], sd: "'..'x.'.'..'x.'o", hh: 'o...o...o...o...' }, run = { bd: ['x.....x.x.x.....', 'x.....x.x.....x.'], sd: "....X.'.....X.'o", hh: "x.o.x.o.x.o.x.o." }, roll = { bd: 'x...x...x...x...', sd: "o'o'oooox.xxxXXX" }, hit = r => ({ ...r, cy: 'x...............' });
  const ideaA0 = {
    id: 'ideaA0', name: '案1（磨く前）', bpm: 116, db: -3.2, echo: { ticks: 36, fb: 0.3, wet: 0.42, hz: 3200 }, patches: P, tracks: band(), order: ['I', '*', 'A', 'A2', 'P', 'X', 'T', 'Q', 'A3', 'P2', 'X2', 'T'],
    sections: {
      I: { bars: 4, bass: bass(chords('D D D A7'), ['1.......1.......', '1.......1.5.8.5.']), dr: beat(4, { sd: "o..oo.o.o..oo'o'", bd: 'x.......x.......' }, { '-1': roll }), sq3: '| r1 | r1 | <a8>d8e4.d8a4 | g4f+4e4c+4 |', ...pad(chords('Dadd9*4 Dadd9 Dadd9 A7sus*2 A7*2'), 102) },
      A: { bars: 16, lead: '@horn v114 ' + a1 + a1b, bass: bass(aC, ['1.....1.5...1...', '1.....1.5...5.A.'], { v: 108 }), ...pad(aC, 102), dr: beat(16, march, { '-16': hit(march), '-1': roll }), sq1: arp(aC, '..2...1...3...1.', { v: 98 }) },
      A2: { bars: 16, lead: '@horn v115 ' + a1 + a1b, sub: '@strings v112 ' + aCount, bass: bass(aC, ['1..1..1.5.1.1.5.', '1..1..1.5.1.8.A.']), ...pad(aC, 108), sq1: arp(aC, ['0.1.2.1.3.2.1.2.', '0.1.2.3.2.1.2.1.'], { v: 104 }), sq2: late(), dr: beat(16, march2, { '-16': hit(march2), '-8': hit(march2), '-1': roll }) },
      P: { bars: 4, lead: '@reed v114 ' + aP, sub: { copy: 'lead', wait: 24, down: 11 }, bass: bass(aPc, '1.1.1.1.1.1.1.1.'), ...pad(aPc, 111), sq1: arp(aPc, '0123012301230123', { v: 100 }), sq2: late(), dr: beat(4, { bd: 'x...x...x...x...', sd: "o'o'o'o'o'o'o'o'" }, { '-1': { bd: 'x...x...x...x...', sd: 'ooooooooxxxxXXXX' } }) },
      X: { bars: 16, lead: '@brass o5 v117 ' + aX, sub: '@horn o4 v109 ' + aXs, bass: bass(aXc, ['1.181.811.181.51', '1.181.811.185.8A']), ...pad(aXc, 112), sq1: arp(aXc, ['0123213201232132', '0123213213213231'], { v: 104 }), sq2: late(36, 8), dr: beat(16, run, { '-16': hit(run), '-9': roll, '-8': hit(run), '-1': { ...run, sd: '....x..xx.xxxxXX' } }) },
      T: { bars: 2, lead: '@horn v112 | r1 | r4a4>c+4e4 |', bass: bass(chords('F A7'), '1.......1.5.8.5.'), ...pad(chords('F A7'), 108), sq1: arp(chords('F A7'), '0.1.2.1.3.2.1.2.', { v: 102 }), sq2: late(), dr: beat(2, { bd: 'x.....x.x.......', sd: "'..'o.'.'..'o.'o" }, { '-2': { cy: 'x...............', bd: 'x.....x.x.......', sd: "'..'o.'.'..'o.'o" } }) },
    },
  };
  { const S = ideaA0.sections, q = chords('Bm7 Bm7 GM7 GM7 Em7 Em7 A7sus A7');
    S.Q = { bars: 8, lead: '@bell o5 v110 | d2e4f+4 | a2.r4 | g8f+8d2.| r1 | <b8>d8e4.d8g4 | f+4.e8d2 | e2.d4 | c+2.r4 |', bass: bass(q, '1-------........'), ...pad(q, 108), sq1: arp(q, '..0...1...2...3.', { v: 100, lo: 66 }), sq2: late(36, 5), dr: beat(8, { sd: "'..''.'.'..''.'." }, { '-8': { cy: 'o...............' }, '-7': {}, '-6': {}, '-5': {}, '-1': roll }) };
    const l = read(a1 + a1b, 4, 115); S.A3 = { ...S.A2, lead: '@brass v115 ' + a1 + a1b, sub: under(l, aC, major('D')).map(x => ({ ...x, p: 'horn' })), sq3: 'v112 ' + aCount, sq1: arp(aC, ['0121323101213231', '0121323121323121'], { v: 104 }), bass: bass(aC, ['1.181.115.181.51', '1.181.115.188.5A']), dr: beat(16, run, { '-16': hit(run), '-8': hit(run), '-1': roll }) };
    const x = read(aX, 5, 117); S.P2 = { ...S.P, lead: '@brass v114 ' + aP }; S.X2 = { ...S.X, sub: under(x, aXc, major('F'), 8).map(n => ({ ...n, p: 'brass' })), sq3: 'v115 ' + aXs.replace(/^/, 'o4 ') }; }

  // ══ 迷宮を歩く（案1を磨いたもの）
  // 出だしの五つの音（下の5・1・2・1・3）は同じ。後半は山へ登りきり、かけ合い、独奏、最後にもう一段上がるサビを足した
  const cres = (notes, from, to) => { const T = Math.max(...notes.map(x => x.t)) || 1; return notes.map(x => ({ ...x, v: Math.round((x.v ?? 110) + from + (to - from) * x.t / T) })); }; // だんだん強く
  const sing = (s, o, v, p) => read(s, o, v).map(x => ({ ...x, p: x.p || p, v: Math.round(x.v + 2.5 * Math.sin(Math.PI * ((x.t % 768) / 768)) + (x.t % 192 === 0 ? 1 : 0) + (x.d < 24 ? -2 : 0)) })); // 四小節ごとの息
  const gA = 'q7 <a8>d8 q8 !e4. q6 d8 q7 f+4 | q8 e4.f+8 !g2 | q7 <a8>d8 q8 !e4. q6 d8 q7 a4 | q8 g4.f+8 e2 | d8e8 !f+4. q6 e8 q7 b4 | q8 a4.g8 f+2 | g8f+8 e4.d8 f+4 | e2.r4 |';
  const gB = 'q7 <a8>d8 q8 !e4. q6 d8 q7 f+4 | q8 e4.f+8 g4 a4 | q7 <a8>d8 q8 !e4. q6 d8 q7 b4 | q8 a4.g8 e2 | d8g8 !b4. q6 a8 q8 >!d4 | d4c4<b-4g4 | a4.f+8 g8e8c+4 | d2.r4 |';
  const gAB = '| ' + gA + ' ' + gB, gC = chords('D G Bm7 A G D/F# Em7 A7  D G Bm7 A G Gm/Bb D/A*2 A7*2 D');
  const gCount = '| f+2a2 | b2r8b8>c+8d8 | <b2f+2 | e2r8a8b8>c+8 | d2g2 | f+2r8d8e8f+8 | g2e2 | c+4a8g8f+8e8c+8<a8 | >f+2a2 | b2>d2 | <b2f+2 | e2c+2 | <b2>g2 | <b-2>d2 | f+2g4e4 | f+2.r4 |'; // 主旋律がのばす所で答える
  const gP = '| r8f+8b8f+4e8d4 | r8f+8b8>c+4<b8a4 | r8g8b8>d4c+8<b4 | a2f+4d4 | r8e8g8b4a8g4 | r8g8a8>c+4<b8a4 | b-4b-8a8b-4>d4 | c2.r4 |', gPc = chords('Bm7 F#m7/A GM7 D/F# Em7 A7/C# Bb C7sus*2 C7*2');
  const gPs = '| d2f+2 | e2c+2 | d2f+2 | f+2a4f+4 | g2b4g4 | e2g2 | f2d2 | b-2r2 |';
  const gX = end => '| c4f4g2 | f4a2. | c4f4g2 | e4>c2. | d4.c8<a2 | b-4.a-8f2 | a4.g8f4a4 | g2.r4 | c4f4g2 | f4a2. | c4f4g2 | e4>c2. | d4.c8<a4>c4 | d4.e8f2 | e4c4<b-4g4 | ' + end + ' |', gXc = t => chords('F Dm7 Bb C/E Dm Bbm F/C C7 F Dm7 Bb C/E Dm Bb Gm7*2 C7*2 ' + t);
  const gXs = end => '| c8f8g4.f8a4 | r8c8d8f8a4g4 | d8f8g4.f8b-4 | g4.e8r8g8a8b-8 | a2f4d4 | d-2d-4f4 | c8f8g4.f8c4 | r8e8g8b-8>c8<b-8g8e8 | c8f8g4.f8a4 | r8c8d8f8a4g4 | d8f8g4.f8b-4 | g4.e8r8g8a8b-8 | a4.f8d4f4 | b-4.>c8d2 | <b-4g4e4c4 | ' + end + ' |';
  const gY = '| a8a8r8g8a8>c4. | <b-8b-8r8a8b-8>d4. | c8c8r8<b-8a8f4. | g2r2 | a8a8r8g8a8>d4. | d8d8r8c8<b-8>f4. | d4c4<b-4g4 | a2.r4 |', gYc = chords('F Bb/F F C Dm Bb Gm7 A7'); // かけ合い
  const gYs = '| r2r4 r8f8 | r2r4 r8f8 | r2 c8f8a8>c8 | r8<c8e8g8 >c8e8c8<g8 | r2r4 r8f8 | r2r4 r8b-8 | b-4a4g4d4 | e8c+8e8g8 a4g4 |';
  const gS = '| f+8a8>d4<a8f+8a4 | b8a8g4r8d8g8b8 | >d4c+8<b8f+4b4 | a4.e8c+8e8a4 | g8b8>d4.c+8<b4 | a8f+8d4r8f+8a8>d8 | e4d8<b8g4e4 | g8e8c+8e8a2 | d8f+8a8>d8f+4e8d8 | <b4g8a8b8>c+8d4 | <f+4>d8<b8f+4b4 | >c+4<a8e8c+4e4 | d8g8b8>d8<b8g8b8>d8 | d4.c8<b-8g8b-4 | a8f+8d8f+8g8e8c+8e8 | d2.r4 |'; // 独奏
  const oh = { ...run, oh: '..............o.' }, m1 = { bd: ['x.......x.......', 'x.......x.....o.'], sd: ["o..''.o.o..''.'.", "o..''.o.o.''o'o'"] }, m3 = { bd: ['x.....x.x.......', 'x..x..x.x.....x.'], sd: ["'..'x.'.'..'x.'o", "'..'x.'.'.'.x'oo"], hh: 'x...o...x...o...' }, fA = { bd: 'x.....x.x.......', sd: '....x...x.xxX...', th: '..........xx....', tl: '............x.x.', hh: 'x.o.x.o.........' }, fB = { bd: 'x...x...x...x...', sd: "o.xxo.xxoxxxXXXX" }, fC = { bd: 'x.....x.x.......', sd: "....x.......x.xx", hh: 'x.o.x.o.x.o.....' }, stop = { bd: 'x...x...x.......', sd: 'o.o.xxxxXXXX....' }; // stopは一拍の間。ここで全部が黙る
  const drum = (n, r, f) => beat(n, r, Object.fromEntries(Object.entries(f).map(([k, v]) => [k - n, v]))); // こちらは頭から数えた小節（0から）
  const ideaA = {
    id: 'ideaA', name: '迷宮を歩く', bpm: 118, db: -4.5, echo: { ticks: 36, fb: 0.3, wet: 0.42, hz: 3300 }, patches: { ...P,
      march: V(4, 5, [[20, 6, 0, 7, 1, 28, 0, 1, 1], [21, 6, 1, 8, 1, 6, 0, 1, 0], [21, 8, 0, 7, 1, 31, 0, 2, 6], [21, 6, 1, 8, 1, 10, 0, 1, 7]], { bright: 0.35, lfo: { hz: 5.3, pm: 11, wait: 0.26 } }) }, // 歌う金管。倍音をおさえ、旋律の高さがはっきり聞こえるように
    tracks: band({ sub: { p: 'march', db: -5 }, sq1: { db: -2 } }).map(t => t.id.startsWith('pad') ? { ...t, db: t.db + 1.5 } : t), order: ['I', '*', 'A', 'A2', 'P', 'X', 'Y', 'S', 'Q', 'A3', 'P2', 'X2', 'X3:+2', 'T'],
    sections: {
      I: { bars: 4, sq3: 'o4 v112 | r1 | r1 | <a8>d8e4.d8a4 | g4f+4e4c+4 |', bass: bass(chords('D D D A7'), ['1.......1.......', '1.......1.5.8.5.']), ...pad(chords('Dadd9 Dadd9 Dadd9 A7sus*2 A7*2'), 101), dr: cres(drum(4, m1, { 0: hit(m1), 3: fB }), -9, 0) },
      A: { bars: 16, lead: sing(gAB, 5, 114, 'march'), bass: bass(gC, ['1...5...1...5...', '1...5...1.5.1.A.'], { v: 108 }), ...pad(gC, 101), sq1: arp(gC, ['....1.......2...', '....2.......1.3.'], { v: 100 }), dr: drum(16, m1, { 0: hit(m1), 7: fC, 15: fA }) },
      A2: { bars: 16, lead: sing(gAB, 5, 115, 'march'), sub: '@strings o4 v113 ' + gCount, bass: bass(gC, ['1..1..5.1..1.5..', '1..1..5.1.1.8.A.', '1..1..5.1..1.5..', '1.11..5.1.8.5.A.']), ...pad(gC, 107), sq1: arp(gC, ['0.1.2.1.3.2.1.2.', '0.1.2.3.2.1.2.1.', '0.2.1.2.3.1.2.1.', '0.1.2.3.4.3.2.1.'], { v: 104 }), sq2: late(), dr: drum(16, m3, { 0: hit(m3), 7: fA, 8: hit(m3), 15: fB }) },
      P: { bars: 8, lead: cres(sing(gP, 5, 113, 'reed'), -2, 3), sub: '@strings o4 v111 ' + gPs, bass: bass(gPc.slice(0, 7), ['1.1.1.1.1.1.1.1.']).concat(read('| c8c8c8c8c4r4 |', 2, 114).map(x => ({ ...x, t: x.t + 7 * 192, p: undefined }))), ...pad([...gPc.slice(0, 8), { ...gPc[8], d: 48 }], 111), sq1: cres(arp(gPc.slice(0, 8), ['0123012301230123', '0123213201232132'], { v: 100 }), -4, 4), sq2: late(), dr: cres(drum(8, { bd: 'x...x...x...x...', sd: "o'o'o'o'o'o'o'o'", hh: '..o...o...o...o.' }, { 0: { cy: 'o...............', bd: 'x...x...x...x...', sd: "o'o'o'o'o'o'o'o'" }, 6: { bd: 'x...x...x...x...', sd: 'o.ooo.ooo.oooooo' }, 7: stop }), -8, 0) },
      X: { bars: 16, lead: sing(gX('f2.r4'), 5, 117, 'brass'), sub: '@march o4 v110 ' + gXs('a2.r4'), bass: bass(gXc('F'), ['1.181.811.181.51', '1.181.811.185.1A', '1.181.811.181.51', '1.181.815.815.8A']), ...pad(gXc('F'), 112), sq1: arp(gXc('F'), ['0123213201232132', '0123213213213231', '0132013201230123', '0123432123213231'], { v: 104 }), sq2: late(36, 8), dr: drum(16, oh, { 0: hit(oh), 3: fC, 7: fA, 8: hit(oh), 11: fC, 15: fA }) },
      Y: { bars: 8, lead: sing(gY, 5, 114, 'brass'), sub: '@reed o4 v112 ' + gYs, bass: bass(gYc, ['1.11.1..1.1.5.A.', '1.11.1..1.5.8.5.']), ...pad(gYc, 109), sq1: arp(gYc, ['..2...2...2...2.', '..2...2...2.3.4.'], { v: 104 }), sq2: late(24, 6), dr: drum(8, { bd: ['x.x...x.x.x.....', 'x.x...x.x.....x.'], sd: '....X.......X..o', hh: 'x.xox.xox.xox.xo' }, { 0: hit(oh), 3: fC, 7: fB }) },
      S: { bars: 16, lead: sing(gS, 5, 114, 'flute'), sub: '@strings o4 v109 ' + gCount, bass: bass(gC, ['1...5.1.3...5.A.', '1...5.1.8...5.A.'], { v: 109 }), ...pad(gC, 104), sq1: arp(gC, ['..1...2...1...3.', '..2...1...3.2.1.'], { v: 101 }), sq2: late(), dr: drum(16, { bd: ['x.....x.x.......', 'x.....x.x...x...'], rim: '....x.......x..o', hh: "x.'ox.'ox.'ox.'o" }, { 0: { bd: 'x.....x.x.......', rim: '....x.......x..o', cy: 'o...............' }, 7: fC, 15: { rim: '....x.......', sd: "............''oo", cy: '................' } }) },
      P2: null, X2: null, X3: null,
    },
  };
  { const S = ideaA.sections, q = chords('Bm7 Bm7 GM7 GM7 Em7 Em7 A7sus A7'), c8 = gC.slice(0, 8);
    S.Q = { bars: 8, lead: '@bell o5 v110 | d2e4f+4 | a2.r4 | g8f+8d2. | r2 r8d8e8f+8 | <b8>d8e4.d8g4 | f+4.e8d2 | e2.d4 | c+2.r4 |', sq3: 'v105 | r1 | r4 f+4e4d4 | r1 | b2a2 | r1 | r1 | r2 a4b4 | g2e2 |', bass: bass(q, ['1-------........', '1-------....1.5.'], { v: 107 }), ...pad(q, 108), sq1: arp(q, '..0...1...2...3.', { v: 100, lo: 66 }), sq2: late(36, 5), dr: drum(8, { hh: "....'.......'..." }, { 0: { cy: 'o...............' }, 7: { sd: "''.'''.'ooooxxxx", bd: 'o.......o.......' } }) };
    // 主題が帰ってくる。弱く始まり、八小節で全部の楽器がそろう
    S.A3 = { bars: 8, lead: cres(sing('| ' + gA, 5, 113, 'march'), -5, 3), sub: '@strings o4 v112 ' + gCount.split('|').slice(0, 9).join('|') + '|', bass: cres(bass(c8, ['1.......1.......', '1.......1...5...', '1...1...1...5...', '1.1.1.1.1.1.5.A.', '1.1.1.1.1.1.5.1.', '1.111.111.111.51', '1.111.111.111.51', '1.111.111.115.8A']), -5, 2), ...pad(c8, 109), sq1: cres(arp(c8, ['0...1...2...1...', '0.1.2.1.3.2.1.2.', '0.1.2.3.2.1.2.1.', '0123012301230123'], { v: 102 }), -5, 4), sq2: late(), dr: cres(drum(8, m3, { 0: { sd: m1.sd[0] }, 1: { sd: m1.sd[1], bd: m1.bd[0] }, 2: m1, 3: m1, 7: fB }), -9, 1) };
    S.P2 = { ...S.P, lead: cres(sing(gP, 5, 115, 'brass'), -2, 3) };
    const h = (s, c, k) => under(read(s, 5, 116), c, major(k), 8).map(n => ({ ...n, p: 'brass' })), u = 'f2 r8d8e8f+8', t2 = 'F*2 D7*2';
    S.X2 = { ...S.X, lead: sing(gX(u), 5, 117, 'brass'), sub: h(gX('f2 r2'), gXc(t2), 'F'), sq3: 'o4 v115 ' + gXs('a2 r2'), bass: bass(gXc(t2), ['1.181.811.181.51', '1.181.811.185.1A', '1.181.811.181.51', '1.181.815.815.8A']), ...pad(gXc(t2), 113), sq1: arp(gXc(t2), ['0123213201232132', '0123213213213231', '0132013201230123', '0123432123213231'], { v: 105 }), dr: drum(16, oh, { 0: hit(oh), 3: fC, 7: fA, 8: hit(oh), 11: fC, 15: fB }) };
    // 最後のサビ（並び順の :+2 で、全音上のト長調になる）
    S.X3 = { ...S.X2, lead: sing(gX('f2.r4'), 5, 119, 'brass'), sub: h(gX('f2.r4'), gXc('F'), 'F'), sq3: 'o4 v117 ' + gXs('a2.r4'), bass: bass(gXc('F'), ['1.188.811.188.51', '1.188.811.185.1A']), ...pad(gXc('F'), 115), sq1: arp(gXc('F'), ['0123432101234321', '0123432132143213'], { v: 107 }), dr: cres(drum(16, oh, { 0: hit(oh), 3: fC, 4: hit(oh), 7: fA, 8: hit(oh), 11: fC, 12: hit(oh), 13: hit(oh), 15: fA }), 1, 2) };
    const tc = chords('G A7sus D A7'); S.T = { bars: 4, lead: '@bell v112 | r1 | r1 | o5 d8e8f+8g8 <d2 | r1 |', sub: '@march o4 v106 | b2>d2 | e2d2 | r1 | r4a4g4e4 |', bass: bass(tc, ['1.......5.......', '1.......5.......', '1...............', '1.......1.5.8.5.'], { v: 108 }), ...pad(tc, 107), sq1: arp(tc, '0.1.2.1.3.2.1.2.', { v: 101 }), sq2: late(), dr: drum(4, m1, { 0: hit(m1), 3: fB }) }; }

  // ══ 案2：三つ割りでゆれる旅の唄（ト長調→サビでイ長調）。長さは 6=三つ割りの二つ分、12=一つ分
  const b1 = '| d4g4f+6g12a4 | b4^6a12g2 | e4g4f+6e12g4 | a2.r4 | d4g4f+6g12b4 | >c4^6<b12a2 | g6a12b4a6f+12d4 | ', b1a = 'e2d2 |', b1b = 'g2.r4 |';
  const bA = chords('G Em C D G/B C Am7*2 D7*2'), bA1 = bA.concat(chords('C*2 D*2').map(c => ({ ...c, t: c.t + 7 * 192 }))), bA2 = bA.concat(chords('G').map(c => ({ ...c, t: c.t + 7 * 192 })));
  const bB = '| <b6>e12g4f+6e12b4 | a4^6f+12d2 | e6g12>c4<b6g12e4 | g4^6e12d2 | g6b-12>e-4d6<b-12g4 | a6>c12f4e-6c12<a4 | a2b2 | g+2b2 |', bBc = chords('Em Bm C G/B Eb F E7sus E7');
  const bX = '| f+4a4>d4^6c+12 | c+4^6<b12a2 | d4f+4b4^6a12 | a4^6g+12e2 | d4g4b4^6a12 | a4^6f+12d2 | e6f+12g+4a6b12>c+4 | <b2.r4 | f+4a4>d4^6c+12 | c+4^6<b12a4>c+4 | <d4f+4b4^6>c+12 | c+4^6<b12a2 | f+4a4>d4^6e12 | f2d2 | e4^6c+12<b4g+4 | a2.r4 |', bXc = chords('D A/C# Bm7 F#m7 G D/F# E7sus E7 D A/C# Bm7 F#m7 D Dm/F A/E*2 E7*2 A');
  const bCount = '| b2d2 | g2e2 | c2e2 | f+4a4f+4d4 | g2b2 | a2e2 | c2f+2 | ', bXs = '| d2f+2 | e2c+2 | d2f+2 | e2c+2 | d2g2 | f+2a2 | b2a2 | g+4f+4e4d4 | d2f+2 | e4c+4e4a4 | f+2d2 | e2c+2 | a2f+2 | a2f2 | c+2d2 | c+2.r4 |';
  const sway = { bd: 'x.....x.....', rim: '...o.....o..', hh: "o.'o.'o.'o.'" }, sway2 = { bd: 'x.....x..o..', sd: "...x.'...x.'", hh: 'x.ox.ox.ox.o' }, sway3 = { bd: ['x....xx.....', 'x....xx..x..'], sd: "...X.'...X.o", hh: 'x.ox.ox.ox.o', oh: ['............', '...........o'] }, roll3 = { bd: 'x..x..x..x..', sd: "o.'o.oxxxXXX" }, b12 = (n, r, f) => beat(n, r, f, 12), t3 = { step: 16 };
  const ideaB = {
    id: 'ideaB', name: '案2', bpm: 108, db: -3.2, echo: { ticks: 32, fb: 0.32, wet: 0.45, hz: 3000 }, patches: P, tracks: band({ lead: { p: 'flute' } }), order: ['I', '*', 'A', 'A2', 'B', 'X', 'T', 'Q', 'A3', 'A4', 'B2', 'X2', 'T'],
    sections: {
      I: { bars: 4, sq1: arp(chords('G C/G G D7sus*2 D7*2'), '0.12.12.13.1', { ...t3, v: 102 }), sq2: late(32, 6), bass: bass(chords('G C/G G D7'), '1-----......', t3), dr: b12(4, { hh: "o.'o.'o.'o.'" }, { '-1': { bd: 'x.....x.....', rim: '...o..o.ooo.' } }) },
      A: { bars: 8, lead: '@flute o5 v116 ' + b1 + b1a, bass: bass(bA1, '1.....5..1..', { ...t3, v: 107 }), ...pad(bA1, 103), sq1: arp(bA1, '0.12.12.13.1', { ...t3, v: 100 }), sq2: late(32, 7), dr: b12(8, sway) },
      A2: { bars: 8, lead: '@flute o5 v116 ' + b1 + b1b, sub: '@strings v112 ' + bCount + 'b2d2 |', bass: bass(bA2, '1..1..5..8..', { ...t3, v: 109 }), ...pad(bA2, 106), sq1: arp(bA2, '0.12.13.12.1', { ...t3, v: 102 }), sq2: late(32, 7), dr: b12(8, sway, { '-8': hit(sway), '-1': { ...sway, rim: '...o..o.oooo' } }) },
      B: { bars: 8, lead: '@reed o5 v114 ' + bB, sub: { copy: 'lead', wait: 32, down: 12 }, bass: bass(bBc, '1..1..5..1..', t3), ...pad(bBc, 111), sq1: arp(bBc, '012321012321', { ...t3, v: 101 }), sq2: late(32, 8), dr: b12(8, sway2, { '-8': hit(sway2), '-1': roll3 }) },
      X: { bars: 16, lead: '@brass o5 v115 ' + bX, sub: '@horn o4 v110 ' + bXs, bass: bass(bXc, ['1.11.15.18.1', '1.11.15.18.A'], t3), ...pad(bXc, 112), sq1: arp(bXc, ['012321012321', '013213012323'], { ...t3, v: 104 }), sq2: late(32, 8), dr: b12(16, sway3, { '-16': hit(sway3), '-9': roll3, '-8': hit(sway3), '-1': { ...sway3, sd: '...x..x.xxxX' } }) },
      T: { bars: 2, bass: bass(chords('A D7'), '1..5..8..5..', t3), ...pad(chords('A D7sus*2 D7*2'), 108), sq1: arp(chords('A D7'), '0.12.13.12.1', { ...t3, v: 102 }), sq2: late(32, 7), dr: b12(2, sway, { '-2': hit(sway) }), lead: '@bell o5 v110 | r1 | d6e12f+4a4>c4 |' },
    },
  };
  { const S = ideaB.sections, q = chords('Em7 Em7 CM7 CM7 Am7 Am7 D7sus D7');
    S.Q = { bars: 8, lead: '@bell o5 v110 | b4e4f+6g12b4 | a2.r4 | g4e4d6e12g4 | f+2.r4 | e4<a4b6>c12e4 | g4^6f+12e2 | d2e2 | f+2.r4 |', bass: bass(q, '1-----------', t3), ...pad(q, 107), sq1: arp(q, '..0..1..2..1', { ...t3, v: 98, lo: 66 }), sq2: late(32, 5), dr: b12(8, { hh: "..'..'..'..'" }, { '-8': { cy: 'o...........' }, '-1': { hh: "..'..'..'..'", rim: '......o.ooo.' } }) };
    const la = read(b1 + b1a, 5, 115), lb = read(b1 + b1b, 5, 115), sc = major('G'); S.A3 = { ...S.A, lead: '@reed o5 v115 ' + b1 + b1a, sub: '@strings v112 ' + bCount + 'g2a2 |', bass: bass(bA1, '1..1..5..8..', t3), ...pad(bA1, 109), sq1: arp(bA1, '012321012321', { ...t3, v: 102 }), dr: b12(8, sway2, { '-8': hit(sway2) }) };
    S.A4 = { ...S.A2, lead: '@reed o5 v115 ' + b1 + b1b, sub: under(lb, bA2, sc).map(x => ({ ...x, p: 'horn' })), sq3: 'v112 ' + bCount + 'b2d2 |', bass: bass(bA2, '1.11..5.18..', t3), ...pad(bA2, 110), sq1: arp(bA2, '012321013231', { ...t3, v: 103 }), dr: b12(8, sway3, { '-8': hit(sway3), '-1': roll3 }) };
    S.B2 = { ...S.B, lead: '@brass o5 v113 ' + bB, dr: b12(8, sway3, { '-8': hit(sway3), '-1': roll3 }) }; S.X2 = { ...S.X, sub: under(read(bX, 5, 115), bXc, major('A'), 7).map(n => ({ ...n, p: 'brass' })), sq3: 'v115 ' + bXs }; void la; }

  // ══ 案3：一オクターブ跳んで始まり、長い息で空へ抜ける疾走（ホ長調→サビでト長調）
  const c1 = '| <b4>b4.a4. | g+4.f+4.d+4 | e4g+4.>c+4. | <b2a4g+4 | c+4>c+4.<b4. | a4.f+4.e4 | g+4b4g+4e4 | ', c1a = 'f+2a4f+4 |', c1b = '| <b4>b4.a4. | g+4.f+4.d+4 | e4g+4.>c+4. | <b2a4g+4 | c+4>c+4.<b4. | a4.f+4.e4 | g+4b4.>e4. | d+4.c+4.<b4 |';
  const c1x = c1 + c1a + c1b, cA = chords('Eadd9*2 Esus*2 G#7/D# C#m7 Bm7*2 E7sus*1 E7*1 Aadd9 Am6 E/G#*2 C#m7*2 F#m7*2 B7*2 Eadd9*2 Esus*2 G#7/D# C#m7 Bm7*2 E7sus*1 E7*1 Aadd9 Am6 E/B B7');
  const cP = '| e4.d+8e4g+4 | b4.g+8d+2 | c+8e8a4b4>c+4 | d2c4<a4 |', cPc = chords('C#m G#m A D7');
  const cX = '| g4>e4.d4. | d4.c4.<a4 | f+4>d+4.c+4. | <b2.g8a8 | >c4.<b4.a4 | >d4.<a4.f+4 | g4a4b4>e4 | d2.r4 | <g4>e4.d4. | d4.c4.<a4 | f+4>d+4.c+4. | <b2>c+4e4 | e4.d4.c4 | e-4.d4.c4 | <b4>d4c4<a4 | g2.r4 |', cXc = chords('Cadd9 D7 B7/D# Em Am7 Bm7 C D Cadd9 D7 B7/D# Em*2 A7*2 C Cm6 G/D*2 D7*2 G');
  const cCount = '| e1 | f+2d+2 | e2g+2 | f+2e2 | e2g+2 | f+2c2 | <b2>c+2 | e2d+2 | e1 | f+2d+2 | e2g+2 | f+2e2 | e2g+2 | f+2c2 | <b2>e2 | f+2a2 |', cXs = '| e2g2 | f+2a2 | d+2f+2 | g2e4d4 | e2c2 | f+2d2 | e2g2 | a2f+4d4 | e2g2 | f+2a2 | d+2f+2 | g2e4a4 | g2e2 | e-2g2 | g4b4a4f+4 | d2.r4 |';
  const eight = { bd: ['x.....x.x.......', 'x.....x.x.....x.'], sd: '....x.......x...', hh: 'x.o.x.o.x.o.x.o.' }, eight2 = { bd: ['x..x..x.x.x.....', 'x..x..x.x.x...x.'], sd: '....X.......X..o', hh: "x'o'x'o'x'o'x'o'", oh: '..............o.' }, light = { bd: 'x.......x.......', rim: '....o.......o...', hh: "o'.'o'.'o'.'o'.'" }, roll4 = { bd: 'x...x...x...x...', sd: '....x...xxxxxXXX', th: '......x.........' };
  const ideaC = {
    id: 'ideaC', name: '案3', bpm: 150, db: -3.2, echo: { ticks: 36, fb: 0.32, wet: 0.45, hz: 3400 }, patches: P, tracks: band({ bass: { p: 'drive', db: -4 } }), order: ['I', '*', 'A', 'A2', 'P', 'X', 'T', 'Q', 'A3', 'P', 'X2', 'T'],
    sections: {
      I: { bars: 8, sq1: arp(chords('Eadd9 Eadd9 AM7/E AM7/E Eadd9 Eadd9 AM7/E B7'), ['0.1.2.3.4.3.2.1.', '0.1.2.4.3.2.1.2.'], { v: 104, lo: 64 }), sq2: late(), ...pad(chords('Eadd9 Eadd9 AM7/E AM7/E Eadd9 Eadd9 AM7/E B7sus*2 B7*2'), 100), bass: '@deep o2 | r1 | r1 | r1 | r1 | e1 | e1 | e1 | <b2b8b8b8b8 |', dr: beat(8, { hh: '................' }, { '-4': { hh: "o'.'o'.'o'.'o'.'" }, '-3': { hh: "o'.'o'.'o'.'o'.'" }, '-2': { hh: "o'.'o'.'o'.'o'.'", bd: 'x.......x.......' }, '-1': roll4 }) },
      A: { bars: 16, lead: '@reed o5 v115 ' + c1x, bass: bass(cA, '1.1.1.1.1.1.1.1.', { v: 105 }), ...pad(cA, 104), sq1: arp(cA, ['0.1.2.1.3.1.2.1.'], { v: 100 }), sq2: late(), dr: beat(16, light, { '-16': hit(light), '-1': roll4 }) },
      A2: { bars: 16, lead: '@reed o5 v116 ' + c1x, sub: '@strings v113 ' + cCount, bass: bass(cA, ['1.111.111.111.5.', '1.111.111.118.A.']), ...pad(cA, 109), sq1: arp(cA, ['0.12.1230.12.323', '0.12.1230.13.231'], { v: 103 }), sq2: late(), dr: beat(16, eight, { '-16': hit(eight), '-8': hit(eight), '-1': roll4 }) },
      P: { bars: 4, lead: '@reed o5 v114 ' + cP, sub: { copy: 'lead', wait: 24, down: 11 }, bass: bass(cPc, '1-------1-----5.'), ...pad(cPc, 112), sq1: arp(cPc, '0123012301230123', { v: 100 }), sq2: late(), dr: beat(4, { bd: 'x.......x.......', sd: '........x.......', hh: 'o...o...o...o...' }, { '-1': { bd: 'x...x...x...x...', sd: 'o.o.o.o.xxxxXXXX' } }) },
      X: { bars: 16, lead: '@brass o5 v117 ' + cX, sub: '@horn o4 v110 ' + cXs, bass: bass(cXc, ['1.111.181.111.5.', '1.111.181.118.5A']), ...pad(cXc, 113), sq1: arp(cXc, ['0123213201232132', '0123213213213231'], { v: 104 }), sq2: late(36, 8), dr: beat(16, eight2, { '-16': hit(eight2), '-9': roll4, '-8': hit(eight2), '-1': { ...eight2, sd: '....x...x.xxxxXX' } }) },
      T: { bars: 2, bass: bass(chords('G B7'), '1.1.1.1.1.1.5.1.'), ...pad(chords('G B7sus*2 B7*2'), 108), sq1: arp(chords('G B7'), '0.1.2.1.3.2.1.2.', { v: 102 }), sq2: late(), dr: beat(2, light, { '-2': hit(light) }) },
    },
  };
  { const S = ideaC.sections, q = chords('C#m7 C#m7 AM7 AM7 F#m7 F#m7 B7sus B7');
    S.Q = { bars: 8, lead: '@bell o4 v112 | g+4>g+4.e4. | <b1 | e4>e4.c+4. | <g+1 | a4>c+4.<a4. | f+2e2 | f+4b4.e4. | d+2.r4 |', bass: bass(q, '1---------------'), ...pad(q, 108), sq1: arp(q, '..0...1...2...1.', { v: 98, lo: 68 }), sq2: late(36, 5), dr: beat(8, { hh: "....'.......'..." }, { '-8': { cy: 'o...............' }, '-2': { bd: 'o...o...o...o...' }, '-1': roll4 }) };
    const l = read(c1x, 5, 115); S.A3 = { ...S.A2, lead: '@brass o5 v115 ' + c1x, sub: under(l, cA, major('E')).map(x => ({ ...x, p: 'horn' })), sq3: 'v113 ' + cCount, dr: beat(16, eight2, { '-16': hit(eight2), '-8': hit(eight2), '-1': roll4 }) };
    S.X2 = { ...S.X, sub: under(read(cX, 5, 117), cXc, major('G'), 8).map(n => ({ ...n, p: 'brass' })), sq3: 'v115 ' + cXs }; }

  // ══ 戦闘：案1の五つの音（下の5・1・2・1・3）を短調にして詰め、拍の裏へずらしたもの
  const d1 = '| a8>d8e4d8f4. | e8d8<a4r8>c8d8e8 | <a8>d8e4d8a4. | g8f8e4r8c8d8e8 | d8g8a4g8b-4. | a8g8f4r8d8e8f8 | g8f8e4d8e4. | c+4e4a4>c+4 | <<a8>d8e4d8f4. | e8d8<a4r8>c8d8e8 | <a8>d8e4d8a4. | g8f8e4r8c8d8e8 | d8g8a4g8b-4. | >d8c8<b4r8g+8b8>d8 | c+4.<b8a8g8e4 | f8e8c+8e8a2 |';
  const dA = chords('Dm Dm Bb C Gm Dm/F Em7b5 A7 Dm Dm Bb C Gm Bdim A7 A7'), dB = '| d4.f8b-4a4 | g4.e8c2 | c4.e8a4g4 | f4.d8<a2 | >d4.f8b-4>c4 | c4.<b-8g4>c4 | d2<a4>d4 | c+2e4c+4 |', dBc = chords('Bb C Am7 Dm Bb C A7sus A7');
  const dX = '| c8f8g4.f8a4 | g4.e8c2 | d8f8g4.f8>c4 | <b-4.a8f2 | d8g8a4.g8b-4 | a4.g8f2 | d8f8g4.f8>d4 | c2.r4 | <c8f8g4.f8a4 | g4.e8c2 | d8f8g4.f8>c4 | <b-4.a8f2 | >d4.c8<b-4g4 | a4>c+4e4c+4 | <d8e8f8g8<d2 | r1 |', dXc = chords('F C/E Dm Bb Gm F/A Bb C F C/E Dm Bb Gm7 A7 Dm Dm');
  const dr1 = { bd: ['x.x...x.x.x...x.', 'x.x...x.x.x.x.x.'], sd: '....X.......X..o', hh: 'x.x.x.x.x.x.x.x.' }, dr2 = { bd: 'x.xxx.xxx.xxx.xx', sd: '....X.......X...', hh: 'x...x...x...x...' }, dr3 = { bd: ['x..x..x.x..x..x.', 'x..x..x.x.x.x.x.'], sd: '....X.......X.xo', hh: "x'o'x'o'x'o'x'o'", oh: '..............o.' }, rollD = { bd: 'x.x.x.x.x.x.x.x.', sd: 'x..xx..xx.xxXXXX', tl: '......x.........' }, rf = (s, v) => read(s, 2, v || 110);
  const riffD = '| d8d16d16r8d8e-8r16d16r8d8 | d8d16d16r8d8f8r16e-16r8c8 '; // 低いうなり。半音上をこする
  const battle = {
    id: 'battle', name: '戦闘', bpm: 172, db: -3.4, echo: { ticks: 36, fb: 0.26, wet: 0.34, hz: 3200 }, patches: P, tracks: band({ lead: { p: 'dist', db: -6.5, echo: 0.22 }, bass: { p: 'drive', db: -3.5 }, sub: { p: 'brass' } }), order: ['I', '*', 'A', 'B', 'X', 'R', 'A2', 'B', 'X2', 'R2'],
    sections: {
      I: { bars: 4, bass: rf(riffD + riffD + '|'), sub: '@brass o4 v112 | r1 | r2r8!a8r8!a8 | r1 | l8!a!a!b-!a>!c+!c+!e!g |', ...pad(chords('Dm Dm Dm A7'), 104), dr: beat(4, { bd: 'x.xx..x.x..x..x.', cy: '................' }, { '-4': { bd: 'x.xx..x.x..x..x.', cy: 'x...............' }, '-2': { bd: 'x.xx..x.x..x..x.', sd: '....X.......X...' }, '-1': rollD }) },
      A: { bars: 16, lead: '@dist v115 ' + d1, bass: bass(dA, ['1.1181.11.1181.1', '1.1181.11.11811A']), ...pad(dA, 108), sq1: arp(dA, ['0123012301230123', '0132013201320132'], { v: 101 }), sq2: late(36, 8), sub: '@brass o4 v108 | [r2r8!a8r4]2 | r2r8!f8r4 | r2r8!g8r4 | r2r8!b-8r4 | r2r8!a8r4 | r2r8!g8r4 | l8 !er!er!g!g!a!a | [r2r8!a8r4]2 | r2r8!f8r4 | r2r8!g8r4 | r2r8!b-8r4 | r2r8!f8r4 | r2r8!e8r4 | l8 !e!e!g!g!a!a>!c+!c+ |', dr: beat(16, dr1, { '-16': hit(dr1), '-9': rollD, '-8': hit(dr1), '-1': rollD }) },
      B: { bars: 8, lead: '@brass o5 v115 ' + dB, bass: bass(dBc, '1.1.1.1.1.1.1.1.'), ...pad(dBc, 112), sq1: arp(dBc, '0123432101234321', { v: 102 }), sq2: late(36, 8), dr: beat(8, dr2, { '-8': hit(dr2), '-1': rollD }) },
      X: { bars: 16, lead: '@brass o5 v117 ' + dX, bass: bass(dXc, ['1.181.811.181.81', '1.181.811.185.8A']), ...pad(dXc, 113), sq1: arp(dXc, ['0123213201232132', '0123213213213231'], { v: 103 }), sq2: late(36, 8), dr: beat(16, dr3, { '-16': hit(dr3), '-9': rollD, '-8': hit(dr3), '-2': hit(dr3), '-1': rollD }) },
      R: { bars: 8, bass: rf(riffD + riffD + riffD + riffD + '|'), lead: '@dist o4 v112 | r1 | r1 | a8>d8r8e8r8d8r8f8 | r1 | <a8>d8r8e8r8d8r8a8 | r1 | b-8a8g8e8c+8e8g8b-8 | a2.r4 |', ...pad(chords('Dm Dm Dm Dm Dm Dm A7 A7'), 104), dr: beat(8, { bd: 'x.xx..x.x..x..x.', hh: "o...o...o...o..." }, { '-8': { bd: 'x.xx..x.x..x..x.', cy: 'x...............' }, '-4': dr1, '-3': dr1, '-2': dr1, '-1': rollD }) },
    },
  };
  { const S = battle.sections, sc = minor('D'); S.X.sub = under(read(dX, 5, 117), dXc, major('F'), 9).map(n => ({ ...n, p: 'horn' }));
    S.A2 = { ...S.A, sub: under(read(d1, 4, 115), dA, sc, 7).map(x => ({ ...x, p: 'dist' })), sq3: 'o5 v112 | d2<a2> | d2c+2 | d2f2 | e2g2 | g2b-2 | a2f2 | g2b-2 | a4g4e4c+4 | d2<a2> | d2f2 | d2f2 | e2g2 | g2d2 | f2d2 | e2g2 | a4g4e4c+4 |', dr: beat(16, dr3, { '-16': hit(dr3), '-9': rollD, '-8': hit(dr3), '-1': rollD }) };
    S.X2 = { ...S.X, sq3: 'o4 v113 | a2f2 | g2e2 | f2a2 | b-2f2 | b-2g2 | a2f2 | d2f2 | g2e4g4 | a2f2 | g2e2 | f2a2 | b-2f2 | b-2g2 | e2g2 | f2d2 | r1 |' }; S.R2 = { ...S.R, lead: '@dist o4 v112 | a8>d8r8e8r8d8r8f8 | r1 | <a8>d8r8e8r8d8r8a8 | r1 | d8g8r8a8r8g8r8b-8 | r1 | >c+8<b-8a8g8e8g8b-8>c+8 | e2.r4 |', ...pad(chords('Dm Dm Dm Dm Gm Gm A7 A7'), 104), bass: rf(riffD + riffD + '| g8g16g16r8g8a-8r16g16r8g8 | g8g16g16r8g8b-8r16a-16r8f8 | a8a16a16r8a8b-8r16a16r8a8 | a8a16a16r8>c+8e8c+8<a8<a8 |') }; }

  const out = { ideaA, ideaA0, ideaB, ideaC, battle };
  if (typeof module !== 'undefined') module.exports = out; else Object.assign(root.MusicSongs, out);
})(globalThis);
