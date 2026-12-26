// 絵: キャラクターの骨格描画、立ち絵、敵、背景。すべてcanvasに手続き描画する。
const TAU = Math.PI * 2, OUT = '#14201f';
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);

// ポーズ: [前傾,腰の沈み, 前腿,前膝, 後腿,後膝, 前肩,前肘, 後肩,後肘, 武器角(0=下,π/2=前,π=上)]
const POSE = {
  idle:  [.06, 2, .3, -.3, -.28, -.2, .45, .75, -.25, .7, 2.5],
  ready: [.2, 5, .6, -.6, -.45, -.35, .8, .7, -.4, 1.1, 2.0],
  wind:  [-.18, 5, .5, -.7, -.5, -.3, 2.7, .5, .6, .8, 3.9],
  slash: [.42, 8, .95, -.6, -.75, -.15, 1.0, .1, -.9, .4, 1.1],
  thrust:[.5, 9, 1.05, -.7, -.85, -.05, 1.45, .05, -1.1, .3, 1.57],
  rise:  [-.2, -2, .5, -.3, -.5, -.6, 2.6, .1, -.6, .3, 2.8],
  cast:  [-.08, 1, .25, -.2, -.3, -.2, 1.75, .1, 1.3, .3, 3.0],
  guard: [-.12, 7, .55, -.7, -.5, -.4, 1.3, 1.4, 1.0, 1.4, 2.9],
  hurt:  [-.45, 6, .5, -.4, -.1, -.6, -.5, .5, -.9, .4, .8],
  down:  [.75, 22, 1.5, -1.5, .25, -1.75, .7, .3, .5, .5, 1.2],
  jump:  [.12, -4, .95, -1.3, -.3, -.9, 1.2, .6, -.9, .7, 2.2],
  fall:  [.04, -2, .5, -.6, -.5, -.7, 1.9, .5, -1.6, .5, 2.6],
  win:   [-.08, 0, .15, -.1, -.18, -.08, 2.9, .1, -.3, 1.0, 3.14],
};
function runPose(ph) {
  const s = Math.sin(ph), c = Math.cos(ph);
  return [.3, 3 + Math.abs(c) * 3, s * .95, -.35 - Math.max(0, c) * 1.0, -s * .95, -.35 - Math.max(0, -c) * 1.0,
    -s * .8, .9, s * .8, .9, 1.0];
}

const CH = {
  isel: { name: 'イゼル', skin: '#f6d9c4', hair: '#b4532f', hairD: '#7d3220', eye: '#2f8f8a', main: '#f3ece0', mainD: '#bfc6bf', sub: '#1f6d70', leg: '#e6ded0', cape: null, weapon: 'staff', style: 'braid' },
  gald: { name: 'ガルド', skin: '#dcae8c', hair: '#a9aaa3', hairD: '#6c716e', eye: '#6b5136', main: '#5a686b', mainD: '#36444a', sub: '#8c2f36', leg: '#3b4a4f', cape: '#8c2f36', weapon: 'great', style: 'old' },
  nephi: { name: 'ネフィ', skin: '#efc7a8', hair: '#26282f', hairD: '#121419', eye: '#c98a1b', main: '#6d4637', mainD: '#472b25', sub: '#dba632', leg: '#2c3238', cape: null, weapon: 'dagger', style: 'bob' },
  ort: { name: 'オルト', skin: '#f8e0cd', hair: '#e7c774', hairD: '#b08a3c', eye: '#4a66b8', main: '#3c4f86', mainD: '#28355f', sub: '#e9e2cf', leg: '#2a3047', cape: null, weapon: 'orb', style: 'fluffy' },
  armor: { name: '虚ろの甲冑', skin: '#101a1b', hair: '#000', hairD: '#000', eye: '#ff7a4d', main: '#43565a', mainD: '#26363a', sub: '#1b2a2d', leg: '#2d3d41', cape: '#26363a', weapon: 'axe', style: 'helm' },
};

