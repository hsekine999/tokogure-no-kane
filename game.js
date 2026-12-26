// 本体: 進行、探索、戦闘、入力。
'use strict';
const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, SAVE = 'tokogure-save-v1', PIXEL = 'tokogure-pixel', KEYS = ['Z', 'X', 'C', 'V'];
let sharp = 3, slow = 0; // ドット絵の画素密度の上限。描画が追いつかない端末では2に下げる
let VW = 960, VH = 540, CW = 960, S = 1, T = 0, shake = 0, stop = 0, flash = 0, flashC = '#fff';
let G = { mode: 'title', scene: null, wipe: 0 }, B = null, save = null, F = null;
const K = {}; let parts = [], nums = [], fx = [], waits = [];
const se = n => Snd.play(n);

function size() { const r = $('stage').getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, pixel ? sharp : 2); VW = Math.max(720, 540 * r.width / r.height); VH = VW * r.height / r.width; CW = r.width; cv.width = r.width * d; cv.height = r.height * d; S = cv.width / VW; }
new ResizeObserver(size).observe($('stage')); size();

// ゲーム内時間で待つ小道具
const wait = s => new Promise(r => waits.push({ t: T + s, r })), until = f => new Promise(r => waits.push({ f, r }));
function tween(o, to, d) { const a = {}, t0 = T; for (const k in to) a[k] = o[k]; return new Promise(r => waits.push({ f() { const k = clamp((T - t0) / d, 0, 1), e = 1 - (1 - k) ** 2; for (const q in to) o[q] = lerp(a[q], to[q], e); return k >= 1; }, r })); }
const spark = (x, y, n, col, v = 260, gr = 500) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(v, v * .2); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: gr, l: rnd(.6, .25), m: .6, c: col, r: rnd(7, 3) }); } };
const num = (x, y, s, col = '#fff6e4', big = 1) => nums.push({ x: x + rnd(14, -14), y, s: String(s), c: col, b: big, l: .9 });
let toastT; function toast(s, d = 3200) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(hush, d); }
function hush() { clearTimeout(toastT); $('toast').hidden = true; }

// ---- セーブ ----
const fresh = () => ({ lv: 1, exp: 0, party: ['isel'], pot: 3, atkB: 1, hpB: 1, hp: {}, foes: [], chests: [], events: [], x: STAGES.main.start, y: 0, at: '', sub: {}, star: 0 });
// 今いるステージの記録。本編だけは従来どおり save の直下に置く
const rec = () => save.at ? save.sub[save.at] ??= { foes: [], chests: [] } : save;
const maxHp = id => Math.round(STATS[id].hp * (1 + .13 * (save.lv - 1)) * save.hpB), atk = id => STATS[id].atk * (1 + .13 * (save.lv - 1)) * save.atkB;
const healAll = () => save.party.forEach(p => save.hp[p] = maxHp(p));
function store() { save.x = F.safe.x; save.y = F.safe.y; try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s && s.party ? { ...fresh(), ...s } : null; } catch { return null; } }

// ---- 会話とメニュー ----
let talk = null; const pg = $('port').getContext('2d');
async function say(lines) {
  const was = G.mode; hush(); G.mode = 'talk'; $('talk').hidden = false; release(); let skip = false;
  for (const [who, text, emo] of lines) {
    if (skip) break;
    $('box').className = who ? '' : 'nar'; $('who').textContent = who ? (CH[who] || FOE[who]).name : ''; $('port').hidden = !who;
    if (who) { pg.setTransform(3, 0, 0, 3, 0, 0); pg.clearRect(0, 0, 200, 240); bust(pg, who, emo); $('port').style.left = who === 'isel' ? '3%' : 'auto'; $('port').style.right = who === 'isel' ? 'auto' : '3%'; }
    skip = await new Promise(r => { const el = $('line'), t0 = performance.now(); let full = false; const show = () => { const n = full ? 999 : Math.floor((performance.now() - t0) / 32); el.textContent = text.slice(0, n); if (n >= text.length) { full = true; clearInterval(iv); } }; const iv = setInterval(show, 32); show(); talk = s => { if (!full && !s) { full = true; show(); return; } clearInterval(iv); talk = null; se('text'); r(s); }; });
  }
  $('talk').hidden = true; G.mode = was;
}
$('talk').onclick = () => talk && talk(false); $('skip').onclick = e => { e.stopPropagation(); talk && talk(true); };
function menu(html, opts, cls = '') { return new Promise(r => { const m = $('menu'); m.className = cls; m.innerHTML = html + '<div class="opts"></div>'; m.hidden = false; release(); opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o; b.onclick = () => { Snd.init(); m.hidden = true; m.innerHTML = ''; b.blur(); r(i); }; m.lastChild.append(b); }); m.querySelector('.opts button').focus({ preventScroll: true }); }); }
const HELP = `<h2>操作</h2><dl><dt>移動とジャンプ</dt><dd>← → / Space（スマホは画面のボタン）</dd><dt>鐘を鳴らす</dt><dd>X。近くの吊り鐘に響くと光の足場が現れる。敵は動きが止まり、触れれば先制攻撃。</dd><dt>攻撃</dt><dd>Z X C V が仲間4人に対応。カードを押してもよい。押す順番とタイミングで連携がつながる。</dd><dt>共鳴</dt><dd>攻撃を途切れず当てると増え、100で金色のカードを押すと決め技。決め技から決め技へもつながる。</dd><dt>ガード</dt><dd>敵の輪が縮みきる瞬間に、狙われた仲間のボタン。ぴったりなら「見切り」で無傷。</dd><dt>対象と薬</dt><dd>← → か敵をタップで対象変更。B で薬、Enter でターン終了。</dd></dl>`;
async function setPixel(on) {
  if (on) try { await loadSprites(); } catch { toast('ドット絵を読み込めませんでした'); return; }
  pixel = on; if (on) loadWorld(); size();
}
async function helpMenu(back) { while (await menu(HELP, [back, `ドット絵 ${pixel ? 'オン' : 'オフ'}`])) { await setPixel(!pixel); try { localStorage.setItem(PIXEL, pixel ? '1' : ''); } catch {} } }
let paused = false; async function help() { if (paused || !$('menu').hidden) return; paused = true; await helpMenu('閉じる'); paused = false; }

