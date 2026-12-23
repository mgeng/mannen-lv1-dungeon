// 階の地図を種から作る。同じ種なら、いつも同じ迷路になる（迎えに行き直しても道が変わらない）。
(function (root) {
  'use strict';
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const dice = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // nx×ny の部屋を通路でつなぐ。loops は回り道の数。
  // look.branch：枝分かれの多さ（0なら一筆書きに近い）
  // look：{ lamp:何マスに1つ灯りを置くか, sign:札を出すか, pit:縦穴に面した壁の割合 }
  function build(seed, nx, ny, loops, look = {}) {
    const r = dice(seed), w = nx * 2 + 1, h = ny * 2 + 1, g = new Uint8Array(w * h).fill(1), id = (x, y) => y * w + x;
    const room = (x, y) => id(x * 2 + 1, y * 2 + 1), done = new Set(), sx = 0, sy = ny - 1; // 入口は左下
    const near = (x, y) => DIR.map(([a, b]) => [x + a, y + b, a, b]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < ny);
    const open = (x, y, a, b) => { g[id(x * 2 + 1 + a, y * 2 + 1 + b)] = 0; };
    done.add(room(sx, sy)); g[room(sx, sy)] = 0;
    const first = near(sx, sy)[Math.floor(r() * near(sx, sy).length)]; open(sx, sy, first[2], first[3]);
    const st = [[first[0], first[1]]]; done.add(room(first[0], first[1])); g[room(first[0], first[1])] = 0;
    while (st.length) {
      const at = look.branch && r() < look.branch ? Math.floor(r() * st.length) : st.length - 1, [x, y] = st[at], c = near(x, y).filter(([a, b]) => !done.has(room(a, b)));
      if (!c.length) { st.splice(at, 1); continue; }
      const [a, b, dx, dy] = c[Math.floor(r() * c.length)]; open(x, y, dx, dy); g[room(a, b)] = 0; done.add(room(a, b)); st.push([a, b]);
    }
    for (let i = 0, n = 0; n < loops && i < 90; i++) { // 入口の部屋には回り道を付けない
      const x = Math.floor(r() * nx), y = Math.floor(r() * ny), c = near(x, y), [a, b, dx, dy] = c[Math.floor(r() * c.length)];
      if ((x === sx && y === sy) || (a === sx && b === sy) || !g[id(x * 2 + 1 + dx, y * 2 + 1 + dy)]) continue;
      open(x, y, dx, dy); n++;
    }
    const L = { w, h, g, start: room(sx, sy), solid: (x, y) => x < 0 || y < 0 || x >= w || y >= h || g[y * w + x] === 1 };
    L.exits = c => DIR.map(([a, b]) => c + a + b * w).filter(n => !g[n]);
    L.dist = from => { const d = new Int16Array(w * h).fill(-1), q = [from]; d[from] = 0; for (const c of q) for (const n of L.exits(c)) if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); } return d; };
    L.path = (a, b) => { const d = L.dist(b), out = [a]; let c = a; while (c !== b) { c = L.exits(c).find(n => d[n] === d[c] - 1); out.push(c); } return out; };
    const d = L.dist(L.start), rooms = [...done].filter(c => c !== L.start).sort((a, b) => d[b] - d[a]), far = d[rooms[0]];
    const ends = rooms.filter(c => L.exits(c).length === 1 && d[c] >= Math.min(16, far * 0.55) && d[c] <= Math.max(26, far * 0.6));
    L.goal = ends.length ? ends[Math.floor(r() * ends.length)] : rooms[0];

    // 壁に付けるもの。face は マス*4+向き → 模様の番号
    const cells = []; for (let i = 0; i < g.length; i++) if (!g[i]) cells.push(i);
    L.face = new Uint8Array(w * h * 4); L.lamps = [];
    const walls = c => DIR.map((v, k) => [v, k]).filter(([[a, b]]) => g[c + a + b * w]);
    let since = 9;
    for (const c of L.path(L.start, L.goal).concat(cells.filter(() => r() < 0.6))) {
      const v = walls(c).filter(([, k]) => !L.face[c * 4 + k]); if (!v.length || L.lamps.some(l => l.c === c)) continue;
      const [[a, b], k] = v[Math.floor(r() * v.length)];
      if (look.lamp && ++since >= look.lamp) { since = 0; L.face[c * 4 + k] = 1; L.lamps.push({ c, x: c % w + 0.5 + a * 0.44, y: (c / w | 0) + 0.5 + b * 0.44 }); }
      else if (look.sign && r() < 0.12) L.face[c * 4 + k] = 2;
      else if (look.pit && r() < look.pit) L.face[c * 4 + k] = 6;
    }
    const ex = L.exits(L.start)[0]; for (const [, k] of walls(L.start)) if (L.start + DIR[k][0] + DIR[k][1] * w === L.start * 2 - ex) L.face[L.start * 4 + k] = 7; // 後ろの壁が階段
    return L;
  }
  // 迎えに行く相手が、壁に残した印
  function chalk(L, seed, kind) {
    const r = dice(seed ^ 77), p = L.path(L.start, L.goal), out = new Set();
    for (const back of [2, 6]) {
      const c = p[p.length - 1 - back]; if (!c || c === L.start) continue;
      const v = DIR.map((_, k) => k).filter(k => L.g[c + DIR[k][0] + DIR[k][1] * L.w]);
      if (v.length) { L.face[c * 4 + v[Math.floor(r() * v.length)]] = kind; out.add(c); }
    }
    return out;
  }
  // マスの列 P の上を歩く。s の整数部がマス、小数部がその中の位置。角は丸く曲がる
  function at(P, s, w) {
    const i = Math.max(1, Math.min(P.length - 1, Math.floor(s))), t = Math.max(0, Math.min(1, s - i)), c = P[i], x = c % w + 0.5, y = (c / w | 0) + 0.5;
    const v = d => [d === 1 ? 1 : d === -1 ? -1 : 0, d === w ? 1 : d === -w ? -1 : 0];
    const a = v(c - P[i - 1]), b = i + 1 < P.length ? v(P[i + 1] - c) : a, A = Math.atan2(a[1], a[0]);
    if (a[0] === b[0] && a[1] === b[1]) return { x: x + a[0] * (t - 0.5), y: y + a[1] * (t - 0.5), a: A };
    const side = a[0] * b[1] - a[1] * b[0], cx = x - a[0] * 0.5 + b[0] * 0.5, cy = y - a[1] * 0.5 + b[1] * 0.5; // side：右へ曲がるなら1
    const q = A - side * Math.PI / 2 + side * t * Math.PI / 2;
    return { x: cx + Math.cos(q) * 0.5, y: cy + Math.sin(q) * 0.5, a: A + side * t * Math.PI / 2 };
  }
  root.Maze = { build, chalk, at, dice, DIR };
})(typeof window === 'undefined' ? globalThis : window);