function path(g, pts, fill, stroke = OUT, lw = 2) {
  g.beginPath(); pts.forEach((p, i) => p.length > 2 ? g.quadraticCurveTo(...p) : i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath();
  if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = 'round'; g.stroke(); }
  if (fill) { g.fillStyle = fill; g.fill(); }
}
function limb(g, x, y, a, l1, b, l2, w, col, end) {
  const x1 = x + Math.sin(a) * l1, y1 = y + Math.cos(a) * l1, x2 = x1 + Math.sin(a + b) * l2, y2 = y1 + Math.cos(a + b) * l2;
  g.lineCap = g.lineJoin = 'round';
  for (const [c, d] of [[OUT, 2.4], [col, 0]]) {
    g.strokeStyle = c;
    g.lineWidth = w + d; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke();
    g.lineWidth = w * .82 + d; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  if (end) { g.strokeStyle = end; g.lineWidth = w * .86; g.beginPath(); g.moveTo(lerp(x1, x2, .55), lerp(y1, y2, .55)); g.lineTo(x2, y2); g.stroke(); }
  return [x2, y2];
}
function weapon(g, kind, x, y, a, t) {
  g.save(); g.translate(x, y); g.rotate(-a); // +y が刃先
  if (kind === 'staff') {
    g.lineCap = 'round'; g.strokeStyle = OUT; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -34); g.lineTo(0, 38); g.stroke();
    g.strokeStyle = '#d9b36a'; g.lineWidth = 2.6; g.stroke();
    path(g, [[-5, 36], [-10, 48, 0, 68], [10, 48, 5, 36]], '#eef4ef'); path(g, [[0, 38], [0, 64], [7, 48, 4, 38]], '#a9c6c4', null);
    g.save(); g.translate(0, 34); g.rotate(a + Math.sin(t * 5) * .25); path(g, [[-3, 2], [-3, 9, -7, 13], [7, 13], [3, 9, 3, 2]], '#e2a83e', OUT, 1.5); g.restore();
  } else if (kind === 'great') {
    path(g, [[-6, 8], [-6, 64], [0, 76], [6, 64], [6, 8]], '#cfd8d6'); path(g, [[0, 8], [0, 75], [6, 64], [6, 8]], '#8b9c9d', null);
    path(g, [[-12, 4], [12, 4], [12, 9], [-12, 9]], '#c8963e'); g.strokeStyle = '#4b2b25'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 4); g.stroke();
  } else if (kind === 'dagger') {
    path(g, [[-3, 3], [-4, 18, 1, 28], [4, 14, 3, 3]], '#e8eeea', OUT, 1.6); path(g, [[-5, 0], [5, 0], [5, 3], [-5, 3]], '#dba632', OUT, 1.2);
  } else if (kind === 'axe') {
    g.strokeStyle = OUT; g.lineWidth = 6; g.beginPath(); g.moveTo(0, -26); g.lineTo(0, 44); g.stroke(); g.strokeStyle = '#5b4a3f'; g.lineWidth = 3; g.stroke();
    path(g, [[-3, 24], [-26, 20, -24, 46], [-10, 42, -3, 44]], '#7f9294'); path(g, [[3, 24], [16, 28, 14, 40], [8, 40, 3, 42]], '#5f7275');
  }
  g.restore();
}
function headSide(g, c, t, wind) {
  const s = Math.sin(t * 2.2) * 2 - wind * 5, st = c.style;
  if (st === 'helm') {
    path(g, [[-9, 9], [-13, -8, -2, -13], [11, -13, 11, 0], [10, 10], [2, 12]], c.main); path(g, [[-9, 9], [-13, -8, -2, -13], [-4, 0, 2, 12]], c.mainD, null);
    g.fillStyle = '#0a1213'; g.fillRect(1, -4, 11, 4); g.fillStyle = c.eye; g.fillRect(6, -3.4, 4, 2.6);
    path(g, [[-2, -13], [-14, -24, -24 + s, -12], [-14, -14, -6, -8]], '#8c2f36', OUT, 1.6); return;
  }
  // 後ろ髪
  if (st === 'braid') {
    path(g, [[-3, -11], [-15, -8, -11, 8], [-6, 10, -2, 8]], c.hairD);
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { const k = i / 6, x = -10 - k * 6 + s * k * 1.6, y = 7 + k * 32 - Math.abs(wind) * k * 12; g.fillStyle = OUT; g.beginPath(); g.ellipse(x, y, 5.6 - k * 2, 4.8, .5, 0, TAU); g.fill(); g.fillStyle = i % 2 ? c.hair : c.hairD; g.beginPath(); g.ellipse(x, y, 4.4 - k * 2, 3.6, .5, 0, TAU); g.fill(); }
  }
  if (st === 'fluffy') path(g, [[0, -14], [-17, -13, -14, 0], [-17, 6, -10, 11], [-2, 10]], c.hairD);
  if (st === 'bob') path(g, [[0, -13], [-15, -11, -13, 8], [-8, 13, -2, 9]], c.hairD);
  if (st === 'old') path(g, [[0, -12], [-15, -9, -12, 7], [-15 + s * .5, 13], [-4, 9]], c.hairD);
  // 顔
  path(g, [[-7, -6], [4, -13, 9, -4], [10.5, 1], [9, 6], [6, 10, 1, 9], [-7, 6, -7, -6]], c.skin, OUT, 1.8);
  g.fillStyle = 'rgba(120,50,40,.22)'; g.beginPath(); g.ellipse(-3, 6, 5, 4, .4, 0, TAU); g.fill();
  if (st === 'old') path(g, [[-3, 3], [2, 6], [9.5, 4], [10, 13, 3, 14], [-4, 11, -3, 3]], c.hair, OUT, 1.4);
  const blink = (t % 3.7) < .1;
  g.fillStyle = blink ? OUT : c.eye; g.beginPath(); g.ellipse(5.6, -.4, 1.7, blink ? .4 : 2.9, 0, 0, TAU); g.fill();
  if (!blink) { g.fillStyle = OUT; g.fillRect(3.6, -3.7, 4.4, 1.3); g.fillStyle = '#fff'; g.fillRect(5.6, -1.6, 1.1, 1.2); }
  // 前髪
  if (st === 'old') path(g, [[-8, 0], [-13, -14, 2, -15], [11, -14, 9, -6], [3, -9, -3, -4], [-5, 0]], c.hair, OUT, 1.6);
  else if (st === 'bob') path(g, [[-7, 11], [-17, -13, 1, -16], [13, -14, 10, -3], [7, -5], [3, -4], [0, -5], [-1, 10]], c.hair, OUT, 1.6);
  else if (st === 'fluffy') path(g, [[-8, 6], [-13, 1], [-15, -6], [-13, -16, -2, -17], [10, -20, 12, -7], [10, -2], [7, -6], [4, -1], [0, -6], [-3, 3]], c.hair, OUT, 1.6);
  else path(g, [[-6, 8], [-14, -13, 0, -15], [11, -15, 10, -3], [6, -8], [3, -3], [0, -8], [-3, 4]], c.hair, OUT, 1.6);
  g.strokeStyle = 'rgba(255,240,215,.5)'; g.lineWidth = 1.8; g.beginPath(); g.arc(-1, -3, 9.5, -2.2, -1.2); g.stroke();
  if (st === 'braid') { path(g, [[-6, -11], [-14, -19, -17, -8], [-10, -9]], '#f3ece0', OUT, 1.3); path(g, [[-6, -11], [-16, -4, -15 + s, 2], [-8, -4]], '#cfd6d0', OUT, 1.3); }
}
// 全身。足元が原点、身長はおよそ100。
function fig(g, c, p, t, wind = 0) {
  const hx = 0, hy = -46 + p[1], sx = hx + Math.sin(p[0]) * 24, sy = hy - Math.cos(p[0]) * 24, st = c.style, big = st === 'old' || st === 'helm';
  const sw = Math.sin(t * 2.6) * 2 - wind * 9;
  if (c.cape) { path(g, [[sx - 3, sy - 3], [sx - 20 + sw * .5, hy, sx - 24 + sw * 1.6, hy + 36 - Math.abs(wind) * 14], [hx - 6 + sw, hy + 34], [hx + 3, hy - 6]], c.cape); path(g, [[sx - 3, sy], [hx - 8 + sw * .4, hy, hx - 10 + sw, hy + 33], [hx + 3, hy - 6]], 'rgba(10,20,24,.3)', null); }
  const bh = limb(g, sx - 2, sy + 3, p[8], 14, p[9], 14, big ? 8 : 5.5, big ? c.mainD : c.mainD, st === 'braid' ? c.sub : c.skin);
  if (c.weapon === 'dagger') weapon(g, 'dagger', bh[0], bh[1], p[8] + p[9] + .4, t);
  const boot = big ? c.mainD : st === 'braid' ? '#8a5a3a' : c.mainD;
  limb(g, hx - 2.5, hy, p[4], 23, p[5], 23, big ? 9.5 : 7, c.leg, boot); limb(g, hx + 2.5, hy, p[2], 23, p[3], 23, big ? 10 : 7.4, c.leg, boot);
  const w = big ? 12 : 8.5, lean = p[0];
  g.save(); g.translate(hx, hy); g.rotate(lean);
  if (st === 'braid') { path(g, [[-7, -3], [-14 + sw, 8, -18 + sw * 1.5, 24], [-4, 29 + sw * .2, 13 + sw * .4, 23], [11, 6, 7, -3]], c.main); path(g, [[-1, -3], [-2, 12, -4 + sw, 30], [6 + sw * .4, 30], [6, 8, 5, -3]], c.sub, OUT, 1.4); path(g, [[-7, -3], [-14 + sw, 8, -18 + sw * 1.5, 24], [-10 + sw, 26], [-6, 8, -3, -3]], c.mainD, null); }
  if (st === 'fluffy') { path(g, [[-8, -3], [-13 + sw, 14, -16 + sw * 1.5, 34], [-2 + sw * .5, 36], [2, 8], [8 + sw * .3, 34], [13, 30], [11, 8, 8, -3]], c.main); path(g, [[-8, -3], [-13 + sw, 14, -16 + sw * 1.5, 34], [-9 + sw, 35], [-6, 10, -3, -3]], c.mainD, null); }
  path(g, [[-w, -24], [-w * .8, -12, -w * .85, 1], [w * .85, 1], [w * 1.15, -13, w * .9, -25]], c.main);
  path(g, [[-w, -24], [-w * .8, -12, -w * .85, 1], [-1, 1], [-3, -12, -w * .3, -25]], c.mainD, null);
  path(g, [[-w * .9, -3], [w * .9, -3], [w * .9, 2], [-w * .9, 2]], c.sub, OUT, 1.4);
  if (st === 'braid') path(g, [[-7, -24], [0, -14], [8, -24], [4, -26], [-4, -26]], c.sub, OUT, 1.3);
  if (st === 'bob') { path(g, [[-9, -28], [0, -21, 10, -27], [9, -20], [0, -16, -9, -21]], c.sub, OUT, 1.5); path(g, [[-7, -26], [-18, -24 + sw * .3, -32 + sw * 1.4, -16 + sw], [-22 + sw, -14, -8, -19]], c.sub, OUT, 1.5); }
  if (st === 'fluffy') path(g, [[-6, -25], [1, -10], [8, -25], [2, -27]], c.sub, OUT, 1.3);
  if (st === 'old') path(g, [[-4, -22], [3, -8], [9, -22]], '#8a989a', OUT, 1.2);
  g.restore();
  g.save(); g.translate(sx + Math.sin(lean) * 12, sy - Math.cos(lean) * 12 - 1); g.rotate(lean * .4); if (big) g.scale(.95, .95); headSide(g, c, t, wind); g.restore();
  if (c.weapon !== 'dagger' && c.weapon !== 'orb') { const a = p[6], b = a + p[7]; weapon(g, c.weapon, sx + 1 + Math.sin(a) * 14 + Math.sin(b) * 14, sy + 3 + Math.cos(a) * 14 + Math.cos(b) * 14, p[10], t); }
  const fh = limb(g, sx + 1, sy + 3, p[6], 14, p[7], 14, big ? 8.5 : 5.8, big ? c.main : st === 'braid' ? c.main : c.main, st === 'braid' ? c.sub : big ? c.mainD : c.skin);
  if (big) { g.fillStyle = OUT; g.beginPath(); g.ellipse(sx, sy + 3, 9.5, 8, 0, 0, TAU); g.fill(); g.fillStyle = c.main; g.beginPath(); g.ellipse(sx, sy + 3, 8, 6.5, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,225,190,.35)'; g.beginPath(); g.ellipse(sx + 2, sy, 4.5, 2.4, .3, 0, TAU); g.fill(); }
  if (c.weapon === 'dagger') weapon(g, 'dagger', fh[0], fh[1], p[6] + p[7], t);
  if (c.weapon === 'orb') { const x = fh[0] + 9, y = fh[1] - 9 + Math.sin(t * 3) * 2; glow(g, x, y, 24, '#9fd8ff', .8); g.fillStyle = '#eaf8ff'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.strokeStyle = '#e2b95a'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, 10, 3.4, t * 1.5, 0, TAU); g.stroke(); }
}

