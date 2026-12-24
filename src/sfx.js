/** Every sound in it, and the music, made on the spot. (Nothing carries sound out there; his helmet makes it up for him.) */

export function createSound() {
  let ctx = null, hushed = false, master, bus, music, lowpass, echo, noise, muted = false, level = { music: 0.8, sfx: 0.9 }, timer = 0, beat = 0, next = 0, want = 0.35, heat = 0.35;
  const on = () => ctx && ctx.state === 'running' && !muted && !hushed;
  function start() {
    if (ctx) { ctx.resume?.(); return; }
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    const squeeze = ctx.createDynamicsCompressor(); squeeze.threshold.value = -14; squeeze.ratio.value = 5;
    master.connect(squeeze).connect(ctx.destination);
    lowpass = ctx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 18000; lowpass.connect(master);
    bus = ctx.createGain(); bus.gain.value = level.sfx / 0.9; bus.connect(lowpass);
    music = ctx.createGain(); music.gain.value = 0.425 * level.music; music.connect(lowpass);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    // A big empty room for all of it.
    const tail = ctx.createBuffer(2, ctx.sampleRate * 3.2, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
    echo = ctx.createConvolver(); echo.buffer = tail;
    const wet = ctx.createGain(); wet.gain.value = 0.32; echo.connect(wet).connect(lowpass); bus.connect(echo);
    const dim = ctx.createGain(); dim.gain.value = 0.5; music.connect(dim).connect(echo);
    next = ctx.currentTime + 0.1;
    timer = setInterval(compose, 40);
  }
  const env = (gain, t, up, peak, down) => { gain.gain.setValueAtTime(0.0001, t); gain.gain.exponentialRampToValueAtTime(peak, t + up); gain.gain.exponentialRampToValueAtTime(0.0001, t + up + down); };
  function tone({ t = ctx.currentTime, type = 'sine', from, to = from, up = 0.004, down = 0.3, peak = 0.3, out = bus, cut = 0 }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + up + down);
    env(g, t, up, peak, down);
    if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f).connect(g); } else o.connect(g);
    g.connect(out); o.start(t); o.stop(t + up + down + 0.05);
  }
  function hiss({ t = ctx.currentTime, type = 'bandpass', from, to = from, q = 1, up = 0.004, down = 0.3, peak = 0.3, out = bus }) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + up + down);
    env(g, t, up, peak, down); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + up + down + 0.05);
  }
  const hz = (n) => 440 * 2 ** ((n - 69) / 12), CHORDS = [[45, 57, 60, 64, 71], [41, 53, 57, 60, 67], [48, 55, 60, 64, 71], [43, 55, 59, 62, 69]];
  function compose() {
    if (!ctx || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.18) {
      const step = beat % 16, bar = Math.floor(beat / 16), chord = CHORDS[bar % 4], t = next, S = 60 / 112 / 4;
      heat += (want - heat) * 0.12;
      if (step === 0) for (const [i, n] of chord.entries()) for (const off of [-4, 5]) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = off; f.type = 'lowpass'; f.frequency.setValueAtTime(260 + heat * 500, t); f.frequency.linearRampToValueAtTime(500 + heat * 1900, t + S * 9); f.frequency.linearRampToValueAtTime(260, t + S * 18); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(i ? 0.035 : 0.06, t + S * 4); g.gain.linearRampToValueAtTime(0.0001, t + S * 19); o.connect(f).connect(g).connect(music); o.start(t); o.stop(t + S * 19.5); }
      if (heat > 0.3 && step % 2 === 0) { const n = chord[1 + [0, 2, 3, 1, 3, 2, 1, 3][(step / 2 + bar) % 8]] + 12; tone({ t, type: 'triangle', from: hz(n), down: 0.22, peak: 0.05 + heat * 0.07, out: music }); }
      if (heat > 0.5 && step % 2 === 0) tone({ t, type: 'sawtooth', from: hz(chord[0] - 12 + (step === 14 ? 12 : 0)), down: 0.16, peak: 0.2 * heat, cut: 240 + heat * 420, out: music });
      if (heat > 0.42 && step % 8 === 0) { tone({ t, from: 130, to: 38, down: 0.24, peak: 0.75, out: music }); }
      if (heat > 0.62 && step % 8 === 4) { hiss({ t, from: 1900, to: 900, down: 0.16, peak: 0.3, q: 0.6, out: music }); tone({ t, type: 'triangle', from: 210, to: 130, down: 0.1, peak: 0.25, out: music }); }
      if (heat > 0.55 && step % 2 === 1) hiss({ t, type: 'highpass', from: 8000, down: 0.03, peak: 0.06 + (step % 4 === 3 ? 0.05 : 0), out: music });
      beat++;
      next += S;
    }
  }
  const say = (f) => (...a) => { if (on()) f(...a); };
  return {
    start,
    /** Nothing new is heard while this is on. */
    hush(yes) { hushed = yes; },
    get muted() { return muted; },
    mute(yes) { muted = yes; if (master) master.gain.setTargetAtTime(yes ? 0 : 0.8, ctx.currentTime, 0.03); },
    pause(yes) { if (ctx) yes ? ctx.suspend() : ctx.resume(); },
    /** How loud the music and the effects are, 0 to 1 each. */
    levels(l) { level = { ...l }; if (ctx) { bus.gain.setTargetAtTime(l.sfx / 0.9, ctx.currentTime, 0.03); music.gain.setTargetAtTime(0.425 * l.music, ctx.currentTime, 0.03); } },
    /** It is on, but the browser is waiting for a click to let it be heard. */
    get waiting() { return Boolean(ctx) && ctx.state !== 'running'; },
    unlock: say(() => [79, 83, 86, 91].forEach((n, i) => tone({ t: ctx.currentTime + i * 0.08, type: 'triangle', from: hz(n), down: 0.35, peak: 0.16 }))),
    /** How hard the music goes, 0 to 1. */
    drive(v) { want = v; },
    /** Slow motion muffles it. */
    slow(scale) { if (ctx) lowpass.frequency.setTargetAtTime(scale < 0.6 ? 500 + scale * 2600 : 18000, ctx.currentTime, 0.06); },
    ui: say(() => tone({ from: 880, to: 1320, down: 0.09, peak: 0.12, type: 'triangle' })),
    charge: say(() => { tone({ type: 'sawtooth', from: 60, to: 420, up: 0.6, down: 0.12, peak: 0.1, cut: 900 }); tone({ from: 1100, to: 1100, down: 0.08, peak: 0.12 }); }),
    fire: say((fast) => { tone({ from: 320, to: 50, down: 0.28, peak: 0.5 }); hiss({ from: 2600, to: 300, down: 0.35, peak: 0.35 }); hiss({ from: 400, to: 1800 * fast, q: 3, up: 0.7, down: 0.3, peak: 0.16 }); }),
    swing: say(() => hiss({ from: 500, to: 2400, q: 1.2, up: 0.07, down: 0.16, peak: 0.4 })),
    whiff: say(() => { hiss({ from: 700, to: 200, down: 0.4, peak: 0.25 }); tone({ type: 'triangle', from: 220, to: 110, down: 0.45, peak: 0.16 }); }),
    crack: say((kind, ring = 1, hot = false) => {
      const big = { weak: 0.45, good: 0.8, perfect: 1, nova: 1.2, nuclear: 1.2 }[kind];
      // Metal: a ping of partials that belong to no chord, lower the heavier the bat.
      for (const [f, d, p] of [[2140, 0.9, 0.2], [3370, 0.55, 0.12], [5210, 0.3, 0.08], [890, 0.5, 0.16]]) tone({ from: f * ring, down: d / ring ** 0.5, peak: p * big });
      if (hot) { tone({ type: 'sawtooth', from: 55, to: 41, up: 0.05, down: 1.6, peak: 0.3, cut: 500 }); for (let i = 0; i < 26; i++) hiss({ t: ctx.currentTime + 0.1 + (i / 26) ** 1.6 * 2 + Math.random() * 0.05, type: 'highpass', from: 5000, down: 0.012, peak: 0.3 }); }
      hiss({ type: 'highpass', from: 1800, to: 900, down: 0.07, peak: 0.95 * big }); tone({ type: 'square', from: 1250, to: 420, down: 0.06, peak: 0.42 * big }); tone({ type: 'triangle', from: 640, to: 210, down: 0.13, peak: 0.6 * big });
      if (big >= 0.8) { tone({ from: 150, to: 28, down: 0.9, peak: 0.95 * big }); hiss({ type: 'lowpass', from: 900, to: 60, down: 1.1, peak: 0.55 * big }); }
      if (big >= 1) for (const [i, n] of [76, 83, 88].entries()) tone({ t: ctx.currentTime + i * 0.03, from: hz(n), down: 1.5, peak: 0.12 });
    }),
    fly: say((seconds) => { hiss({ from: 220, to: 1500, q: 0.8, up: seconds * 0.7, down: seconds * 0.6, peak: 0.36 }); tone({ type: 'sawtooth', from: 48, to: 120, up: seconds * 0.7, down: seconds * 0.5, peak: 0.13, cut: 300 }); }),
    crumble: say(() => { hiss({ type: 'lowpass', from: 140, to: 1100, up: 0.55, down: 0.2, peak: 0.8 }); for (let i = 0; i < 9; i++) hiss({ t: ctx.currentTime + 0.04 + Math.random() * 0.6, from: 900 + Math.random() * 2600, down: 0.05, q: 4, peak: 0.45 }); }),
    boom: say((size) => { tone({ from: 95, to: 18, down: 2.2 * size, peak: 1 }); tone({ type: 'triangle', from: 58, to: 24, down: 1.6, peak: 0.6 }); hiss({ type: 'lowpass', from: 3200, to: 50, down: 2.8 * size, peak: 1 }); hiss({ t: ctx.currentTime + 0.1, from: 5200, to: 700, q: 0.7, down: 1.8, peak: 0.22 }); }),
    thud: say(() => { tone({ from: 120, to: 30, down: 0.7, peak: 0.8 }); hiss({ type: 'lowpass', from: 1400, to: 90, down: 0.8, peak: 0.6 }); }),
    zap: say(() => { tone({ type: 'sawtooth', from: 1900, to: 90, down: 0.35, peak: 0.2, cut: 3200 }); tone({ type: 'square', from: 118, to: 96, up: 0.02, down: 0.6, peak: 0.12, cut: 900 }); hiss({ from: 4200, to: 700, q: 2, down: 0.4, peak: 0.25 }); }),
    pop: say(() => { hiss({ from: 3000, to: 500, down: 0.18, peak: 0.4 }); tone({ from: 880 + Math.random() * 500, down: 0.16, peak: 0.12, type: 'triangle' }); }),
    points: say((big) => [72, 76, 79, big ? 84 : 79, big ? 88 : 83].forEach((n, i) => tone({ t: ctx.currentTime + i * 0.07, type: 'triangle', from: hz(n), down: 0.4, peak: 0.15 }))),
    nova: say(() => [57, 64, 69, 76, 81].forEach((n, i) => tone({ t: ctx.currentTime + i * 0.05, type: 'sawtooth', from: hz(n), down: 0.7, peak: 0.1, cut: 2400 }))),
    jump: say(() => { hiss({ from: 120, to: 5200, q: 0.8, up: 1.5, down: 0.5, peak: 0.6 }); tone({ type: 'sawtooth', from: 40, to: 640, up: 1.5, down: 0.4, peak: 0.16, cut: 1400 }); }),
    stop() { clearInterval(timer); },
  };
}
