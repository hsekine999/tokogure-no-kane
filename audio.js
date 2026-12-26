// 音: 効果音とBGMをWebAudioで合成する。
const Snd = (() => {
  let ac, master, bgm, noise, timer, cur = '', step = 0, next = 0, muted = false;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createGain(); master.gain.value = muted ? 0 : .5; const cp = ac.createDynamicsCompressor(); master.connect(cp); cp.connect(ac.destination);
    bgm = ac.createGain(); bgm.gain.value = .5; bgm.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timer = setInterval(tick, 60);
  }
  function tone(f, t, d, type, v, out = master, f2) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); }
  function hiss(t, d, v, f, type = 'bandpass', out = master, f2) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); }
  const bell = (t, f, v, d) => [1, 2.01, 2.76, 5.4].forEach((m, i) => tone(f * m, t, d / (1 + i * .6), 'sine', v / (1 + i)));
  const SE = {
    bell: t => bell(t, 520, .28, 1.6), big: t => { bell(t, 130, .5, 4); bell(t + .02, 196, .25, 3.5); }, jump: t => tone(260, t, .16, 'triangle', .2, master, 520), swing: t => hiss(t, .16, .3, 900, 'bandpass', master, 3200),
    hit: t => { hiss(t, .13, .55, 1800, 'lowpass', master, 300); tone(170, t, .12, 'square', .16, master, 60); }, heavy: t => { hiss(t, .3, .8, 1200, 'lowpass', master, 100); tone(110, t, .3, 'sawtooth', .35, master, 34); }, block: t => { tone(1900, t, .1, 'square', .1, master, 1300); hiss(t, .08, .3, 5000); }, parry: t => { tone(1568, t, .4, 'triangle', .25); tone(2349, t + .04, .5, 'triangle', .2); },
    magic: t => [76, 81, 88].forEach((n, i) => tone(hz(n), t + i * .04, .3, 'triangle', .14)), cut: t => { hiss(t, .5, .4, 400, 'bandpass', master, 6000); bell(t + .1, 392, .25, 1.4); }, hurt: t => { tone(220, t, .25, 'sawtooth', .25, master, 70); hiss(t, .2, .4, 700, 'lowpass'); },
    heal: t => [72, 76, 79, 84].forEach((n, i) => tone(hz(n), t + i * .07, .4, 'sine', .2)), item: t => [79, 84].forEach((n, i) => tone(hz(n), t + i * .08, .3, 'triangle', .2)), text: t => tone(620, t, .03, 'triangle', .04), win: t => [62, 69, 74, 77, 81, 86].forEach((n, i) => tone(hz(n), t + i * .1, .7, 'sawtooth', .1)), enc: t => { hiss(t, .7, .5, 200, 'bandpass', master, 5000); tone(80, t, .6, 'sawtooth', .3, master, 320); }, full: t => [81, 86, 93].forEach((n, i) => tone(hz(n), t + i * .05, .5, 'triangle', .15)),
  };
  // 1小節=8音。0は休符
  const SONG = {
    field: { bpm: 84, bass: [38, 34, 41, 36, 38, 43, 34, 45], arp: [[62, 69, 74], [58, 65, 74], [60, 65, 72], [60, 67, 76], [62, 69, 77], [62, 67, 74], [58, 65, 77], [61, 69, 76]], lead: [74, 0, 0, 0, 77, 0, 76, 0, 74, 0, 0, 0, 70, 0, 0, 0, 72, 0, 0, 0, 77, 0, 79, 0, 76, 0, 0, 0, 0, 0, 0, 0, 81, 0, 0, 0, 77, 0, 74, 0, 79, 0, 77, 0, 74, 0, 0, 0, 77, 0, 0, 0, 76, 0, 74, 0, 73, 0, 0, 0, 0, 0, 0, 0] },
    battle: { bpm: 164, drum: 1, bass: [38, 34, 36, 33, 38, 41, 43, 45], arp: [[50, 57, 62], [46, 53, 58], [48, 55, 60], [45, 52, 57], [50, 57, 62], [53, 60, 65], [55, 62, 67], [57, 61, 64]], lead: [74, 0, 77, 76, 74, 0, 69, 0, 70, 0, 74, 77, 0, 76, 74, 0, 76, 0, 79, 77, 76, 0, 72, 0, 73, 0, 76, 81, 0, 79, 76, 73, 74, 81, 0, 79, 77, 0, 76, 74, 77, 0, 84, 0, 81, 79, 77, 0, 79, 82, 0, 81, 79, 77, 74, 0, 76, 0, 73, 0, 81, 0, 85, 0] },
    boss: { bpm: 176, drum: 1, bass: [36, 36, 32, 31, 36, 39, 41, 43], arp: [[48, 55, 60], [48, 54, 60], [44, 51, 56], [43, 50, 59], [48, 55, 63], [51, 58, 63], [53, 60, 68], [55, 59, 65]], lead: [84, 0, 0, 79, 80, 79, 75, 72, 78, 0, 0, 75, 72, 0, 75, 78, 80, 0, 84, 0, 87, 86, 84, 80, 79, 0, 0, 83, 0, 86, 0, 83, 84, 87, 0, 84, 91, 0, 87, 84, 82, 87, 0, 82, 79, 0, 82, 87, 89, 0, 87, 84, 80, 0, 84, 89, 91, 0, 89, 0, 86, 0, 83, 0] },
  };
  function tick() {
    const s = SONG[cur]; if (!ac || !s || ac.state !== 'running') return; const d = 30 / s.bpm; if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const bar = (step >> 3) % 8, i = step % 8, l = s.lead[bar * 8 + i], a = s.arp[bar], dr = s.drum;
      if (dr) { tone(hz(s.bass[bar] + (i % 4 === 3 ? 12 : 0)), next, d * .9, 'sawtooth', .22, bgm); tone(hz(a[i % 3] + 12), next, d * .7, 'square', .045, bgm); if (i % 4 === 0 || i === 5) tone(130, next, .16, 'sine', .7, bgm, 40); if (i % 4 === 2) hiss(next, .15, .32, 2200, 'bandpass', bgm); hiss(next, .04, .12, 8000, 'highpass', bgm); if (l) { tone(hz(l), next, d * 2.2, 'sawtooth', .13, bgm); tone(hz(l) * 1.006, next, d * 2.2, 'square', .06, bgm); } }
      else { if (i === 0) { tone(hz(s.bass[bar]), next, d * 8, 'triangle', .3, bgm); } tone(hz(a[i % 3] + (i > 3 ? 12 : 0)), next, d * 3, 'triangle', .1, bgm); if (l) { tone(hz(l), next, d * 5, 'sine', .2, bgm); tone(hz(l) * 2, next, d * 3, 'sine', .04, bgm); } }
      next += d; step++;
    }
  }
  return { init, play(n) { if (ac && ac.state === 'running') SE[n](ac.currentTime); }, song(n) { if (cur !== n) { cur = n; step = 0; next = 0; } }, mute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .5; return muted; } };
})();