// ---- ドット絵 ----
// 1コマ w×h、足元の基準点 (ox, oy)、頭から足まで tall ドット。anim は姿勢名ごとのコマ番号。
// 技の溜めは 'wind:技の姿勢名'。当たりは技の姿勢に入った瞬間に出るので、溜めの最後までに振りかぶりを終える。
// reach は技を出すときに相手から離れる距離（武器の長さに合わせる）。stride は探索で走り1周に進む距離。
const PARTY = { idle: [0, 1, 2, 3], ready: [4, 5, 6, 7], run: [8, 9, 10, 11, 12, 13], jump: [14], guard: [15], hurt: [16], down: [17], win: [18, 19], cast: [20, 21] };
const ENEMY = { ready: [0, 1, 2, 3], walk: [0, 1, 2, 3], wind: [4, 5], slash: [6, 7], hurt: [8] };
const SPRITES = {
  isel: { src: 'assets/sprites/isel.png', w: 128, h: 88, cols: 4, ox: 48, oy: 80, tall: 64, stride: 120,
    reach: { thrust: 120, rise: 104, slash: 108 },
    anim: { idle: [0, 1, 2, 3], run: [4, 5, 6, 7, 8, 9], bell: [10, 11, 12], cast: [33, 34], ready: [16, 17, 18, 19],
      wind: [13], 'wind:thrust': [13], thrust: [14, 14, 15], 'wind:rise': [20], rise: [21, 22], 'wind:slash': [23, 24], slash: [25],
      guard: [26], hurt: [27], down: [28], jump: [29], fall: [30], win: [31, 32] } },
  // 画像が読み込めない場合は従来の絵で描く
  gald: { src: 'assets/sprites/gald.png', w: 176, h: 128, cols: 4, ox: 64, oy: 112, tall: 64, reach: { slash: 112, rise: 96 },
    anim: { ...PARTY, 'wind:slash': [22, 23], slash: [24, 25], 'wind:rise': [26, 27], rise: [28, 29], thrust: [30, 31] } },
  nephi: { src: 'assets/sprites/nephi.png', w: 128, h: 88, cols: 4, ox: 48, oy: 80, tall: 64, reach: { thrust: 86, rise: 72, slash: 80 },
    anim: { ...PARTY, 'wind:thrust': [22], thrust: [23, 24, 25], 'wind:rise': [26], rise: [27, 28, 29], 'wind:slash': [30], slash: [31, 32, 33] } },
  ort: { src: 'assets/sprites/ort.png', w: 128, h: 88, cols: 4, ox: 48, oy: 80, tall: 64,
    anim: { ...PARTY, 'wind:cast': [22, 23] } },
  armor: { src: 'assets/sprites/armor.png', w: 160, h: 112, cols: 4, ox: 64, oy: 104, tall: 64, reach: { slash: 108 }, anim: { ...ENEMY, hurt: [8], walk: [9, 10, 11, 12, 13, 14] }, fps: { walk: 7 } },
  wraith: { src: 'assets/sprites/wraith.png', w: 128, h: 88, cols: 4, ox: 48, oy: 80, tall: 64, reach: { slash: 82 }, anim: ENEMY },
  crow: { src: 'assets/sprites/crow.png', w: 96, h: 96, cols: 4, ox: 48, oy: 72, tall: 64, reach: { slash: 70 }, anim: ENEMY, fps: { ready: 9, walk: 9 } },
  priest: { src: 'assets/sprites/priest.png', w: 224, h: 208, cols: 4, ox: 112, oy: 192, tall: 64, anim: ENEMY },
  // 星見の塔の敵。画像が届くまでは従来の絵で描く
  lamp: { src: 'assets/sprites/lamp.png', w: 96, h: 96, cols: 4, ox: 48, oy: 80, tall: 64, anim: ENEMY },
  scribe: { src: 'assets/sprites/scribe.png', w: 128, h: 96, cols: 4, ox: 48, oy: 88, tall: 64, anim: ENEMY },
  owl: { src: 'assets/sprites/owl.png', w: 256, h: 208, cols: 4, ox: 128, oy: 192, tall: 64, anim: ENEMY },
};
let pixel = false;
// 1枚でも読めれば使う。読めなかったものは従来の絵で描く
function loadSprites() { return Promise.any(Object.values(SPRITES).map(s => { if (!s.img) { s.img = new Image(); s.img.src = s.src; } return s.img.decode().catch(e => { s.img = null; throw e; }); })); }
const spriteOf = id => { const s = pixel && SPRITES[id]; return s && s.img && s.img.complete && s.img.naturalWidth ? s : null; };
// 人物を描く。ドット絵があればそれを、なければ従来の絵を使う。k は 0〜1 の進み具合（省略時は時刻で繰り返す）
function actor(g, id, pose, cur, t, wind = 0, k) { if (!sprite(g, id, pose, t, k)) fig(g, CH[id], cur, t, wind); }
function sprite(g, id, pose, t, k) {
  const s = spriteOf(id); if (!s || !s.anim[pose]) return false;
  const a = s.anim[pose], i = a[k == null ? Math.floor(t * (pose === 'run' ? 14 : s.fps?.[pose] ?? 3)) % a.length : Math.min(a.length - 1, Math.floor(k * a.length))];
  // ドットの大きさがそろうよう、画面の画素に対して整数倍で描く
  const m = g.getTransform(), n = Math.max(1, Math.round(Math.abs(m.d) * 100 / s.tall)), dir = m.a < 0 ? -1 : 1;
  g.save(); g.imageSmoothingEnabled = false;
  g.setTransform(dir * n, 0, 0, n, Math.round(m.e), Math.round(m.f));
  g.drawImage(s.img, i % s.cols * s.w, Math.floor(i / s.cols) * s.h, s.w, s.h, -s.ox, -s.oy, s.w, s.h); g.restore(); return true;
}

// 光はあらかじめ描いた円を加算合成する
const glows = {};
function glow(g, x, y, r, col, a = 1) {
  let s = glows[col];
  if (!s) { s = glows[col] = document.createElement('canvas'); s.width = s.height = 128; const q = s.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(.35, col + '77'); gr.addColorStop(1, col + '00'); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); }
  const o = g.globalCompositeOperation, ga = g.globalAlpha; g.globalCompositeOperation = 'lighter'; g.globalAlpha = ga * clamp(a, 0, 1); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = o; g.globalAlpha = ga;
}