// ---- 探索 ----
function enter(s) {
  save = s; if (!STAGES[s.at]) s.at = ''; MAP = STAGES[s.at || 'main']; theme = MAP.theme || 'dusk'; B = null; G = { mode: 'field', scene: null, wipe: 1 }; $('bat').hidden = true; parts = []; nums = []; fx = []; waits = [];
  for (const p of save.party) save.hp[p] ??= maxHp(p);
  F = { x: s.x, y: s.y, vx: 0, vy: 0, face: 1, gnd: true, ph: 0, cur: [...POSE.idle], inv: 1, ring: null, cd: 0, safe: { x: s.x, y: s.y }, cx: s.x - VW * .42, cy: s.y - VH * .64, lit: MAP.bells.map(() => 0),
    foes: MAP.foes.map((f, i) => ({ ...f, i, hx: f.x, face: -1, stun: 0, t: i * 1.7, cur: [...POSE.idle] })).filter(f => !rec().foes.includes(f.i)) };
  Snd.song('field'); hud();
}
function hud() { $('hud').innerHTML = save.party.map(p => `<div><span>${CH[p].name}</span><span class="bar"><i style="width:${save.hp[p] / maxHp(p) * 100}%"></i></span><span>${Math.round(save.hp[p])}</span></div>`).join('') + `<span>レベル ${save.lv}　薬 ${save.pot}</span>`; }
const plats = () => { const o = MAP.thin.map(p => p); MAP.bells.forEach((b, i) => F.lit[i] > 0 && o.push(...b.to)); return o; };
function ring() { if (F.cd > 0) return; F.cd = .9; F.ring = { x: F.x, y: F.y - 50, r: 0, hit: new Set() }; F.cast = .3; se('bell'); const d = MAP.gate; if (d && F.gnd && Math.abs(F.x - d.x) < 70 && Math.abs(F.y - d.y) < 30) travel(d); }
async function travel(d) {
  G.mode = 'talk'; F.vx = 0; release(); const c = await menu(`<h2>${d.name}</h2><p>${d.text}</p>`, ['進む', 'やめる']); if (c) { G.mode = 'field'; return; }
  await wipe(() => {}); const back = STAGES[d.to || 'main'], from = d.to ? back.start : back.gate.x - 60; enter({ ...save, at: d.to, x: from, y: back.gate.y }); store(); toast(d.name);
}
function jump() { if (F.gnd || F.coy > 0) { F.vy = -780; F.gnd = false; F.coy = 0; se('jump'); } else F.buf = .12; }
function field(dt) {
  const L = (K.left ? -1 : 0) + (K.right ? 1 : 0), f = F; f.vx = lerp(f.vx, L * 290, 1 - Math.exp(-dt * 14)); if (L) f.face = L;
  f.cd -= dt; f.inv -= dt; f.coy = f.gnd ? .1 : f.coy - dt; f.buf = (f.buf || 0) - dt; f.cast = (f.cast || 0) - dt; if (f.buf > 0 && f.gnd) jump();
  f.x += f.vx * dt; for (const [x, y, w, h] of MAP.solid) if (f.y > y + 2 && f.y - 70 < y + h && f.x > x - 14 && f.x < x + w + 14) f.x = f.x < x + w / 2 ? x - 14 : x + w + 14;
  f.x = clamp(f.x, 20, MAP.end);
  const py = f.y; f.vy = Math.min(f.vy + (f.vy < 0 && !K.jump ? 3000 : 2050) * dt, 1000); f.y += f.vy * dt; f.gnd = false;
  if (f.vy >= 0) { for (const [x, y, w] of MAP.solid) if (f.x > x - 13 && f.x < x + w + 13 && py <= y + 3 && f.y >= y) { f.y = y; f.vy = 0; f.gnd = true; if (f.x > x + 40 && f.x < x + w - 40) f.safe = { x: f.x, y }; } for (const [x, y, w] of plats()) if (f.x > x - 12 && f.x < x + w + 12 && py <= y + 3 && f.y >= y) { f.y = y; f.vy = 0; f.gnd = true; } }
  if (f.y > 420) { f.x = f.safe.x; f.y = f.safe.y; f.vx = f.vy = 0; f.inv = 1.5; G.wipe = 1; save.party.forEach(p => save.hp[p] = Math.max(1, Math.round(save.hp[p] - maxHp(p) * .08))); hud(); se('hurt'); toast('奈落に落ちた……足場を確かめて'); }
  f.ph += Math.abs(f.vx) * dt * .042; const tgt = !f.gnd ? (f.vy < 0 ? POSE.jump : POSE.fall) : f.cast > 0 ? POSE.cast : Math.abs(f.vx) > 40 ? runPose(f.ph) : POSE.idle; blend(f.cur, tgt, dt * 18);
  if (f.ring) { const r = f.ring; r.r += 560 * dt; MAP.bells.forEach((b, i) => { if (!r.hit.has(i) && Math.hypot(b.x - r.x, b.y + 20 - r.y) < r.r) { r.hit.add(i); f.lit[i] = 8; se('big'); spark(b.x, b.y + 20, 20, '#ffe0a0', 200, 0); b.to.forEach(p => spark(p[0] + p[2] / 2, p[1], 12, '#ffe0a0', 160, 0)); } }); f.foes.forEach(e => { if (!r.hit.has(e) && Math.hypot(e.x - r.x, e.y - 40 - r.y) < r.r) { r.hit.add(e); e.stun = 4; spark(e.x, e.y - 40, 10, '#9fd8ff', 160, 0); } }); if (r.r > 215) f.ring = null; }
  f.lit = f.lit.map(v => Math.max(0, v - dt));
  for (const e of f.foes) {
    e.stun -= dt; if (e.stun <= 0) { e.t += dt; const near = Math.abs(f.x - e.x) < 230 && Math.abs(f.y - e.y) < 90; const v = near ? Math.sign(f.x - e.x) * 95 : Math.sin(e.t * .8) * 50; if (Math.abs(v) > 8) e.face = Math.sign(v); e.x = clamp(e.x + v * dt, e.hx - 190, e.hx + 190); blend(e.cur, e.k === 'armor' ? runPose(e.t * 5) : POSE.idle, dt * 10); }
    if (f.inv <= 0 && Math.abs(e.x - f.x) < 38 && f.y > e.y - 75 && f.y - 60 < e.y) { const adv = e.stun > 0 ? 1 : (e.face === f.face && Math.sign(f.x - e.x) === f.face) ? -1 : 0; encounter(e, adv); return; }
  }
  MAP.chests.forEach((c, i) => { if (!rec().chests.includes(i) && Math.abs(c.x - f.x) < 34 && Math.abs(c.y - f.y) < 40) { rec().chests.push(i); se('item'); spark(c.x, c.y - 20, 18, '#ffe0a0', 200); if (c.item === 'potion') { save.pot += 2; toast('薬を2つ手に入れた'); } else { save[c.item + 'B'] *= 1.18; if (c.item === 'hp') healAll(); toast(c.text); } hud(); } });
  MAP.saves.forEach(s => { const on = Math.abs(s.x - f.x) < 36 && Math.abs(s.y - f.y) < 30; if (on && s.on !== f) { healAll(); save.pot = Math.max(save.pot, 3); f.safe = { x: s.x, y: s.y }; store(); hud(); se('heal'); spark(s.x, s.y - 50, 26, '#ffe0a0', 180, -100); toast('篝火に休んだ。全員回復し、記録した'); s.on = f; } if (!on && s.on === f && Math.abs(s.x - f.x) > 120) s.on = null; });
  if (f.gnd) for (const e of MAP.events) if (f.x > e.x && !save.events.includes(e.id) && (!e.near || Math.abs(f.y - e.y) < 30)) { f.vx = 0; event(e.id); return; }
  if (!f.tip && MAP.bells.some((b, i) => !f.lit[i] && Math.abs(b.x - f.x) < 190 && Math.abs(b.y - f.y) < 260)) { f.tip = 1; toast(touch ? '吊り鐘がある。「鐘」で共鳴させよう' : '吊り鐘がある。Xで鐘を鳴らし、共鳴させよう', 4500); }
}
const blend = (c, t, k) => { k = clamp(k, 0, 1); for (let i = 0; i < 11; i++) c[i] = lerp(c[i], t[i], k); };
async function wipe(f) { await new Promise(r => { const iv = setInterval(() => { G.wipe = Math.min(1, G.wipe + .09); if (G.wipe >= 1) { clearInterval(iv); r(); } }, 16); }); f(); }
async function event(id) {
  G.mode = 'talk'; release(); if (id === 'boss') return boss(); if (id === 'owl') return owlFight();
  const s = STORY[id]; await wipe(() => G.scene = id); await say(s.mem); await wipe(() => G.scene = null); G.mode = 'talk'; F.ghost = id; await say(s.after); F.ghost = null;
  save.events.push(id); save.party.push(id); save.hp[id] = maxHp(id); se('win'); spark(F.x, F.y - 50, 40, '#ffe0a0', 260, 0); hud(); store(); toast(CH[id].name + ' が仲間になった', 4000); G.mode = 'field';
}
async function owlFight() {
  const s = STORY.owl; Snd.song(''); healAll(); await say(s.before); await wipe(() => {}); if (!await battle(['owl'], 0, true)) return over();
  Snd.song('field'); await wipe(() => G.scene = 'ort'); await say(s.mem); await wipe(() => G.scene = null); G.mode = 'talk'; await say(s.after);
  save.events.push('owl'); save.star = 1; healAll(); F.safe = { x: F.x, y: F.y }; F.inv = 1.6; se('win'); spark(F.x, F.y - 50, 40, '#cfe0ff', 260, 0); hud(); store(); toast('「星図」 毎ターン、共鳴が20たまった状態で始まる', 5500); G.mode = 'field';
}
async function encounter(e, adv) { G.mode = 'talk'; release(); se('enc'); const win = await wipe(() => {}).then(() => battle(e.g, adv)); if (!win) return over(); rec().foes.push(e.i); F.foes = F.foes.filter(q => q !== e); F.inv = 1.6; Snd.song('field'); G.mode = 'field'; G.wipe = 1; hud(); }
async function over() { Snd.song(''); const c = await menu('<h2>灯は途絶えた</h2><p>鐘の余韻だけが、暮れ空に残っている。</p>', ['記録からやり直す', 'タイトルへ']); if (c) title(); else { const s = load() || fresh(); enter(s); healAll(); hud(); } }
async function boss() {
  Snd.song(''); healAll(); await say(STORY.boss); await wipe(() => {}); const win = await battle(['priest'], 0, true); if (!win) return over();
  Snd.song('field'); await wipe(() => G.scene = 'isel'); await say(STORY.truth.mem); await wipe(() => G.scene = 'dusk'); await say(STORY.truth.after);
  const c = await menu('<h2>大鐘の綱が、手の中にある</h2><p>鳴らせば朝が来る。ここにいる全員が、旅立つ。</p>', ['鐘を鳴らす', '鳴らさない']), k = c ? 'dusk' : 'dawn';
  if (!c) { se('big'); flash = 1; flashC = '#fff6dc'; G.scene = 'dawn'; } G.end = T; await say(STORY[k]);
  try { localStorage.removeItem(SAVE); } catch {} await menu(`<h2>${c ? '結末　終わらない夕焼け' : '結末　おはよう'}</h2><p>遊んでくれてありがとう。${c ? '鐘を鳴らす' : '鳴らさない'}結末もあります。</p>`, ['タイトルへ']); title();
}

