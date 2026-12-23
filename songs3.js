// 思い出の曲。迷宮の曲（案1）の出だしの旋律を、オルゴールの速さと音色にしたもの。
// 始まりの話で子守唄のように鳴り、「迎えに行く」を押すと、同じ旋律が行進曲になって返ってくる。
(function (root) {
  'use strict';
  if (typeof module !== 'undefined') require('./songs.js');
  const { P } = root.MusicKit, B = 192;
  // 一小節ごとの和音（低音、上の三つ）
  const CH = { D: [38, 62, 66, 69], G: [43, 59, 62, 67], Bm: [35, 62, 66, 71], A: [33, 61, 64, 69], 'D/F#': [42, 62, 66, 69], Em: [40, 59, 64, 67], Gm: [43, 58, 62, 67], 'D/A': [33, 62, 66, 69], A7: [33, 61, 64, 67] };
  const back = s => { const out = { bass: [], box: [], pad1: [], pad2: [], pad3: [] }; let t = 0; for (const x of s.split(' ')) { const [n, k = 1] = x.split('*'), d = B * k, c = CH[n]; out.bass.push({ t, d: d - 6, n: c[0], v: 100 }); for (let q = 0; q < d / 24; q++) out.box.push({ t: t + q * 24, d: 23, n: [c[1], c[2], c[3], c[2]][q % 4] + 12, v: q % 4 ? 92 : 97 }); for (let i = 1; i < 4; i++) out['pad' + i].push({ t, d: d - 2, n: c[i], v: 98 }); t += d; } return out; };
  const M1 = '| a8>d8e4.d8f+4 | e4.f+8g2 | <a8>d8e4.d8a4 | g4.f+8e2 | d8e8f+4.e8b4 | a4.g8f+2 | g8f+8e4.d8f+4 | e2.r4 |', M2 = '| <a8>d8e4.d8f+4 | e4.f+8g2 | <a8>d8e4.d8a4 | g4.f+8e2 | d8e8f+4.e8b4 | b-4.a8g2 | f+4a4g8e8c+4 | d2.r4 |';
  const omoide = {
    id: 'omoide', name: '思い出', bpm: 84, db: 5, echo: { ticks: 36, fb: 0.34, wet: 0.5, hz: 3600 }, patches: P,
    tracks: [
      { id: 'lead', type: 'fm', p: 'bell', o: 5, v: 114, db: -4, pan: 0.05, echo: 0.4 }, { id: 'sub', type: 'fm', p: 'flute', o: 4, v: 104, db: -11, pan: -0.3, echo: 0.3 },
      { id: 'box', type: 'fm', p: 'bell', v: 95, db: -13, pan: 0.4, echo: 0.35 }, { id: 'bass', type: 'fm', p: 'deep', v: 100, db: -8 },
      { id: 'pad1', type: 'fm', p: 'air', db: -17, pan: -0.5, echo: 0.2 }, { id: 'pad2', type: 'fm', p: 'air', db: -17, echo: 0.2 }, { id: 'pad3', type: 'fm', p: 'air', db: -17, pan: 0.5, echo: 0.2 }],
    order: ['*', 'A', 'B'],
    sections: {
      A: { bars: 8, lead: M1, ...back('D G Bm A G D/F# Em A') },
      B: { bars: 8, lead: M2, sub: '| f+2a2 | b2g2 | f+2b2 | e2c+2 | d2g2 | b-2g2 | a2e2 | f+2.r4 |', ...back('D G Bm A G Gm D/A*0.5 A7*0.5 D') },
    },
  };
  if (typeof module !== 'undefined') module.exports = { omoide }; else root.MusicSongs.omoide = omoide;
})(globalThis);