// 敵。右向きが正面。
function wraith(g, t, k = 0) {
  const s = Math.sin(t * 3) * 3, y = -14 + Math.sin(t * 2) * 4;
  g.save(); g.translate(0, y);
  path(g, [[-4, -72], [-30, -50, -26 + s, -4], [-20 + s, 8], [-14, -4], [-7 + s, 12], [0, -2], [8 + s, 10], [12, -4], [20 + s, 4], [26, -46, 6, -72]], '#2b4246');
  path(g, [[-4, -72], [-30, -50, -26 + s, -4], [-20 + s, 8], [-14, -4], [-12, -50, -2, -70]], '#1a2c30', null);
  path(g, [[-3, -66], [-9, -54, 1, -46], [15, -44, 15, -57], [10, -68, -3, -66]], '#081112', OUT, 1.5);
  glow(g, 10, -57, 13, '#ff8a5c'); g.fillStyle = '#ffe2c4'; g.fillRect(8, -59, 5, 3); g.fillRect(2, -58, 3, 3);
  const h = limb(g, 6, -40, 1.2 + k, 16, .3, 16, 6, '#34504f', '#b8b29c');
  for (let i = -1; i < 2; i++) { g.strokeStyle = '#d9d3bd'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(h[0], h[1]); g.quadraticCurveTo(h[0] + 8, h[1] + i * 5 - 2, h[0] + 12, h[1] + i * 6 + 5); g.stroke(); }
  g.restore();
}
function crow(g, t) {
  const f = Math.sin(t * 7), y = -26;
  g.save(); g.translate(0, y);
  path(g, [[-4, -4], [-20, -30 - f * 24, -46, -20 - f * 34], [-38, -10 - f * 16], [-40, 0 - f * 12], [-26, -2 - f * 4], [-22, 8], [-2, 8]], '#1b2b30');
  path(g, [[-16, 2], [-34, 8], [-40, 18], [-26, 16], [-8, 10]], '#16252a'); path(g, [[-18, 4], [-10, -14, 8, -11], [18, -2, 8, 9], [-6, 16, -18, 4]], '#2a3f44');
  path(g, [[4, -8], [8, -22, 20, -18], [38, -8], [20, -5], [14, 4, 6, 2]], '#e2dcc6'); g.strokeStyle = OUT; g.lineWidth = 1.4; g.beginPath(); g.moveTo(20, -11); g.lineTo(36, -8); g.stroke();
  g.fillStyle = '#0b1415'; g.beginPath(); g.arc(16, -13, 3.6, 0, TAU); g.fill(); glow(g, 16, -13, 9, '#ff8a5c');
  path(g, [[0, -6], [-6, -34 - f * 30, -30, -44 - f * 40], [-28, -30 - f * 24], [-34, -22 - f * 18], [-20, -16 - f * 8], [-18, 0], [-6, 4]], '#38525a');
  g.restore();
}
// ボス: 割れた鐘を頭に戴く司祭
function priest(g, t, k = 0, pose, step) {
  const s = Math.sin(t * 1.4) * 5, y = -12 + Math.sin(t * 1.1) * 6;
  g.save(); g.translate(0, y);
  glow(g, 0, -120, 150, '#e06a4a', .35);
  for (let i = 0; i < 7; i++) { const a = t * .4 + i * TAU / 7, x = Math.cos(a) * 96, yy = -120 + Math.sin(a) * 26; if (Math.sin(a) < 0) candle(g, x, yy, t + i); }
  if (!pose || !sprite(g, 'priest', pose, t, step)) {
  path(g, [[-20, -170], [-78, -110, -72 + s, -4], [-58 + s, 8], [-46, -6], [-32 + s, 14], [-16, -4], [0 + s, 14], [18, -4], [34 + s, 12], [46, -4], [62 + s, 4], [76, -110, 22, -170]], '#7d2a33', OUT, 3);
  path(g, [[-20, -170], [-78, -110, -72 + s, -4], [-58 + s, 8], [-46, -6], [-32 + s, 14], [-40, -90, -8, -168]], '#4f1a26', null);
  path(g, [[-8, -160], [-14, -70, -10 + s, 4], [18 + s, 4], [18, -70, 14, -160]], '#e9dcc0', OUT, 2); g.strokeStyle = '#c08a34'; g.lineWidth = 3;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(3 + s * i * .15, -124 + i * 30, 7, 0, TAU); g.stroke(); }
  for (const d of [-1, 1]) { const h = limb(g, d * 30, -146, d > 0 ? 1.1 + k : -.7 - k * .5, 40, d > 0 ? .7 : -.4, 42, 15, d > 0 ? '#93353c' : '#5d202b', '#d8cfb4'); for (let i = -2; i < 3; i++) { g.strokeStyle = '#d8cfb4'; g.lineWidth = 4; g.beginPath(); g.moveTo(...h); g.quadraticCurveTo(h[0] + d * 12, h[1] + i * 7, h[0] + d * 20, h[1] + i * 9 + 9); g.stroke(); } }
  g.save(); g.translate(2, -172); g.rotate(Math.sin(t * 1.1) * .08);
  g.fillStyle = '#0c1213'; g.beginPath(); g.ellipse(0, 12, 34, 9, 0, 0, TAU); g.fill(); glow(g, 6, 8, 34, '#ff8a5c'); g.fillStyle = '#ffe9cc'; g.beginPath(); g.ellipse(-6, 9, 3, 5, 0, 0, TAU); g.ellipse(15, 9, 3, 5, 0, 0, TAU); g.fill();
  path(g, [[-14, -62], [-26, -52, -27, -20], [-30, 0, -44, 10], [0, 0, 44, 10], [30, 0, 27, -20], [26, -52, 14, -62], [0, -70, -14, -62]], '#b8863a', OUT, 3);
  path(g, [[-14, -62], [-26, -52, -27, -20], [-30, 0, -44, 10], [-18, 4], [-14, -20, -4, -65]], '#7c5527', null); path(g, [[14, -58], [22, -44, 21, -20], [16, -20], [16, -44, 10, -60]], '#ebc988', null);
  g.strokeStyle = '#6b4620'; g.lineWidth = 2; g.beginPath(); g.moveTo(-27, -18); g.quadraticCurveTo(0, -26, 27, -18); g.stroke();
  g.strokeStyle = '#24140c'; g.lineWidth = 3; g.beginPath(); [[8, 4], [3, -10], [10, -22], [2, -36], [6, -46]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
  g.restore(); }
  for (let i = 0; i < 7; i++) { const a = t * .4 + i * TAU / 7, x = Math.cos(a) * 96, yy = -120 + Math.sin(a) * 26; if (Math.sin(a) >= 0) candle(g, x, yy, t + i); }
  g.restore();
}
function candle(g, x, y, t) { path(g, [[x - 4, y], [x - 4, y + 18], [x + 4, y + 18], [x + 4, y]], '#efe4c8', OUT, 1.5); glow(g, x, y - 6, 20 + Math.sin(t * 9) * 2, '#ffb56b'); g.fillStyle = '#fff2d2'; g.beginPath(); g.ellipse(x, y - 6, 2.4, 5, 0, 0, TAU); g.fill(); }

// 燈喰い: 口のある吊り灯籠
function lamp(g, t, k = 0) {
  const s = Math.sin(t * 2.4) * 4, o = 3 + Math.max(0, k) * 9;
  g.save(); g.translate(0, -30 + Math.sin(t * 3) * 4); g.rotate(s * .02); glow(g, 0, 0, 60, '#8fd0ff', .7);
  path(g, [[-5, -30], [0, -40, 5, -30]], null, '#c8a75a', 3); path(g, [[-20, -20], [0, -34], [20, -20]], '#3a4668'); path(g, [[-17, -20], [-22, 0, -14, 18], [14, 18], [22, 0, 17, -20]], '#6fa6cf'); path(g, [[-17, -20], [-22, 0, -14, 18], [-5, 18], [-10, 0, -7, -20]], '#48739c', null);
  path(g, [[-10, 6 - o], [4, 2 - o, 17, 6 - o], [16, 6 + o], [4, 10 + o, -9, 6 + o]], '#10182c', OUT, 1.5); g.fillStyle = '#f2f6ff'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-6 + i * 6, 6 - o); g.lineTo(-3 + i * 6, 11 - o); g.lineTo(i * 6, 6 - o); g.fill(); }
  g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(-1, -10, 3, 0, TAU); g.arc(10, -10, 3, 0, TAU); g.fill(); path(g, [[-16, 18], [16, 18], [11, 25], [-11, 25]], '#3a4668'); path(g, [[-3, 25], [-6 + s, 38, s, 46], [5 + s, 36, 4, 25]], '#c8a75a', OUT, 1.5); g.restore();
}
// 凍てた書記: 本を抱えた氷の亡霊
function scribe(g, t, k = 0) {
  const s = Math.sin(t * 2) * 3; g.save(); g.translate(0, -8 + Math.sin(t * 1.7) * 3);
  path(g, [[-5, -80], [-27, -56, -24 + s, 0], [-14, -5], [-6 + s, 8], [3, -4], [12 + s, 6], [22, -3], [24, -52, 8, -80]], '#50659b'); path(g, [[-5, -80], [-27, -56, -24 + s, 0], [-14, -5], [-12, -50, -2, -78]], '#33426f', null);
  path(g, [[-4, -72], [-10, -60, 0, -51], [14, -50, 15, -62], [10, -74, -4, -72]], '#dfe9f4', OUT, 1.5); g.fillStyle = '#12203c'; g.fillRect(2, -64, 4, 5); g.fillRect(10, -64, 3, 5);
  for (const d of [-1, 1]) path(g, [[d * 5, -78], [d * 12, -96], [d * 13, -75]], '#bfe4ff', OUT, 1.3);
  const h = limb(g, 6, -44, 1.3 + k * .9, 15, .4, 14, 6, '#5f76ad', '#dfe9f4'); path(g, [[h[0] - 4, h[1] - 9], [h[0] + 14, h[1] - 12], [h[0] + 16, h[1] + 6], [h[0] - 2, h[1] + 9]], '#efe6cf', OUT, 1.6); g.strokeStyle = '#7d6a4a'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(h[0], h[1] - 5 + i * 4); g.lineTo(h[0] + 11, h[1] - 7 + i * 4); } g.stroke(); glow(g, h[0] + 8, h[1] - 4, 26 + k * 18, '#9fd8ff', .7); g.restore();
}
// 星喰いの梟
function owl(g, t, k = 0) {
  const f = Math.sin(t * 2) * .12 + Math.max(0, k) * .5; g.save(); g.translate(0, -14 + Math.sin(t * 1.3) * 6); glow(g, 0, -110, 170, '#6a8cff', .4);
  for (const d of [-1, 1]) { g.save(); g.translate(d * 38, -140); g.rotate(-d * f); path(g, [[0, -10], [d * 70, -40, d * 82, 30], [d * 70, 26], [d * 66, 62], [d * 50, 52], [d * 42, 86], [d * 26, 70], [d * 10, 96], [-d * 8, 30]], '#27325f', OUT, 3); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#ffe9a8' : '#cfe0ff'; g.beginPath(); g.arc(d * (20 + i * 8), 4 + i * 9 % 40, 2.4, 0, TAU); g.fill(); } g.restore(); }
  path(g, [[-34, -170], [-62, -90, -34, -10], [0, 6, 34, -10], [62, -90, 34, -170]], '#3a4986', OUT, 3); path(g, [[-22, -120], [-34, -70, -18, -16], [0, -6, 18, -16], [34, -70, 22, -120]], '#c9d4ee', OUT, 2); g.strokeStyle = '#7d8cc0'; g.lineWidth = 2.5; for (let r = 0; r < 4; r++) for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(i * 13, -104 + r * 22, 6, 0, Math.PI); g.stroke(); }
  path(g, [[-40, -168], [-52, -218], [-24, -200], [0, -206, 24, -200], [52, -218], [40, -168], [0, -132, -40, -168]], '#4a5b9e', OUT, 3); for (const d of [-1, 1]) { g.fillStyle = OUT; g.beginPath(); g.arc(d * 18, -176, 17, 0, TAU); g.fill(); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(d * 18, -176, 14, 0, TAU); g.fill(); g.fillStyle = OUT; g.beginPath(); g.arc(d * 18 + 3, -176, 6, 0, TAU); g.fill(); glow(g, d * 18, -176, 28, '#ffe08a', .5); }
  path(g, [[-6, -168], [2, -146], [9, -168]], '#e2a83e', OUT, 2); for (const d of [-1, 1]) path(g, [[d * 24, -8], [d * 14, 8], [d * 20, 6], [d * 24, 10], [d * 29, 6], [d * 34, 8]], '#e2a83e', OUT, 2); g.restore();
}