// ---- 戦闘 ----
async function battle(kinds, adv, isBoss) {
  const k = 1 + .1 * (save.lv - 1) + .3 * (save.party.length - 2);
  const tight = VH > VW; hush(); // 縦画面では隊列を詰め、その分だけ大きく映す
  B = { tight, res: 0, timer: 0, tmax: 1, hits: 0, gems: 0, turn: 0, phase: 'intro', tgt: 0, atk: null, fin: null, isBoss, over: false,
    pcs: save.party.map((id, i) => ({ id, c: CH[id], x: 460, y: 0, hx: tight ? 96 + i * 46 : 120 + i * 62, z: [6, 30, 0, 26][i], hp: Math.max(1, save.hp[id]), ap: 0, n: 0, ct: 0, busy: 0, cur: [...POSE.ready], pose: 'ready', flash: 0 })),
    foes: kinds.map((id, i) => { const f = FOE[id], hp = Math.round(f.big ? f.hp : f.hp * k), x = f.big ? (tight ? -158 : -170) : tight ? -84 - i * 76 : -90 - i * 96; return { id, f, x, hx: x, y: f.alt, z: f.big ? 14 : [4, 26, 10][i], vy: 0, hp, max: hp, show: hp, guard: f.guard || 0, k: 0, flash: 0, t: i * 2, cur: [...POSE.ready], pose: 'ready', knock: 0, dead: 0 }; }) };
  const b = B; G.mode = 'battle'; G.scene = null; $('bat').hidden = false; cards(); Snd.song(isBoss ? 'boss' : 'battle');
  b.pcs.forEach((p, i) => { p.pose = 'run'; wait(i * .07).then(() => tween(p, { x: p.hx }, .5)).then(() => p.pose = 'ready'); });
  if (adv) toast(adv > 0 ? '先制！ 共鳴 +40' : '不意打ちを受けた！', 1800); await wait(1);
  if (adv < 0) await foeTurn(b);
  while (true) {
    if (b.pcs.every(p => p.hp <= 0)) { b.phase = 'end'; save.party.forEach(q => save.hp[q] = 1); await wait(1); $('bat').hidden = true; G.mode = 'talk'; return false; }
    b.turn++; b.res = Math.max(save.star ? 20 : 0, b.turn === 1 && adv > 0 ? 40 : b.carry || 0); b.carry = 0; b.hits = 0; b.timer = 0; b.pass = false; b.first = true;
    b.pcs.forEach(p => { p.n = 0; p.acted = 0; p.buf = 0; p.ct = Math.max(0, p.ct - 1); p.ap = p.hp > 0 ? MOVES[p.id].length : 0; }); b.foes.forEach(e => { e.guard = e.f.guard || 0; e.knock = 0; });
    b.phase = 'player';
    await until(() => !b.pcs.some(p => p.busy) && !b.fin && (alive(b).length === 0 || b.pass || (b.pcs.every(p => p.ap <= 0) && !(b.res >= 100 && b.timer > 0 && b.pcs.some(canFin)))));
    b.phase = 'mid'; await wait(.35); if (!alive(b).length) break; b.res = 0; await foeTurn(b);
  }
  b.phase = 'end'; b.pcs.forEach(p => { if (p.hp > 0) p.pose = 'win'; }); se('win'); Snd.song('');
  const exp = b.foes.reduce((s, e) => s + e.f.exp, 0) + b.gems * 2; save.exp += exp; let up = 0; b.pcs.forEach(p => save.hp[p.id] = Math.max(1, p.hp));
  while (save.exp >= save.lv * 90) { save.exp -= save.lv * 90; save.lv++; up++; } if (up) healAll(); toast(`勝利　経験値 ${exp}（光晶 ${b.gems}個）${up ? `　レベル ${save.lv} に上がった` : ''}`, 3600);
  await wait(2); $('bat').hidden = true; G.mode = 'talk'; return true;
}
const alive = b => b.foes.filter(e => e.hp > 0), canFin = p => p.hp > 0 && p.ct <= 0 && p.acted;
function target() { const a = alive(B); if (!a.length) return null; if (!(B.foes[B.tgt]?.hp > 0)) B.tgt = B.foes.indexOf(a[0]); return B.foes[B.tgt]; }
function press(i) {
  const b = B, p = b?.pcs[i]; if (!p || paused || p.hp <= 0) return;
  if (b.phase === 'foe') { if (b.atk && b.atk.tg.includes(p) && p.gt == null) { p.gt = T; p.pose = 'guard'; } return; }
  if (b.phase !== 'player' || b.fin || !target()) return;
  if (b.res >= 100 && canFin(p)) { b.fin = { p, q: 1 }; return; }
  if (p.ap <= 0) return; if (p.busy) { p.buf = 1; return; } attack(b, p);
}
const reach = (id, pose, d = 56) => spriteOf(id)?.reach?.[pose] ?? d;
async function attack(b, p) {
  p.busy = 1; p.acted = 1;
  do {
    p.buf = 0; const m = MOVES[p.id][p.n++]; p.ap--; let e = target(); if (!e) break;
    if (!m.cast) { const tx = e.x + (e.f.big ? 36 : 0) + reach(p.id, m.pose) + b.pcs.indexOf(p) * 7; if (Math.abs(p.x - tx) > 12) { p.pose = 'run'; await tween(p, { x: tx }, p.id === 'gald' ? .24 : .15); } } else tween(p, { x: p.hx - 30 }, .15);
    p.pose = m.cast ? 'ready' : 'wind'; p.move = m.pose; p.span = m.wind; await wait(m.wind); p.pose = m.pose; p.span = m.hits * m.gap + .09; se(m.cast ? 'magic' : 'swing');
    if (m.hop) p.y = Math.max(m.hop, e.f.big ? 0 : e.y * .8);
    if (!m.cast) fx.push({ k: 'arc', x: p.x - reach(p.id, m.pose) + 22, y: p.y + 48, z: p.z, up: m.up > 0, l: .2, m: .2, c: p.id === 'nephi' ? '#ffe48a' : p.id === 'gald' ? '#ffb7a0' : '#d8fff4', r: p.id === 'gald' ? 84 : 62 });
    for (let i = 0; i < m.hits; i++) { e = target(); if (!e) break; if (m.cast) fx.push({ k: m.name === '星屑' ? 'star' : 'circ', e, l: .3, m: .3, c: '#9fd8ff' }); strike(b, p, e, m); await wait(m.gap); }
    await wait(.09); if (p.y) await tween(p, { y: 0 }, .1);
  } while (p.buf && p.ap > 0 && target());
  p.pose = 'ready'; if (p.x < p.hx - 5) { p.pose = 'jump'; await tween(p, { x: p.hx }, .2); p.pose = 'ready'; } p.busy = 0;
}
function strike(b, p, e, m, fin) {
  const cy = e.f.big ? 110 : e.f.h * .5; if (!fin && !e.f.big && (e.y < m.lo || e.y > m.hi)) { num(e.x, e.y + e.f.h, '届かない', '#c9d6d2', .7); return; }
  let d = atk(p.id) * m.pow * rnd(1.12, .92), r = m.res, blocked = false; const air = e.y > (e.f.alt || 0) + 14 && !e.f.big;
  if (e.guard > 0 && !air && !fin) { if (m.brk) { e.guard = 0; num(e.x, e.y + e.f.h + 22, 'ガード崩し', '#ffb7a0', .9); } else { blocked = true; d *= .2; r *= .3; } }
  b.hits++; d *= 1 + Math.min(.6, b.hits * .015); d = Math.max(1, Math.round(d)); e.hp -= d; e.flash = .12; e.shk = 7; b.res = Math.min(100, b.res + r);
  if (b.res >= 100 && !b.ready) { b.ready = true; se('full'); } if (b.res < 100) b.ready = false; b.timer = b.tmax = b.res >= 100 ? 4 : 2.4;
  num(e.x, e.y + cy + 34, d, blocked ? '#9fb3b1' : fin ? '#ffe48a' : '#fff6e4', fin || m.pow > 1.3 ? 1.35 : 1); parts.push({ hit: 1, wx: e.x, wy: e.y + cy, z: e.z, l: .16, m: .16, c: blocked ? '#b8cfce' : '#fff1cf', a: rnd(TAU) });
  bspark(e.x, e.y + cy, e.z, blocked ? 3 : 7, blocked ? '#b8cfce' : '#ffc88a');
  if (air) { b.gems++; bspark(e.x, e.y + cy, e.z, 4, '#8fe3d6'); }
  if (!blocked && !e.f.big && !fin) { if (m.up > 0) { e.vy = m.up; } else if (m.up < 0) { e.vy = m.up; e.knock = 1; } else if (air) e.vy = 200; }
  e.pose = 'hurt'; e.ht = .35; stop = Math.max(stop, m.pow > 1.3 ? .07 : .03); shake = Math.max(shake, m.pow > 1.3 ? 9 : 4); se(blocked ? 'block' : m.pow > 1.3 ? 'heavy' : 'hit');
  if (e.hp <= 0 && !e.dead) { e.dead = T; bspark(e.x, e.y + cy, e.z, 34, '#ffb07a'); }
}
const bspark = (x, y, z, n, c) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(330, 60); parts.push({ b: 1, x, y: -y + z, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, g: 700, l: rnd(.6, .2), m: .6, c, r: rnd(7, 3) }); } };
async function finish(b) {
  const p = b.fin.p, f = FIN[p.id]; b.fin = { p, f, t0: T, cut: 1 }; p.ct = 3; p.busy = 1; b.res = 0; b.ready = false; p.pose = 'cast'; se('cut'); await wait(1.25);
  b.fin.cut = 0; b.fin.t1 = T; if (p.id === 'gald' || p.id === 'nephi') { p.pose = 'thrust'; await tween(p, { x: b.tight ? -250 : -330 }, .22); } if (p.id === 'isel') se('big'); await wait(.35);
  for (let i = 0; i < f.hits; i++) { const a = alive(b); if (!a.length) break; a.forEach((e, j) => { const r = b.res; strike(b, p, e, { pow: f.pow * (a.length > 1 ? .72 : 1), res: j ? 0 : f.res }, true); if (!e.f.big) e.vy = 160; if (j) b.res = Math.max(r, b.res); }); await wait(p.id === 'gald' ? .26 : p.id === 'nephi' ? .075 : .15); }
  if (!calm) { flash = .7; flashC = f.col; } shake = 16; await wait(.4); p.pose = 'jump'; await tween(p, { x: p.hx }, .3); p.pose = 'ready'; p.busy = 0; b.fin = null; if (b.res > 0) b.timer = b.tmax = b.res >= 100 ? 4 : 2.6;
}
async function foeTurn(b) {
  b.phase = 'foe'; for (const e of alive(b)) for (let r = 0; r < (e.f.big && e.hp < e.max * .55 ? 3 : e.f.big ? 2 : e.f.times || 1); r++) {
    const up = b.pcs.filter(p => p.hp > 0); if (!up.length) return; await until(() => e.y <= (e.knock ? 0 : e.f.alt) + 1); e.knock = 0;
    const all = e.f.big && (b.turn + r) % 2 === 0, tg = all ? up : [up[Math.floor(rnd(up.length))]], dur = e.f.wind * rnd(1.15, .9) + (all ? .5 : 0); up.forEach(p => p.gt = null);
    b.atk = { e, tg, t0: T, dur, all }; e.pose = 'wind'; e.kt = .9; if (all) toast(e.f.all + '　全員を狙っている', 1300); else if (!e.f.big && !e.f.far) await0(tween(e, { x: Math.min(...up.map(p => p.hx)) - reach(e.id, 'slash', 62) }, dur * .82));
    await wait(dur - .06); e.pose = 'slash'; e.kt = -1; se(all ? 'big' : e.f.far ? 'magic' : 'swing'); if (e.f.far) tg.forEach(p => fx.push({ k: 'star', e: { x: p.x, y: 0, z: p.z, f: {} }, l: .3, m: .3, c: '#9fd8ff' })); await wait(.06);
    for (const p of tg) { const lead = p.gt == null ? 9 : b.atk.t0 + dur - p.gt; let d = e.f.atk * (1 + .1 * (save.lv - 1)) * rnd(1.1, .9) * (all ? .75 : 1);
      if (lead < .13) { d = 0; num(p.x, 120, '見切り', '#8fe3d6', 1.2); b.carry = Math.min(60, (b.carry || 0) + 20); se('parry'); } else if (lead < .38) { d *= .3; num(p.x, 120, 'ガード', '#d6e6e2', .9); se('block'); } else { p.pose = 'hurt'; se('hurt'); shake = 8; if (p.gt != null) num(p.x, 124, '早い！', '#ffb7a0', .8); }
      d = Math.round(d); p.hp = Math.max(0, p.hp - d); if (d) num(p.x, 92, d, '#ff9a80', 1.1); p.flash = .12; bspark(p.x, 50, p.z, 8, d ? '#ff9a80' : '#8fe3d6'); }
    b.atk = null; await wait(.32); tg.forEach(p => p.pose = p.hp > 0 ? 'ready' : 'down'); e.kt = 0; e.pose = 'ready'; if (!e.f.far) await tween(e, { x: e.hx }, .22); else await wait(.15);
  }
  await wait(.2);
}
const await0 = p => { p.catch(() => {}); };
function potion() { const b = B; if (!b || b.phase !== 'player' || b.fin || save.pot < 1 || b.pcs.some(p => p.busy)) return; save.pot--; se('heal'); b.pcs.forEach(p => { const m = maxHp(p.id), h = Math.round(m * .45); if (p.hp <= 0) p.pose = 'ready'; p.hp = Math.min(m, p.hp + h); num(p.x, 100, h, '#a5f0c0'); }); }
function endTurn() { if (B?.phase === 'player' && !B.fin && !B.pcs.some(p => p.busy)) B.pass = true; }
function aim(d) { if (B?.phase !== 'player') return; const n = B.foes.length; for (let i = 0; i < n; i++) { B.tgt = (B.tgt + d + n) % n; if (B.foes[B.tgt].hp > 0) return; } }

