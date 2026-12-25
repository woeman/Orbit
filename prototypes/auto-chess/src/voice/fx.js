// How a voice sounds. Ships come over a radio: narrow, a little overdriven,
// with a click and a breath of static at each end, worse when they are hurt.
// The hunter needs no radio. It is close, slightly slow, and rings with the same
// hollow note as its guns. While anybody speaks, everything else steps back.
export function voiceChain({ ctx, out, room, noise, aside, volume }) {
  const bus = ctx.createGain(); bus.gain.value = volume; bus.connect(out);
  const node = (type, f, q, g) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (g) b.gain.value = g; return b; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[0]; };
  const curves = {};
  const drive = k => { if (!curves[k]) { const c = new Float32Array(513); for (let i = 0; i < 513; i++) { const x = i / 256 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } curves[k] = c; } const w = ctx.createWaveShaper(); w.curve = curves[k]; return w; };
  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };

  function hush(t, dur, to) { const g = aside.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.07); g.setTargetAtTime(1, t + dur, 0.35); }
  function squelch(dst, t, dur, vol, f = 2100) {
    const n = ctx.createBufferSource(), g = gain(0.0001), b = node('bandpass', f, 0.8); n.buffer = noise; n.loop = true;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    chain(n, b, g, dst); n.start(t, (t * 0.37) % 1.4); n.stop(t + dur + 0.02);
  }

  // Plays decoded pieces one after another. Returns { end, stop }, in the
  // context's own time. hurt is 0 to 1; rate gives each ship its own pitch.
  function play(bufs, { hunter = false, hurt = 0, rate = 1, pan = 0, vol = 1, at = 0, gaps = 0.07 } = {}) {
    const t0 = Math.max(ctx.currentTime + 0.02, at), lead = hunter ? 0.12 : 0.11; let t = t0 + lead;
    const own = gain(vol), p = ctx.createStereoPanner(); p.pan.value = pan; own.connect(p); p.connect(bus);
    let head;
    if (hunter) {
      // The comb is the one its guns go through in audio.js, turned down.
      const ring = node('peaking', 311, 2.4, 6), body = node('highpass', 130), air = node('highshelf', 3000, 0, 3), d = ctx.createDelay(0.05), fb = gain(0.5), m = gain(0.32), far = gain(0.5);
      d.delayTime.value = 0.0129; head = chain(body, ring, air, own); air.connect(d); d.connect(fb); fb.connect(d); d.connect(m); m.connect(own); air.connect(far); far.connect(room);
      rate *= 0.95;
    } else {
      const pre = gain(1.6), post = gain(0.62);
      head = chain(node('highpass', 330, 0.8), node('highpass', 330, 0.8), pre, drive(hurt > 0.5 ? 5 : 2.4), node('peaking', 1700, 0.9, 5), node('lowpass', 3300, 0.8), node('lowpass', 3700, 0.7), post, own);
    }
    const cut = gain(1); cut.connect(head);
    const src = bufs.map(b => { const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(cut); s.start(t); t += b.duration / rate + gaps; return s; });
    const end = t - gaps;
    if (!hunter) {
      squelch(own, t0, 0.1, 0.22); squelch(own, end + 0.03, 0.13, 0.26, 1700);
      squelch(own, t0 + 0.1, end - t0 - 0.05, 0.018 + 0.05 * hurt, 2600);
      // A failing transmitter drops out for a moment, never for a whole word.
      if (hurt > 0.5) for (let k = t0 + 0.45, i = 0; k < end - 0.3; k += 0.38 + ((i * 7) % 5) * 0.09, i++) { cut.gain.setValueAtTime(0.12, k); cut.gain.setValueAtTime(1, k + 0.035); }
    }
    hush(t0, end - t0 + 0.12, hunter ? 0.3 : 0.45);
    return { start: t0, end: end + 0.16, stop() { const n = ctx.currentTime; own.gain.cancelScheduledValues(n); own.gain.setTargetAtTime(0.0001, n, 0.05); aside.gain.cancelScheduledValues(n); aside.gain.setTargetAtTime(1, n, 0.2); for (const s of src) { try { s.stop(n + 0.3); } catch { /* already over */ } } } };
  }
  return { play, volume(v) { bus.gain.setTargetAtTime(v, ctx.currentTime, 0.05); } };
}