// ---- 背景と小物と顔の画像 ----
// 画像を置いたら WORLD に名前を足す。ないものは手続き描画のまま。大きさの約束はIssueの依頼書を参照。
const WORLD = [
  'bg/dawn-sky', 'bg/dusk-sky', 'bg/tower-sky',
  'faces/gald', 'faces/isel', 'faces/nephi', 'faces/ort',
  'faces/priest', 'world/bell-big', 'world/bell', 'world/brazier',
  'world/chest', 'world/column-tower', 'world/column', 'world/gate',
  'world/ground-top-tower', 'world/ground-top', 'world/ground-tower', 'world/ground',
  'world/ledge-tower', 'world/ledge', 'world/soul', 'bg/dawn-cloud',
  'bg/dawn-far', 'bg/dawn-mid', 'bg/dusk-cloud', 'bg/dusk-far',
  'bg/dusk-mid', 'bg/tower-cloud', 'bg/tower-far', 'bg/tower-mid',
];
const EMO = ['calm', 'smile', 'sad', 'angry', 'shock'], worldImg = {};
function loadWorld() { for (const n of WORLD) if (!worldImg[n]) { const i = worldImg[n] = new Image(); i.src = 'assets/' + n + '.png'; } }
const pic = n => { const i = pixel && worldImg[n]; return i && i.complete && i.naturalWidth ? i : null; };
const themed = n => theme === 'dusk' ? pic(n) : pic(n + '-' + theme) || pic(n);
// 原点に小物を描く。横に frames コマ並んだ画像の i 番目。基準点 (ox, oy) はドット単位。k は大きさ
function prop(g, img, frames, i, ox, oy, x, y, k = 1.25) {
  const m = g.getTransform(), n = Math.max(1, Math.round(Math.abs(m.d) * k)), w = img.width / frames;
  g.save(); g.imageSmoothingEnabled = false; g.setTransform(n, 0, 0, n, Math.round(m.a * x + m.e), Math.round(m.d * y + m.f)); g.drawImage(img, i * w, 0, w, img.height, -ox, -oy, w, img.height); g.restore();
}
// 長方形 (x, y, w, h) を画像の一部 (sx, sw) の繰り返しで埋める
function fillTile(g, img, x, y, w, h, sx = 0, sw = img.width) {
  const m = g.getTransform(), n = Math.max(1, Math.round(m.d * 1.25)), X = Math.round(m.a * x + m.e), Y = Math.round(m.d * y + m.f), W = Math.round(m.a * w), H = Math.round(m.d * h), cw = g.canvas.width, ch = g.canvas.height;
  g.save(); g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(X, Y, W, H); g.clip(); const tw = sw * n, th = img.height * n;
  for (let yy = Y + Math.max(0, Math.floor(-Y / th)) * th; yy < Math.min(Y + H, ch); yy += th) for (let xx = X + Math.max(0, Math.floor(-X / tw)) * tw; xx < Math.min(X + W, cw); xx += tw) g.drawImage(img, sx, 0, sw, img.height, xx, yy, tw, th); g.restore();
}
// 横に繰り返す遠景。画像の下端を base に合わせ、その下は最下段の色で埋める
function band(g, img, off, base, open) {
  const m = g.getTransform(), n = Math.max(1, Math.round(m.d * 1.25)), w = img.width * n, h = img.height * n, y = Math.round(m.d * base + m.f) - h, cw = g.canvas.width, ch = g.canvas.height; let x = -Math.round(((off * m.d % w) + w) % w);
  g.save(); g.imageSmoothingEnabled = false; g.setTransform(1, 0, 0, 1, 0, 0); for (; x < cw; x += w) { g.drawImage(img, x, y, w, h); if (!open && y + h < ch) g.drawImage(img, 0, img.height - 1, img.width, 1, x, y + h, w, ch - y - h); } g.restore();
}
function face(g, id, emo) {
  const img = pic('faces/' + id);
  if (!img) return false;
  const size = img.height, i = Math.max(0, EMO.indexOf(emo));
  const frame = (i + 1) * size <= img.width ? i : 0;
  g.save();
  g.imageSmoothingEnabled = true;
  g.drawImage(img, frame * size, 0, size, size, 0, 40, 200, 200);
  g.restore();
  return true;
}