let cardEls = [], foeEls = [];
function cards() { $('foes').innerHTML = B.foes.length > 1 ? B.foes.map(e => `<button><span>${e.f.name}</span><span class="bar"><i></i></span></button>`).join('') : ''; foeEls = [...$('foes').children].map((el, i) => { el.onpointerdown = e => { e.preventDefault(); if (B.phase === 'player' && B.foes[i].hp > 0) B.tgt = i; }; return { el, bar: el.querySelector('i') }; });
  $('cards').innerHTML = B.pcs.map((p, i) => `<button data-i="${i}"><span class="k">${KEYS[i]}</span><strong>${p.c.name}</strong><span class="bar" style="display:block"><i></i></span><small></small><small></small></button>`).join(''); cardEls = [...$('cards').children].map(el => ({ el, bar: el.querySelector('i'), s: el.querySelectorAll('small') })); cardEls.forEach(({ el }, i) => { el.onpointerdown = e => { e.preventDefault(); Snd.init(); press(i); }; }); }
const set = (el, k, v) => { if (el[k] !== v) el[k] = v; };
function ui() {
  const b = B; b.pcs.forEach((p, i) => { const c = cardEls[i], m = maxHp(p.id), mv = MOVES[p.id][p.n], fin = b.phase === 'player' && b.res >= 100 && canFin(p) && !b.fin, dan = b.phase === 'foe' && b.atk?.tg.includes(p) && p.gt == null;
    set(c.el, 'className', fin ? 'fin' : dan ? 'danger' : p.hp <= 0 || (b.phase === 'player' && p.ap <= 0) ? 'off' : ''); const w = Math.round(p.hp / m * 100) + '%'; if (c.w !== w) c.bar.style.width = c.w = w; set(c.s[0], 'textContent', `${p.hp} / ${m}`);
    set(c.s[1], 'textContent', p.hp <= 0 ? '戦闘不能' : fin ? '決め技！' : dan ? 'ガード！' : p.ap > 0 && mv ? `${mv.name} ${'●'.repeat(p.ap)}` : '行動済み'); });
  const now = b.phase === 'player' ? target() : null; foeEls.forEach((c, i) => { const e = b.foes[i], w = Math.max(0, e.hp) / e.max * 100 + '%'; set(c.el, 'className', e.hp <= 0 ? 'off' : e === now ? 'on' : ''); if (c.w !== w) c.bar.style.width = c.w = w; });
  set($('resn'), 'textContent', String(Math.round(b.res))); $('resb').style.width = b.res + '%'; $('time').style.width = b.timer > 0 && b.phase === 'player' ? b.timer / b.tmax * 100 + '%' : 0; set($('hits'), 'textContent', b.hits > 1 ? b.hits + ' ヒット' : ''); set($('bpot'), 'textContent', '薬 ' + save.pot);
}
function battleStep(dt) {
  const b = B; if (b.fin?.q && !b.pcs.some(p => p.busy)) finish(b);
  if (b.phase === 'player' && !b.fin && b.timer > 0) { b.timer -= dt; if (b.timer <= 0) { b.res = 0; b.ready = false; b.hits = 0; } }
  for (const p of b.pcs) { p.flash -= dt; blend(p.cur, p.pose === 'run' ? runPose(T * 17) : POSE[p.hp <= 0 ? 'down' : p.pose], dt * (p.pose === 'ready' ? 12 : 30)); }
  for (const e of b.foes) { e.flash -= dt; e.t += dt; e.shk = Math.max(0, (e.shk || 0) - dt * 40); e.show = lerp(e.show, Math.max(0, e.hp), 1 - Math.exp(-dt * 6)); e.k = lerp(e.k, e.kt || 0, 1 - Math.exp(-dt * 14)); if (e.ht > 0 && (e.ht -= dt) <= 0 && e.pose === 'hurt') e.pose = 'ready'; blend(e.cur, POSE[e.pose], dt * 18);
    const fl = e.knock || e.y > e.f.alt + 1 ? (e.knock ? 0 : e.f.alt) : e.f.alt; if (e.y > fl || e.vy > 0) { e.vy -= 1500 * dt; e.y += e.vy * dt; if (e.y <= fl) { e.y = fl; e.vy = 0; } } else if (e.y < e.f.alt && !e.knock) e.y = Math.min(e.f.alt, e.y + 140 * dt); }
  ui();
}

// ---- 描画 ----
const foeDraw = (id, t, cur, k, pose, step) => id === 'priest' ? priest(g, t, k, pose, step) : sprite(g, id, pose, t, step) || (id === 'wraith' ? wraith(g, t, k) : id === 'crow' ? crow(g, t) : id === 'lamp' ? lamp(g, t, k) : id === 'scribe' ? scribe(g, t, k) : id === 'owl' ? owl(g, t, k) : fig(g, CH.armor, cur, t));
function shadow(x, y, r) { g.fillStyle = 'rgba(6,14,16,.45)'; g.beginPath(); g.ellipse(x, y, r, r * .2, 0, 0, TAU); g.fill(); }
function drawField(dt) {
  const f = F, tx = clamp(f.x - VW * .42 + f.face * 40, -120, MAP.end + 60 - VW), ty = f.y - VH * (VH > VW ? .56 : .66); f.cx = lerp(f.cx, tx, 1 - Math.exp(-dt * 5)); f.cy = lerp(f.cy, ty, 1 - Math.exp(-dt * 5)); const cx = f.cx, cy = f.cy;
  backdrop(g, VW, VH, cx, cy, T); g.save(); g.translate(-cx, -cy); const vis = (x, w) => x + w > cx - 80 && x < cx + VW + 80;
  for (const [x, h, br, y = 0] of MAP.columns) if (vis(x, 0)) column(g, x, y, h, br);
  if (!save.at && vis(6190, 300) && pic('world/column') && pic('world/ledge')) { column(g, 6040, -420, 330); column(g, 6340, -420, 330); stone(g, 6010, -776, 360, 20); bellShape(g, 6190, -750, 4.6, 0, T); }
  else if (!save.at && vis(6180, 200)) { g.strokeStyle = '#1a2b2f'; g.lineWidth = 16; g.beginPath(); g.moveTo(6030, -420); g.lineTo(6050, -760); g.lineTo(6330, -760); g.lineTo(6350, -420); g.stroke(); bellShape(g, 6190, -750, 4.6, 0, T); }
  MAP.bells.forEach((b, i) => { if (!vis(b.x, 0)) return; g.strokeStyle = '#1a2b2f'; g.lineWidth = 4; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y - 700); g.stroke(); bellShape(g, b.x, b.y, 1, f.lit[i] > 0, T); b.to.forEach(([x, y, w]) => { const l = f.lit[i], a = l > 2 ? 1 : l > 0 ? .4 + .5 * Math.abs(Math.sin(l * 9)) : 0; if (a) { g.globalAlpha = a; glow(g, x + w / 2, y + 6, w * .7, '#ffd58a', .7); g.fillStyle = '#ffe9bd'; g.fillRect(x, y, w, 7); g.fillStyle = '#e2a83e'; g.fillRect(x + 5, y + 7, w - 10, 5); g.globalAlpha = 1; } else { g.strokeStyle = 'rgba(255,225,170,.35)'; g.lineWidth = 2; g.setLineDash([6, 8]); g.strokeRect(x, y, w, 10); g.setLineDash([]); } }); });
  for (const s of MAP.solid) if (vis(s[0], s[2])) stone(g, ...s); for (const [x, y, w] of MAP.thin) if (vis(x, w)) { stone(g, x, y, w, 24); if (themed('world/ledge')) continue; g.fillStyle = THEME[theme].stone[1]; g.beginPath(); g.moveTo(x + 6, y + 24); g.lineTo(x + w * .5, y + 46); g.lineTo(x + w - 6, y + 24); g.fill(); }
  if (MAP.gate && vis(MAP.gate.x, 60)) gate(MAP.gate, Math.abs(f.x - MAP.gate.x) < 70 && Math.abs(f.y - MAP.gate.y) < 30);
  MAP.saves.forEach(s => { if (!vis(s.x, 0)) return; glow(g, s.x, s.y - 34, 90 + Math.sin(T * 8) * 6, '#ff9a5a', .8); const p = pic('world/brazier'); if (p) return prop(g, p, 4, Math.floor(T * 8) % 4, p.width / 8, p.height - 1, s.x, s.y); path(g, [[s.x - 20, s.y - 26], [s.x - 12, s.y - 10], [s.x - 5, s.y], [s.x + 5, s.y], [s.x + 12, s.y - 10], [s.x + 20, s.y - 26]], '#4d3a30'); for (let i = -1; i < 2; i++) { const h = 24 + Math.sin(T * 11 + i * 2) * 6 - Math.abs(i) * 8; path(g, [[s.x + i * 8 - 7, s.y - 26], [s.x + i * 8 - 6, s.y - 26 - h * .6, s.x + i * 8 + 1, s.y - 28 - h], [s.x + i * 8 + 8, s.y - 26 - h * .5, s.x + i * 8 + 7, s.y - 26]], i ? '#e8653c' : '#ffd58a', null); } });
  MAP.chests.forEach((c, i) => { if (!vis(c.x, 0)) return; const o = rec().chests.includes(i); if (!o) glow(g, c.x, c.y - 14, 44, '#ffd58a', .5); const p = pic('world/chest'); if (p) return prop(g, p, 2, o ? 1 : 0, p.width / 4, p.height - 1, c.x, c.y); path(g, [[c.x - 19, c.y], [c.x - 19, c.y - 18], [c.x + 19, c.y - 18], [c.x + 19, c.y]], '#7a4a2f'); path(g, o ? [[c.x - 19, c.y - 18], [c.x - 22, c.y - 34], [c.x + 16, c.y - 34], [c.x + 19, c.y - 18]] : [[c.x - 19, c.y - 18], [c.x - 19, c.y - 31, c.x, c.y - 31], [c.x + 19, c.y - 31, c.x + 19, c.y - 18]], o ? '#3a2318' : '#93603c'); g.fillStyle = '#e2b95a'; g.fillRect(c.x - 4, c.y - 21, 8, 9); });
  for (const e of MAP.events) if (e.id !== 'boss' && e.id !== 'owl' && !save.events.includes(e.id) && vis(e.x, 0)) { const y = e.y; glow(g, e.x + 70, y - 60 + Math.sin(T * 2) * 8, 70, '#8fe3d6', .8); const p = pic('world/soul'); if (p) { prop(g, p, 4, Math.floor(T * 7) % 4, p.width / 8, p.height / 2, e.x + 70, y - 60 + Math.sin(T * 2) * 8); continue; } g.fillStyle = '#eafffb'; g.beginPath(); g.arc(e.x + 70, y - 60 + Math.sin(T * 2) * 8, 7, 0, TAU); g.fill(); }
  for (const e of f.foes) if (vis(e.x, 0)) { shadow(e.x, e.y + 2, 24); g.save(); g.translate(e.x + (e.stun > 0 ? Math.sin(T * 50) * 1.5 : 0), e.y - (FOE[e.k]?.alt || 0) * .55); g.scale(e.face * .85, .85); foeDraw(e.k || 'wraith', e.stun > 0 ? 1 : e.t, e.cur, 0, e.stun > 0 ? 'hurt' : 'walk'); g.restore(); if (e.stun > 0) { g.strokeStyle = '#9fd8ff'; g.lineWidth = 2; g.beginPath(); g.ellipse(e.x, e.y - 90, 20, 6, 0, T * 6, T * 6 + 4.6); g.stroke(); } }
  if (f.ghost) { g.save(); g.translate(f.x + 74, f.y); g.scale(-.8, .8); g.globalAlpha = .88; actor(g, f.ghost, 'idle', POSE.idle, T); g.restore(); glow(g, f.x + 74, f.y - 40, 90, '#8fe3d6', .35); }
  if (f.gnd) shadow(f.x, f.y + 2, 20); if (f.inv <= 0 || Math.sin(T * 40) > -.4) { g.save(); g.translate(f.x, f.y + 1); g.scale(f.face * .8, .8); const s = spriteOf('isel'), v = Math.abs(f.vx), pose = !f.gnd ? (f.vy < 0 ? 'jump' : 'fall') : f.cast > 0 ? 'bell' : v > 40 ? 'run' : 'idle'; actor(g, 'isel', pose, f.cur, T, v / 290, pose === 'bell' ? 1 - f.cast / .3 : pose === 'run' && s ? f.ph / .042 / s.stride % 1 : undefined); g.restore(); }
  if (f.ring) { const a = 1 - f.ring.r / 215; g.strokeStyle = `rgba(255,232,180,${a})`; g.lineWidth = 6 * a + 1; for (const q of [1, .82, .6]) { g.beginPath(); g.arc(f.ring.x, f.ring.y, f.ring.r * q, 0, TAU); g.stroke(); } }
  drawParts(); g.restore();
  for (let i = 0; i < 26; i++) { const x = ((i * 137 + T * (12 + i % 5 * 5) - cx * (.5 + i % 3 * .3)) % (VW + 40) + VW + 40) % (VW + 40) - 20, y = (i * 71 + Math.sin(T * .7 + i) * 24 + VH - cy * .3 % VH) % VH; g.fillStyle = `rgba(255,214,160,${.25 + .3 * Math.abs(Math.sin(T + i))})`; g.beginPath(); g.arc(x, y, 1.2 + i % 3 * .7, 0, TAU); g.fill(); }
}
function gate(d, near) {
  const c = d.to ? '#9fb4ff' : '#ffd58a'; glow(g, d.x, d.y - 50, near ? 120 : 80, c, near ? .9 : .45); const p = pic('world/gate'); if (p) prop(g, p, 2, near ? 1 : 0, p.width / 4, p.height - 1, d.x, d.y);
  else { path(g, [[d.x - 38, d.y], [d.x - 38, d.y - 62], [d.x - 38, d.y - 104, d.x, d.y - 112], [d.x + 38, d.y - 104, d.x + 38, d.y - 62], [d.x + 38, d.y]], '#6b7698', OUT, 3); path(g, [[d.x - 27, d.y], [d.x - 27, d.y - 60], [d.x - 27, d.y - 92, d.x, d.y - 98], [d.x + 27, d.y - 92, d.x + 27, d.y - 60], [d.x + 27, d.y]], near ? '#dfe6ff' : '#1b2447', OUT, 2); }
  if (near) text(touch ? '「鐘」で扉を開く' : 'Xで扉を開く', d.x, d.y - 126, legible(15), '#fff6e4');
}
function drawParts() { for (const p of parts) { const a = p.l / p.m; if (p.hit) { g.save(); g.translate(p.wx, -p.wy + p.z); g.rotate(p.a); g.fillStyle = p.c; const r = 46 * (1.3 - a), w = 9 * a; for (let i = 0; i < 2; i++) { g.rotate(1.57); g.beginPath(); g.moveTo(-r, 0); g.lineTo(0, w); g.lineTo(r, 0); g.lineTo(0, -w); g.fill(); } g.restore(); } else glow(g, p.x, p.y, p.r * 1.7 * a + 1, p.c, a * 1.4); } }
// 戦闘の原点は画面中央。人物と技だけを反転し、文字とゲージは正向きに描く。
const battleX = x => -x, battleY = () => VH > VW ? VH * .56 : VH * .64, zoom = () => VH > VW ? VW / (B.tight ? 560 : 720) : 1;
// 画面上で13px未満にならない文字サイズ
const legible = (n, z = 1) => Math.max(n, 13 * VW / CW / z);
function drawBattle() {
  const b = B, gy = battleY(), z = zoom(); backdrop(g, VW, VH, (F?.cx || 0) + 300, b.isBoss ? -420 : 0, T);
  if (b.isBoss && !save.at) bellShape(g, VW / 2, gy - 400, 6.5, 0, T); if (b.isBoss && save.at) { g.strokeStyle = 'rgba(255,233,168,.5)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(VW / 2, gy - 210, 190 - i * 34, 190 - i * 34, 0, T * .2 * (i % 2 ? 1 : -1), T * .2 * (i % 2 ? 1 : -1) + 5); g.stroke(); } } for (const s of [-1, 1]) { column(g, VW / 2 + s * 330, gy - 8, 330); column(g, VW / 2 + s * 455, gy + 4, 400); }
  const q = g.createLinearGradient(0, gy - 26, 0, VH); (save.at ? ['#66719f', '#303c6b', '#10183a'] : ['#7c6a5e', '#3c5355', '#10272c']).forEach((c, i) => q.addColorStop([0, .16, 1][i], c)); g.fillStyle = q; g.fillRect(0, gy - 26, VW, VH); g.fillStyle = THEME[theme].stone[3]; g.fillRect(0, gy - 26, VW, 2);
  g.strokeStyle = 'rgba(10,24,27,.4)'; g.lineWidth = 2; g.beginPath(); for (let i = -9; i < 10; i++) { g.moveTo(VW / 2 + i * 70, gy - 25); g.lineTo(VW / 2 + i * 190, VH); } for (const y of [-12, 12, 50, 104, 180]) { g.moveTo(0, gy + y); g.lineTo(VW, gy + y); } g.stroke();
  const fin = b.fin?.f; if (fin) { g.fillStyle = 'rgba(8,18,21,.62)'; g.fillRect(0, 0, VW, VH); }
  g.save(); g.translate(VW / 2, gy); g.scale(z, z); g.save(); g.scale(-1, 1); if (fin && !b.fin.cut) finBack(b);
  const L = [...b.pcs.map(p => ({ z: p.z, p })), ...b.foes.map(e => ({ z: e.z, e }))].sort((a, c) => a.z - c.z);
  for (const { p, e } of L) {
    if (p) { shadow(p.x, p.z, 26); g.save(); g.translate(p.x, p.z - p.y); g.scale(-1.12, 1.12); if (p.seen !== p.pose) { p.seen = p.pose; p.since = T; } const s = spriteOf(p.id), chant = p.pose === 'ready' && p.busy && p.move === 'cast', wound = (p.pose === 'wind' || chant) && s?.anim['wind:' + p.move] ? 'wind:' + p.move : p.pose, once = p.pose === 'win' ? .5 : p.busy && !b.fin && (chant || /wind|thrust|rise|slash|cast/.test(p.pose)) ? p.span : 0; actor(g, p.id, p.hp <= 0 ? 'down' : wound, p.cur, T + p.z, p.pose === 'run' ? 1 : 0, once ? clamp((T - p.since) / once, 0, 1) : undefined); g.restore(); if (p.flash > 0) glow(g, p.x, p.z - p.y - 50, 70, '#ffb7a0', .8); }
    else { const a = e.dead ? clamp(1 - (T - e.dead) / .7, 0, 1) : 1; if (!a) continue; g.globalAlpha = a; shadow(e.x, e.z, e.f.big ? 84 : 28); g.save(); g.translate(e.x + rnd(e.shk || 0, -(e.shk || 0)), e.z - e.y - (e.dead ? (1 - a) * 30 : 0)); g.scale(e.f.big ? 1.12 : 1.15, e.f.big ? 1.12 : 1.15); if (!e.f.big && e.pose === 'hurt') g.rotate(-.2); foeDraw(e.id, e.t, e.cur, e.k, e.pose, e.pose === 'wind' && b.atk ? clamp((T - b.atk.t0) / b.atk.dur, 0, 1) : e.pose === 'slash' && b.atk ? clamp((T - b.atk.t0 - b.atk.dur) / .25, 0, 1) : undefined); g.restore(); if (e.flash > 0) glow(g, e.x, e.z - e.y - (e.f.big ? 110 : 44), e.f.big ? 150 : 80, '#ffffff', .8); g.globalAlpha = 1; }
  }
  for (const f of fx) { const a = f.l / f.m; if (f.k === 'arc') { g.save(); g.translate(f.x, f.z - f.y); g.globalAlpha = a; const s = f.up ? .5 : 3.6, k = 1 - a; g.beginPath(); g.arc(0, 0, f.r, s + 1 + k, s + 3.1 + k); g.arc(-10, f.up ? 6 : -6, f.r * .8, s + 3.1 + k, s + 1 + k, true); g.fillStyle = f.c; g.fill(); g.restore(); } else { const x = f.e.x, y = f.e.z - f.e.y - (f.e.f.big ? 110 : 40); if (f.k === 'star') { g.strokeStyle = f.c; g.lineWidth = 7 * a; g.beginPath(); g.moveTo(x + 150 * (1 - a) + 30, y - 260); g.lineTo(x, y); g.stroke(); glow(g, x, y, 80, f.c, a); } else { g.strokeStyle = f.c; g.lineWidth = 3; g.globalAlpha = a; g.beginPath(); g.ellipse(x, y + 44, 74, 20, 0, 0, TAU); g.ellipse(x, y + 44, 54, 14, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; glow(g, x, y + 20, 100, f.c, a * .8); } } }
  drawParts(); if (fin && !b.fin.cut) finFront(b);
  g.restore();
  g.textAlign = 'center'; g.lineJoin = 'round';
  for (const e of b.foes) if (e.hp > 0) { const x = battleX(e.x), w = e.f.big ? (b.tight ? 210 : 230) : 70, y = e.f.big ? e.z + 14 : e.z - e.y - e.f.h * 1.15 - 34; g.fillStyle = '#0a1a1d'; g.fillRect(x - w / 2 - 2, y, w + 4, 9); g.fillStyle = '#fff1d6'; g.fillRect(x - w / 2, y + 2, w * e.show / e.max, 5); g.fillStyle = '#d9513c'; g.fillRect(x - w / 2, y + 2, w * Math.max(0, e.hp) / e.max, 5); if (e.guard > 0) { path(g, [[x - w / 2 - 20, y - 4], [x - w / 2 - 6, y - 4], [x - w / 2 - 7, y + 9, x - w / 2 - 13, y + 13], [x - w / 2 - 19, y + 9, x - w / 2 - 20, y - 4]], '#b8cfce', OUT, 2); }
    if (b.phase === 'player' && !fin && e === target()) { text(e.f.name, x, y + (e.f.big ? 14 + legible(15, z) : -8), legible(15, z), '#fbeedb'); if (!e.f.big) { const by = Math.sin(T * 6) * 3; const ty = y - 11 - legible(15, z) + by; path(g, [[x - 9, ty - 12], [x + 9, ty - 12], [x, ty]], '#d9513c', '#fff1d6', 2); } } }
  if (b.atk) { const k = clamp((T - b.atk.t0) / b.atk.dur, 0, 1); for (const p of b.atk.tg) { const y = p.z - 56; g.lineWidth = 4; g.strokeStyle = '#fff1d6'; g.beginPath(); g.arc(battleX(p.x), y, 34, 0, TAU); g.stroke(); g.lineWidth = 5; g.strokeStyle = p.gt != null ? '#8b9c9d' : k > .72 ? '#ffd24a' : '#ff6a4d'; g.beginPath(); g.arc(battleX(p.x), y, 34 + (1 - k) * 90, 0, TAU); g.stroke(); } }
  for (const n of nums) { g.globalAlpha = clamp(n.l * 3, 0, 1); text(n.s, battleX(n.x), -n.y - (1 - n.l / .9) * 46, legible(24 * n.b, z), n.c); g.globalAlpha = 1; } g.restore();
  if (fin && b.fin.cut) cutin(b.fin); if (b.phase === 'player' && !b.fin && b.first && b.turn === 1) { text(matchMedia('(pointer:coarse)').matches ? 'カードを押して攻撃' : 'Z X C V で攻撃をつなげ', VW / 2, VH * .24, legible(22) * (VH > VW ? 1.25 : 1), '#fff6e4'); if (b.hits) b.first = false; }
}
function text(s, x, y, z, c) { g.textAlign = 'center'; g.font = `800 ${z}px "Shippori Mincho B1","Hiragino Mincho ProN","Yu Mincho",serif`; g.lineJoin = 'round'; g.lineWidth = Math.max(4, z * .2); g.strokeStyle = '#0a1a1d'; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
function cutin({ p, f, t0 }) {
  const t = T - t0, o = clamp(t / .16, 0, 1) * clamp((1.25 - t) / .14, 0, 1), h = Math.min(230, VH * .44) * o, y = VH * .4; g.save(); g.beginPath(); g.moveTo(0, y - h / 2 + 34); g.lineTo(VW, y - h / 2 - 20); g.lineTo(VW, y + h / 2 - 34); g.lineTo(0, y + h / 2 + 20); g.closePath(); g.fillStyle = f.col; g.fill(); g.clip(); g.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 16; i++) { const x = ((i * 191 + T * 2600) % (VW + 500)) - 400; g.fillRect(x, y - 140 + i * 18, 300, 3); }
  g.translate(VW * .3 - 260 - (1 - o) * 200 + t * 24, y - 250); g.scale(2.3, 2.3); bust(g, p.id, 'angry'); g.restore(); if (o > .5) { const z = Math.min(44, VW / 19); text(f.name, VW * .67, y + h * .22, z, '#fff6e4'); text(f.cry, VW * .67, y - h * .12, legible(z * .48), '#fff6e4'); }
}
function finBack({ fin: { p, f, t1 } }) { const t = T - t1; glow(g, -170, -90, 330, f.col, .6); if (p.id === 'ort') { g.strokeStyle = f.col; g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.save(); g.translate(-170, -330); g.scale(1, .3); g.rotate(t * (i % 2 ? 1 : -1)); g.beginPath(); g.arc(0, 0, 210 - i * 40, 0, TAU); g.stroke(); g.strokeRect(-110 + i * 14, -110 + i * 14, 220 - i * 28, 220 - i * 28); g.restore(); } } }
function finFront({ fin: { p, f, t1 } }) {
  const t = T - t1; if (p.id === 'isel') { const y = -520 + clamp(t / .35, 0, 1) ** 2 * 250; g.globalAlpha = clamp(t * 5, 0, .92); bellShape(g, -170, y, 3.6, 1, T); g.globalAlpha = 1; for (let i = 0; i < 4; i++) { const r = ((t * 420 + i * 90) % 360); if (t > .35) { g.strokeStyle = f.col; g.globalAlpha = 1 - r / 360; g.lineWidth = 9 * (1 - r / 360) + 1; g.beginPath(); g.ellipse(-170, -20, r, r * .32, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; } } g.globalAlpha = .35; g.fillStyle = f.col; g.beginPath(); g.moveTo(-230, -330); g.lineTo(-110, -330); g.lineTo(10, 30); g.lineTo(-350, 30); g.fill(); g.globalAlpha = 1; }
  if (p.id === 'gald') { const k = clamp(1 - t % .3 / .3, 0, 1), i = Math.floor(t / .3); g.save(); g.translate(-170, -70); g.rotate([-.25, .3, 0, -.5, .5][i % 5]); g.fillStyle = i % 2 ? '#fff6e4' : f.col; g.beginPath(); g.moveTo(-VW, 0); g.lineTo(0, 30 * k); g.lineTo(VW, 0); g.lineTo(0, -30 * k); g.fill(); g.restore(); }
  if (p.id === 'nephi') for (let i = 0; i < 9; i++) { const q = Math.floor(T * 22) * 7.3 + i * 13.7, a = q % 3.14, x = -170 + Math.sin(q) * 90, y = -70 + Math.cos(q * 1.7) * 70; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = i % 3 ? f.col : '#fff'; g.beginPath(); g.moveTo(-190, 0); g.lineTo(0, 3.5); g.lineTo(190, 0); g.lineTo(0, -3.5); g.fill(); g.restore(); }
  if (p.id === 'ort') for (let i = 0; i < 14; i++) { const k = (t * 2.4 + i * .37) % 1, x = -330 + (i * 83) % 330, y = -340 + k * 340; glow(g, x + (1 - k) * 70, y, 34, f.col, 1); g.strokeStyle = '#eaf8ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + (1 - k) * 70, y); g.lineTo(x + (1 - k) * 70 + 18, y - 80); g.stroke(); }
}
function drawTitle() {
  backdrop(g, VW, VH, 900 + T * 14, 0, T); const x = VW * (VW > 800 ? .74 : .66), y = VH > VW ? VH * .62 : VH * .93, s = VH > VW ? 2.6 : VH / 240; path(g, [[x - VW * .34, y + 60], [x - VW * .3, y + 4], [x - VW * .1, y - 8, x + 30, y], [VW, y + 10, VW + 20, y - 10], [VW + 20, y + 400], [x - VW * .4, y + 400]], '#122529', null); if (VH > VW) { g.fillStyle = '#122529'; g.fillRect(0, y + 40, VW, VH); }
  g.save(); g.translate(x, y); g.scale(-s, s); actor(g, 'isel', 'idle', [-.04, 0, .16, -.1, -.18, -.1, 1.5, .5, -.35, .3, 3.05], T, .55 + Math.sin(T) * .1); g.restore();
  for (let i = 0; i < 30; i++) glow(g, (i * 91 + T * 20) % VW, VH - (i * 57 + T * 26) % VH, 5 + i % 4 * 2, '#ffd58a', .4 + .4 * Math.sin(T * 2 + i));
}
function drawEnd(k) { const gy = VH * .62, dawn = k === 'dawn'; backdrop(g, VW, VH, 5200, -100, T, dawn ? 1 : 0); stone(g, -20, gy, VW + 40, 600); bellShape(g, VW / 2, gy - 360, 4.5, dawn && T - G.end < 6, T); save.party.forEach((id, i) => { const a = dawn ? clamp(1.1 - (T - G.end - 10 - i * 5) / 9, i ? .12 : .4, 1) : 1, x = VW / 2 + [0, 100, -100, 185][i]; g.save(); g.globalAlpha = a; g.translate(x, gy + 4); g.scale((i % 2 ? -1 : 1) * 1.35, 1.35); actor(g, id, 'idle', POSE.idle, T + i, .2); g.restore(); if (dawn) for (let j = 0; j < 5; j++) glow(g, x + Math.sin(T + j * 2) * 30, gy - (T * 40 + j * 47) % 220, 8, '#fff0c0', 1 - a + .1); }); }

let last = performance.now();
function frame(now) {
  const gap = now - last; if (pixel && sharp > 2 && gap < 250) { slow = clamp(slow + (gap > 26 ? 1 : -1), 0, 90); if (slow === 90) { sharp = 2; size(); } }
  let dt = Math.min(.034, gap / 1000); last = now; if (paused) dt = 0; else pad();
  const n = G.fast || 1; for (let q = 0; q < n; q++) step(dt);
  g.setTransform(S, 0, 0, S, 0, 0); if (shake > .3 && !calm) g.translate(rnd(shake, -shake), rnd(shake, -shake) * .6); shake *= .86 ** (dt * 60);
  if (G.mode === 'title') drawTitle(); else if (G.scene === 'dawn' || G.scene === 'dusk') drawEnd(G.scene); else if (G.scene) memory(g, VW, VH, G.scene, T); else if (G.mode === 'battle') drawBattle(); else if (F) drawField(dt);
  g.setTransform(S, 0, 0, S, 0, 0); if (flash > 0) { g.globalAlpha = clamp(flash, 0, 1); g.fillStyle = flashC; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; flash -= dt * 1.8; }
  if (G.wipe > 0) { g.fillStyle = '#0a1a1d'; const k = clamp(G.wipe, 0, 1); for (let i = 0; i < 9; i++) { const w = VW / 9 + 1; g.fillRect(i * VW / 9 + w * (1 - k) / 2, 0, w * k, VH); } G.wipe -= dt * 2.4; }
  $('hud').hidden = G.mode !== 'field'; $('touch').hidden = !(G.mode === 'field' && touch); $('tools').hidden = !$('talk').hidden; requestAnimationFrame(frame);
}
function step(dt) {
  if (stop > 0) { stop -= dt; dt *= .08; } T += dt;
  const w = waits; waits = []; for (const i of w) if (i.f ? i.f() : T >= i.t) i.r(); else waits.push(i);
  if (G.mode === 'field') field(dt); else if (G.mode === 'battle') battleStep(dt);
  parts = parts.filter(p => { if ((p.l -= dt) <= 0) return false; if (!p.hit) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } return true; }); nums = nums.filter(p => (p.l -= dt) > 0); fx = fx.filter(p => (p.l -= dt) > 0);
}

// ---- 入力 ----
let touch = matchMedia('(pointer:coarse)').matches;
function release() { for (const k in K) K[k] = false; document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on')); }
const act = a => { if (paused) return; if (talk) { if (a === 'jump' || a === 'ok') talk(false); return; } if (G.mode === 'field') { K[a] = true; if (a === 'jump') jump(); if (a === 'bell') ring(); } else if (G.mode === 'battle') { if (a === 'left') aim(-1); if (a === 'right') aim(1); if (a === 'ok') endTurn(); } };
const MAPK = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyX: 'bell', Enter: 'ok' };
addEventListener('keydown', e => {
  Snd.init(); if (!$('menu').hidden) { if (e.code === 'Escape' && paused) $('menu').querySelector('button').click(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'Escape' || e.code === 'KeyH') return help(); if (e.code === 'KeyM') return $('bmute').click();
  if (e.target.closest?.('#tools') && /Enter|Space/.test(e.code)) return;
  const i = ['KeyZ', 'KeyX', 'KeyC', 'KeyV'].indexOf(e.code); if (/Arrow|Space|Enter/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  if (G.mode === 'battle' && !talk && i >= 0) return press(i); if (e.code === 'KeyB') return potion(); if (e.code === 'KeyZ') return act('jump'); if (MAPK[e.code]) act(MAPK[e.code]);
});
addEventListener('keyup', e => { const a = e.code === 'KeyZ' ? 'jump' : MAPK[e.code]; if (a) K[a] = false; }); addEventListener('blur', release);
addEventListener('pointerdown', e => { Snd.init(); if (e.pointerType === 'touch') touch = true; }, true);
$('touch').querySelectorAll('button').forEach(b => { b.onpointerdown = e => { e.preventDefault(); b.classList.add('on'); act(b.dataset.k); }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { b.classList.remove('on'); K[b.dataset.k] = false; }; });
cv.onpointerdown = e => { if (G.mode !== 'battle') return; const r = cv.getBoundingClientRect(), z = zoom(), x = ((e.clientX - r.left) / r.width * VW - VW / 2) / z, y = ((e.clientY - r.top) / r.height * VH - battleY()) / z; let d = 60; B.foes.forEach((q, i) => { const foot = q.z - q.y; if (q.hp > 0 && y < foot + 30 && y > foot - q.f.h * 1.15 - 80 && Math.abs(battleX(q.x) - x) < d) { d = Math.abs(battleX(q.x) - x); B.tgt = i; } }); };
$('bend').onclick = e => { e.currentTarget.blur(); endTurn(); }; $('bpot').onclick = e => { e.currentTarget.blur(); potion(); }; $('bhelp').onclick = e => { e.currentTarget.blur(); help(); }; $('bmute').onclick = e => { const m = Snd.mute(); $('bmute').textContent = m ? '音 なし' : '音 あり'; $('bmute').setAttribute('aria-pressed', m); e.currentTarget.blur(); };
let pb = {}; function pad() { const p = navigator.getGamepads?.()[0]; if (!p) return; const ax = p.axes[0], st = { left: ax < -.4 || p.buttons[14]?.pressed, right: ax > .4 || p.buttons[15]?.pressed, b0: p.buttons[0]?.pressed, b1: p.buttons[1]?.pressed, b2: p.buttons[2]?.pressed, b3: p.buttons[3]?.pressed, ok: p.buttons[9]?.pressed, pot: p.buttons[5]?.pressed }; for (const k in st) if (!!st[k] !== !!pb[k]) { if (st[k]) { const m = $('menu'); if (!m.hidden) { if (k === 'b0') m.querySelector('.opts button').click(); } else if (G.mode === 'battle' && k[0] === 'b') press([2, 3, 0, 1].indexOf(+k[1])); else if (k === 'pot') potion(); else act({ b0: 'jump', b2: 'bell' }[k] || k); } else K[{ b0: 'jump', b2: 'bell' }[k] || k] = false; } pb = st; }

async function title() {
  G = { mode: 'title', scene: null, wipe: 1 }; B = null; theme = 'dusk'; MAP = STAGES.main; Snd.song('field'); const s = load(), c = await menu('<h1>常暮れの鐘</h1><p>太陽が沈みきらない世界で、死者の魂と朝を取り戻す。</p>', s ? ['続きから', 'はじめから', '操作'] : ['はじめる', '操作'], 'title');
  if (c === (s ? 2 : 1)) { await helpMenu('戻る'); return title(); } if (s && c === 0) return enter(s);
  enter(fresh()); healAll(); store(); await say(STORY.intro); toast(touch ? '◀ ▶ で移動、「跳ぶ」でジャンプ' : '← → で移動、Space でジャンプ', 5000);
}
// ページ更新時も途中から再開する
const hot = window.claude?.hot; hot?.snapshot(() => save && F && G.mode !== 'title' ? { s: { ...save, x: F.safe.x, y: F.safe.y } } : {});
// ドット絵が標準。操作画面でオフにした人だけ従来の絵にする
let drawn; try { drawn = localStorage.getItem(PIXEL) === '' ? 0 : setPixel(true); } catch { drawn = setPixel(true); }
const boot = async d => { await Promise.race([drawn, new Promise(r => setTimeout(r, 1500))]); requestAnimationFrame(frame); if (d?.s) { enter({ ...fresh(), ...d.s }); healAll(); hud(); } else title(); };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