// 立ち絵（正面胸像）。横200×縦240の座標系。
function bust(g, id, emo = 'calm') {
  if (face(g, id, emo)) return;
  g.save();
  if (id === 'priest') { g.translate(100, 330); g.scale(1.25, 1.25); priest(g, 1.2, 0); g.restore(); return; }
  const c = CH[id], st = c.style, X = 100, old = st === 'old';
  // 後ろ髪
  if (st === 'braid') { path(g, [[60, 60], [34, 110, 46, 176], [100, 190], [154, 176], [166, 110, 140, 60]], c.hairD, OUT, 3); for (let i = 0; i < 6; i++) { g.fillStyle = OUT; g.beginPath(); g.ellipse(147 - i * 2, 160 + i * 15, 14 - i, 11, .5, 0, TAU); g.fill(); g.fillStyle = i % 2 ? c.hairD : c.hair; g.beginPath(); g.ellipse(147 - i * 2, 160 + i * 15, 11.5 - i, 8.6, .5, 0, TAU); g.fill(); } }
  if (st === 'bob') path(g, [[56, 60], [36, 120, 50, 160], [100, 168], [150, 160], [164, 120, 144, 60]], c.hairD, OUT, 3);
  if (st === 'fluffy') path(g, [[54, 60], [36, 84], [46, 104], [36, 124], [54, 146], [100, 150], [146, 146], [164, 124], [154, 104], [164, 84], [146, 60]], c.hairD, OUT, 3);
  if (old) path(g, [[56, 60], [40, 110, 50, 160], [100, 160], [150, 160], [160, 110, 144, 60]], c.hairD, OUT, 3);
  // 首と体
  path(g, [[86, 140], [84, 185], [116, 185], [114, 140]], c.skin, OUT, 3); path(g, [[86, 146], [100, 164, 114, 146], [115, 164], [100, 172, 85, 160]], 'rgba(130,55,45,.35)', null);
  const sw = old ? 82 : 62;
  path(g, [[X - 20, 172], [X - sw, 184, X - sw - 6, 250], [X + sw + 6, 250], [X + sw, 184, X + 20, 172], [X, 196]], c.main, OUT, 3);
  path(g, [[X - 20, 172], [X - sw, 184, X - sw - 6, 250], [X - sw + 26, 250], [X - sw + 28, 200, X - 14, 180]], c.mainD, null);
  if (st === 'braid') { path(g, [[78, 172], [100, 206], [122, 172], [134, 180], [108, 250], [92, 250], [66, 180]], c.sub, OUT, 2.5); path(g, [[94, 208], [92, 220, 86, 226], [114, 226], [108, 220, 106, 208]], '#e2a83e', OUT, 2); }
  if (old) { path(g, [[74, 176], [100, 190, 126, 176], [130, 196], [100, 214, 70, 196]], '#8a989a', OUT, 3); for (const d of [-1, 1]) { path(g, [[X + d * 44, 186], [X + d * 92, 178, X + d * 98, 250], [X + d * 52, 250]], c.mainD, OUT, 3); g.strokeStyle = '#9fb0b1'; g.lineWidth = 3; g.beginPath(); g.moveTo(X + d * 50, 194); g.quadraticCurveTo(X + d * 84, 190, X + d * 90, 232); g.stroke(); } }
  if (st === 'bob') { path(g, [[58, 168], [100, 196, 142, 168], [152, 196], [100, 226, 48, 196]], c.sub, OUT, 3); path(g, [[52, 190], [100, 214, 148, 190], [152, 196], [100, 226, 48, 196]], '#a97a1c', null); }
  if (st === 'fluffy') { path(g, [[80, 168], [100, 214], [120, 168], [138, 184], [112, 236], [100, 222], [88, 236], [62, 184]], c.sub, OUT, 2.5); g.fillStyle = '#8c2f36'; path(g, [[92, 200], [108, 200], [104, 226], [100, 230], [96, 226]], '#8c2f36', OUT, 2); }
  // 顔
  const j = old ? 8 : 0;
  path(g, [[60, 84], [60, 46, 100, 44], [140, 46, 140, 84], [141, 118, 126 + j * .6, 134], [112 + j, 152 + j * .4, 100, 153 + j * .4], [88 - j, 152 + j * .4, 74 - j * .6, 134], [59, 118, 60, 84]], c.skin, OUT, 3);
  path(g, [[60, 74], [100, 98, 140, 74], [140, 84], [100, 108, 60, 90]], 'rgba(150,70,55,.25)', null); path(g, [[60, 84], [59, 118, 74 - j * .6, 134], [88 - j, 152, 100, 153], [76, 138, 68, 90]], 'rgba(150,70,55,.18)', null);
  // 目
  const eh = old ? 7 : 12, sad = emo === 'sad', ang = emo === 'angry', smile = emo === 'smile', shock = emo === 'shock';
  for (const d of [-1, 1]) {
    const ex = X + d * 21, ey = 110;
    if (smile) { g.strokeStyle = OUT; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey + 5, 10, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    else {
      const h = eh * (sad ? .78 : shock ? 1.12 : 1);
      g.save(); g.beginPath(); g.ellipse(ex, ey, 11, h, 0, 0, TAU); g.clip(); g.fillStyle = '#fffaf2'; g.fillRect(ex - 12, ey - 14, 24, 28);
      const q = g.createLinearGradient(0, ey - 12, 0, ey + 12); q.addColorStop(0, OUT); q.addColorStop(.55, c.eye); q.addColorStop(1, '#e6f3e8'); g.fillStyle = q; const ir = old || shock ? 5.5 : 8; g.beginPath(); g.ellipse(ex, ey + 1, ir, ir * 1.35, 0, 0, TAU); g.fill();
      g.fillStyle = OUT; g.beginPath(); g.ellipse(ex, ey + 1, ir * .4, ir * .6, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex + 3, ey - 4, 2.8, 3.4, 0, 0, TAU); g.ellipse(ex - 3, ey + 6, 1.5, 1.7, 0, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = OUT; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.ellipse(ex, ey, 11.5, h, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.moveTo(ex + d * 10, ey - 5); g.lineTo(ex + d * 15, ey - 7); g.stroke();
    }
    g.strokeStyle = c.hairD; g.lineWidth = old ? 5 : 3; const k = ang ? 5 : sad ? -5 : 0; g.beginPath(); g.moveTo(ex - d * 9, ey - 19 + k); g.quadraticCurveTo(ex, ey - 23, ex + d * 11, ey - 19 - k * .6); g.stroke();
    if (!old) { g.fillStyle = 'rgba(224,110,90,.2)'; g.beginPath(); g.ellipse(ex + d * 5, ey + 19, 8, 4, 0, 0, TAU); g.fill(); }
  }
  g.strokeStyle = 'rgba(110,50,40,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(101, 121); g.lineTo(98, 126); g.lineTo(101, 127); g.stroke();
  if (old) { path(g, [[72, 128], [84, 132, 92, 131], [100, 128, 108, 131], [116, 132, 128, 128], [132, 150, 116, 166], [100, 176, 84, 166], [68, 150, 72, 128]], c.hair, OUT, 2.5); g.strokeStyle = '#6d2f2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(92, 141); g.lineTo(108, 141); g.stroke(); g.strokeStyle = 'rgba(150,60,50,.7)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(126, 96); g.lineTo(116, 126); g.stroke(); }
  else { g.strokeStyle = '#8d3a34'; g.lineWidth = 2.6; g.beginPath(); if (shock || ang) { g.ellipse(100, 139, 5, shock ? 6 : 3, 0, 0, TAU); g.fillStyle = '#8d3a34'; g.fill(); } else if (smile) { g.arc(100, 131, 9, .5, 2.64); g.stroke(); } else { g.moveTo(94, 139); g.quadraticCurveTo(100, sad ? 136 : 142, 106, 139); g.stroke(); } }
  // 前髪
  const H = {
    braid: [[56, 122], [44, 34, 100, 30], [156, 34, 144, 122], [138, 128], [138, 96, 126, 78], [120, 100], [110, 76], [100, 104], [90, 76], [76, 100, 70, 98], [64, 104, 62, 128]],
    bob: [[48, 150], [38, 32, 100, 28], [162, 32, 152, 150], [142, 154], [138, 120, 140, 94], [128, 98], [116, 94], [104, 99], [92, 94], [80, 99], [62, 92], [62, 120, 58, 154]],
    fluffy: [[54, 120], [42, 104], [50, 90], [38, 66], [56, 54], [60, 32], [84, 38], [104, 20], [120, 36], [142, 34], [144, 56], [162, 68], [150, 90], [158, 106], [144, 120], [140, 92], [128, 106], [120, 82], [106, 108], [94, 82], [80, 106], [70, 84], [60, 100]],
    old: [[56, 112], [44, 40, 100, 34], [156, 40, 144, 112], [138, 90, 128, 74], [110, 66], [84, 72], [66, 82, 62, 112]],
  }[st];
  path(g, H, c.hair, OUT, 3);
  g.strokeStyle = 'rgba(255,240,215,.45)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(100, 98, 46, -2.3, -1.75); g.stroke(); g.beginPath(); g.arc(100, 98, 46, -1.55, -1.35); g.stroke();
  if (st === 'braid') { path(g, [[62, 56], [38, 20, 26, 62], [44, 58, 56, 68]], '#f3ece0', OUT, 2.5); path(g, [[60, 62], [30, 78, 34, 108], [48, 84, 64, 72]], '#d5dad4', OUT, 2.5); g.fillStyle = '#e2a83e'; g.beginPath(); g.arc(61, 63, 6, 0, TAU); g.fill(); g.lineWidth = 2; g.strokeStyle = OUT; g.stroke(); }
  g.restore();
}

// ---- 背景 ----
let theme = 'dusk';
const THEME = {
  dusk: { sky: ['#17383f', '#4d6163', '#c57c6c', '#f0b98c', '#fbe0b4'], sun: '#ff9a6a', disc: '#ffe2b0', cloud: ['rgba(20,48,54,.35)', 'rgba(255,196,150,.3)'], far: '#8f6f69', mid: '#4c5a5a', lit: '#eaa877', haze: 'rgba(214,130,104,.16)', stone: ['#355054', '#122529', '#56706d', '#f0b98c', '#3f6a55'] },
  dawn: { sky: ['#6fb4c4', '#a9d2cd', '#f2d9b8', '#ffe9bd', '#fff7dc'], sun: '#fff0c0', disc: '#fffbe8', cloud: ['rgba(255,255,255,.35)', 'rgba(255,255,255,.35)'], far: '#b9c9bd', mid: '#7fa096', lit: '#fff3c8', haze: 'rgba(255,240,200,.25)', stone: ['#355054', '#122529', '#56706d', '#f0b98c', '#3f6a55'] },
  tower: { sky: ['#0d1430', '#1c2a55', '#3f4f8c', '#8b83b8', '#d9b6c4'], sun: '#a9b8ff', disc: '#f1f3ff', cloud: ['rgba(10,18,44,.4)', 'rgba(170,180,230,.2)'], far: '#4b5488', mid: '#2a3462', lit: '#ffe3a0', haze: 'rgba(130,140,210,.14)', stone: ['#46527f', '#161d3c', '#7785b4', '#cfdcff', '#8fb6d8'] },
};
function sky(g, W, H, horizon, dawn = 0) {
  const q = g.createLinearGradient(0, 0, 0, horizon); THEME[dawn ? 'dawn' : theme].sky.forEach((c, i) => q.addColorStop([0, .35, .68, .88, 1][i], c));
  g.fillStyle = q; g.fillRect(0, 0, W, H);
}
const layers = {};
function layer(name, w, h, draw) { let c = layers[name]; if (!c) { c = layers[name] = document.createElement('canvas'); c.width = w; c.height = h; let s = 7; draw(c.getContext('2d'), () => (s = (s * 16807) % 2147483647) / 2147483647); } return c; }
function tile(g, c, off, y, W) { const w = c.width; let x = -(((off % w) + w) % w); for (; x < W; x += w) g.drawImage(c, x, y); }
function gothic(g, x, y, w, h, col, lit) { // 尖塔
  g.fillStyle = col; g.fillRect(x, y - h, w, h + 400); g.beginPath(); g.moveTo(x - 5, y - h); g.lineTo(x + w / 2, y - h - w * 1.9); g.lineTo(x + w + 5, y - h); g.fill();
  g.fillRect(x + w / 2 - 1, y - h - w * 2.3, 2, w * .5);
  if (lit) { g.fillStyle = lit; for (let i = 0; i < Math.floor(h / 60); i++) { const a = x + w / 2, b = y - h + 18 + i * 52; g.beginPath(); g.moveTo(a - 4, b + 22); g.lineTo(a - 4, b + 7); g.quadraticCurveTo(a, b, a, b - 2); g.quadraticCurveTo(a, b, a + 4, b + 7); g.lineTo(a + 4, b + 22); g.fill(); } }
}
function backdrop(g, W, H, cx, cy, t, dawn = 0) {
  const name = dawn ? 'dawn' : theme, C = THEME[name];
  const panorama = pic('bg/' + name + '-sky');
  if (panorama) {
    // 画面が縦長でも空と建物の比率を保ち、カメラの移動は絵の両端で止める。
    const height = Math.ceil(Math.max(H * .72, W / 3)), width = height * 3;
    const focus = name === 'tower' ? .24 : dawn ? .27 : .68;
    const x = Math.round(clamp(width * focus - W * .48 + cx * .07, 0, width - W));
    const y = Math.round(clamp(-cy * .03, -H * .04, H * .025));
    g.save();
    g.imageSmoothingEnabled = false;
    g.drawImage(panorama, -x, y, width, height);
    if (y > 0) g.drawImage(panorama, 0, 0, panorama.width, 1, -x, 0, width, y);
    const mist = name === 'tower' ? '#14172f' : dawn ? '#b6c7c7' : '#28233a';
    g.fillStyle = mist;
    g.fillRect(0, y + height, W, H);
    const fade = g.createLinearGradient(0, y + height * .79, 0, y + height);
    fade.addColorStop(0, mist + '00');
    fade.addColorStop(1, mist);
    g.fillStyle = fade;
    g.fillRect(0, y + height * .79, W, H);
    const shade = g.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(10,12,32,.48)');
    shade.addColorStop(.52, 'rgba(10,12,32,0)');
    shade.addColorStop(1, 'rgba(10,12,32,.5)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, H);
    g.restore();
    return;
  }
  const pc = pic(`bg/${name}-cloud`), pf = pic(`bg/${name}-far`), pm = pic(`bg/${name}-mid`);
  // 縦長の画面でも尖塔と月が地面に隠れないようにする。
  const lift = pf ? 24 + Math.max(0, H - W) * .25 : 0;
  const hz = H * .68 - lift - cy * (theme === 'tower' ? .06 : .12); sky(g, W, H, hz + 40, dawn);
  if (name === 'tower') for (let i = 0; i < 90; i++) { const x = (i * 173.3 - cx * .015 % W + W * 2) % W, y = i * 71.9 % (hz * .85); g.fillStyle = `rgba(255,250,225,${.35 + .45 * Math.abs(Math.sin(t * .8 + i))})`; g.fillRect(x, y, i % 9 ? 2 : 3.4, i % 9 ? 2 : 3.4); }
  const sx = W * .62 - cx * .02, sy = hz - (dawn ? H * .32 : 24); glow(g, sx, sy, 300, C.sun, .75); g.fillStyle = C.disc; g.beginPath(); g.arc(sx, sy, 74, 0, TAU); g.fill();
  if (pc) band(g, pc, cx * .04 + t * 4, hz - 60, 1); else tile(g, layer('cloud' + name, 1500, 300, (q, r) => { for (let i = 0; i < 26; i++) { const x = r() * 1500, y = 20 + r() * 250, w = 90 + r() * 240; q.fillStyle = C.cloud[y < 130 ? 0 : 1]; for (const o of [-1500, 0, 1500]) { q.beginPath(); q.ellipse(x + o, y, w, 5 + r() * 9, 0, 0, TAU); q.fill(); } } }), cx * .04 + t * 4, hz - 300, W);
  if (pf) band(g, pf, cx * .12, hz + 60); else tile(g, layer('far' + name, 1700, 900, (q, r) => { const c = C.far; for (let i = 0; i < 22; i++) gothic(q, 20 + r() * 1620, 420, 16 + r() * 24, 40 + r() * 150, c); gothic(q, 760, 420, 70, 230, c); gothic(q, 720, 420, 34, 170, c); gothic(q, 836, 420, 34, 170, c); q.fillStyle = c; q.fillRect(0, 400, 1700, 500); }), cx * .12, hz - 370, W);
  if (pm) band(g, pm, cx * .3, hz + 138 - cy * .04); else tile(g, layer('mid' + name, 1900, 1100, (q, r) => {
    const c = C.mid, l = C.lit; for (let i = 0; i < 8; i++) gothic(q, 60 + i * 230 + r() * 90, 420, 34 + r() * 26, 70 + r() * 190, c, l);
    q.fillStyle = c; for (let i = 0; i < 10; i++) { const x = i * 190; q.beginPath(); q.moveTo(x, 1100); q.lineTo(x, 340); q.lineTo(x + 190, 340); q.lineTo(x + 190, 1100); q.lineTo(x + 160, 1100); q.lineTo(x + 160, 440); q.quadraticCurveTo(x + 150, 385, x + 95, 360); q.quadraticCurveTo(x + 40, 385, x + 30, 440); q.lineTo(x + 30, 1100); q.fill(); } q.fillRect(0, 520, 1900, 600);
  }), cx * .3, hz - 330 - cy * .1, W);
  g.fillStyle = C.haze; g.fillRect(0, hz - 60, W, H);
}
function stone(g, x, y, w, h) {
  const C = THEME[theme].stone, pt = themed('world/ground-top'), pg = themed('world/ground'), th = themed('world/ledge');
  if (h < 30 && th) { const c = th.width / 3; fillTile(g, th, x, y, w, 40, c, c); prop(g, th, 3, 0, 0, 0, x, y); prop(g, th, 3, 2, c, 0, x + w, y); return; }
  if (h >= 30 && pt && pg) {
    fillTile(g, pg, x, y, w, h);
    const depth = g.createLinearGradient(0, y, 0, y + 280);
    depth.addColorStop(0, '#080d2030');
    depth.addColorStop(1, '#080d20ed');
    g.fillStyle = depth;
    g.fillRect(x, y, w, h);
    fillTile(g, pt, x, y - 4, w, pt.height / 1.25);
    return;
  }
  const q = g.createLinearGradient(0, y, 0, y + Math.min(h, 260)); q.addColorStop(0, C[0]); q.addColorStop(1, C[1]); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(8,20,22,.45)'; g.lineWidth = 2; g.beginPath();
  for (let r = 0, yy = y + 26; yy < y + Math.min(h, 420); yy += 30, r++) { g.moveTo(x, yy); g.lineTo(x + w, yy); for (let xx = x + (r % 2 ? 34 : 66); xx < x + w; xx += 68) { g.moveTo(xx, yy); g.lineTo(xx, Math.min(yy + 30, y + h)); } } g.stroke();
  g.fillStyle = C[2]; g.fillRect(x - 4, y, w + 8, 12); g.fillStyle = C[3]; g.fillRect(x - 4, y, w + 8, 3); g.fillStyle = 'rgba(8,20,22,.4)'; g.fillRect(x, y + 12, w, 5);
  g.fillStyle = C[4]; for (let i = 0; i < w / 90; i++) { const mx = x + ((i * 137 + x * .7) % w + w) % w * .9; g.beginPath(); g.moveTo(mx, y + 3); g.quadraticCurveTo(mx + 6, y + 26, mx + 12, y + 3); g.quadraticCurveTo(mx + 17, y + 18, mx + 24, y + 3); g.fill(); }
}
function column(g, x, y, h, broken) {
  const p = themed('world/column'); if (p) { const m = g.getTransform(), n = Math.max(1, Math.round(m.d * 1.25)) / m.d; prop(g, p, 4, 2, 20, 31, x, y); g.save(); g.beginPath(); g.rect(x - 40, y - h, 80, h); g.clip(); for (let q = y - 32 * n; q > y - h; q -= 32 * n) prop(g, p, 4, 1, 20, 31, x, q); g.restore(); prop(g, p, 4, broken ? 3 : 0, 20, 31, x, y - h); return; }
  g.fillStyle = '#25393d'; g.fillRect(x - 15, y - h, 30, h); g.fillStyle = '#395356'; g.fillRect(x + 4, y - h, 6, h); g.fillStyle = '#e0a07c'; g.fillRect(x + 12, y - h, 3, h); g.fillStyle = '#1a2b2f'; g.fillRect(x - 9, y - h, 4, h); g.fillStyle = '#2f474a'; g.fillRect(x - 23, y - 14, 46, 14); if (broken) { path(g, [[x - 15, y - h + 1], [x - 9, y - h - 14], [x - 1, y - h - 4], [x + 6, y - h - 20], [x + 15, y - h + 1]], '#25393d', null); } else g.fillRect(x - 23, y - h - 14, 46, 14); }
function bellShape(g, x, y, s, lit, t) {
  const b = pic(s > 2 ? 'world/bell-big' : 'world/bell'); if (b) { if (lit) glow(g, x, y + 20 * s, 70 * s, '#ffd58a'); prop(g, b, 3, lit ? Math.sin(t * 14) > 0 ? 1 : 2 : 0, b.width / 6, 2, x, y, s > 2 ? s / 4.5 : 1.25); return; }
  g.save(); g.translate(x, y); g.rotate(lit ? Math.sin(t * 14) * .25 : Math.sin(t) * .03); g.scale(s, s); if (lit) glow(g, 0, 20, 70, '#ffd58a');
  path(g, [[-7, 0], [-18, 6, -18, 26], [-19, 38, -27, 44], [27, 44], [19, 38, 18, 26], [18, 6, 7, 0]], lit ? '#f2c767' : '#b8863a', OUT, 2.5); path(g, [[-7, 0], [-18, 6, -18, 26], [-19, 38, -27, 44], [-12, 44], [-8, 20, -2, 0]], 'rgba(60,30,10,.35)', null); g.fillStyle = OUT; g.beginPath(); g.arc(0, 47, 5, 0, TAU); g.fill(); g.restore();
}
// 追憶シーンの一枚絵
function memory(g, W, H, kind, t) {
  const gy = H * .62;
  const P = { gald: ['#3a2020', '#a8483a', '#f0a060'], nephi: ['#162a33', '#35606a', '#7fa39c'], ort: ['#1c2740', '#3f5c88', '#c9d4d8'], isel: ['#4b2b2e', '#d08468', '#ffe6b8'] }[kind];
  const q = g.createLinearGradient(0, 0, 0, gy); P.forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const dk = kind === 'ort' ? '#17203a' : kind === 'nephi' ? '#0e2027' : '#2a1719', md = kind === 'ort' ? '#33476e' : kind === 'nephi' ? '#274850' : '#74352f';
  if (kind === 'gald') { for (let i = 0; i < 9; i++) gothic(g, i * W / 8 - 20, gy, 30 + i % 3 * 12, 50 + (i * 47) % 120, md); g.fillStyle = dk; g.fillRect(0, gy - 26, W, H); g.fillRect(W * .5 - 170, gy - 230, 70, 230); g.fillRect(W * .5 + 100, gy - 230, 70, 230); g.fillRect(W * .5 - 180, gy - 250, 360, 60); for (let i = 0; i < 9; i++) g.fillRect(W * .5 - 180 + i * 42, gy - 270, 24, 24); for (let i = 0; i < 26; i++) { const x = (i * 97 + t * 20) % W; g.strokeStyle = dk; g.lineWidth = 3; if (i % 2) { g.beginPath(); g.moveTo(i * 41 % W, gy); g.lineTo(i * 41 % W + (i % 5 - 2) * 9, gy - 60 - i % 4 * 12); g.stroke(); } glow(g, x, gy - ((t * 40 + i * 53) % gy), 9, '#ff9a50', .8); } }
  if (kind === 'nephi') { for (let l = 0; l < 2; l++) for (let i = 0; i < 9; i++) { const w = W / 6, x = i * w * .8 - 40 + l * 50, y = gy - 110 + l * 74 + (i * 37) % 50; g.fillStyle = l ? dk : md; g.fillRect(x, y, w, H); g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + w / 2, y - 60); g.lineTo(x + w + 10, y); g.fill(); if ((i + l) % 2) { g.fillStyle = '#f0c070'; g.fillRect(x + w * .3, y + 24, 14, 20); } } g.fillStyle = dk; g.fillRect(0, gy, W, H); g.strokeStyle = 'rgba(200,230,228,.35)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 120; i++) { const x = (i * 83.7) % (W + 60), y = (i * 131 + t * 900) % H; g.moveTo(x, y); g.lineTo(x - 7, y + 26); } g.stroke(); }
  if (kind === 'ort') { for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,240,${.3 + .5 * Math.abs(Math.sin(t + i))})`; g.fillRect((i * 173.3) % W, (i * 71.9) % (gy * .8), 2.2, 2.2); } g.fillStyle = md; g.beginPath(); g.arc(W * .5, gy, 230, Math.PI, 0); g.fill(); g.fillStyle = P[1]; g.beginPath(); g.moveTo(W * .5 - 20, gy); g.arc(W * .5, gy, 230, 4.55, 5.2); g.fill(); g.strokeStyle = dk; g.lineWidth = 26; g.beginPath(); g.moveTo(W * .5 + 90, gy - 60); g.lineTo(W * .5 + 190, gy - 190); g.stroke(); g.fillStyle = dk; g.fillRect(0, gy, W, H); for (let i = 0; i < 7; i++) { g.fillStyle = ['#8c2f36', '#caa24a', '#476a8c'][i % 3]; g.fillRect(W * .5 - 190 + i % 2 * 6, gy - 10 - i * 11, 70, 9); } for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc((i * 97 + Math.sin(t + i) * 20) % W, (i * 61 + t * 36) % H, 1.6 + i % 3 * .7, 0, TAU); g.fill(); } }
  if (kind === 'isel') { glow(g, W * .5, gy - 120, 380, '#ffd890', .8); g.fillStyle = md; for (let i = 0; i < 8; i++) { const x = i * W / 7 - 40; g.fillRect(x, 0, 34, H); } bellShape(g, W * .5, gy - 330, 4.2, 0, t); g.fillStyle = dk; g.fillRect(0, gy, W, H); }
  if (kind !== 'isel') { const pose = kind === 'gald' ? 'guard' : kind === 'nephi' ? 'down' : 'cast'; g.save(); g.translate(W * .5, gy + 6); g.scale(1.9, 1.9); actor(g, kind, pose, POSE[pose], t); g.restore(); }
  else { g.save(); g.translate(W * .5 - 60, gy + 4); g.scale(1.5, 1.5); actor(g, 'isel', 'down', POSE.down, t); g.restore(); g.save(); g.translate(W * .5 + 60, gy + 4); g.scale(-1.5, 1.5); path(g, [[-12, 0], [-14, -70, 0, -98], [16, -70, 14, 0]], '#7d2a33'); path(g, [[-9, -92], [0, -112, 10, -92], [0, -80]], CH.isel.skin); path(g, [[4, -66], [26, -46], [22, -40], [2, -50]], '#93353c'); g.restore(); }
  const v = g.createRadialGradient(W / 2, H * .45, H * .3, W / 2, H * .45, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(10,16,18,0)'); v.addColorStop(1, 'rgba(10,16,18,.85)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
}
