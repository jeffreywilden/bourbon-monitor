// Sound effects. The quack is a real recording (sounds/quack.wav); the rest is made with Web Audio.
window.DR = window.DR || {};

DR.sound = (function () {
  let ctx = null;
  let enabled = true;

  // Real quack recording (sounds/quack.wav). Served from a web address, it's
  // decoded for Web Audio. Opened as a local file, the browser blocks that, so
  // an <audio> element plays it instead. With neither, a generated quack is used.
  const QUACK_URL = 'sounds/quack.wav';
  let quackBytes = null, quackBuffer = null, quackEl = null;
  fetch(QUACK_URL).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((b) => { quackBytes = b; if (ctx) decodeQuack(); })
    .catch(() => {
      const a = new Audio(QUACK_URL);
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => { quackEl = a; }, { once: true });
    });
  function decodeQuack() {
    if (!quackBytes || quackBuffer) return;
    const bytes = quackBytes;
    quackBytes = null;
    ctx.decodeAudioData(bytes).then((buf) => { quackBuffer = buf; }).catch(() => {});
  }

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      decodeQuack();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // One recorded quack, at a slightly random pitch so repeats sound like different ducks.
  function playRecorded(c, when, rate) {
    if (quackBuffer && c) {
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = quackBuffer;
      src.playbackRate.value = rate;
      g.gain.value = 0.8;
      src.connect(g).connect(c.destination);
      src.start(c.currentTime + when);
      return true;
    }
    if (quackEl) {
      const a = quackEl.cloneNode();
      a.preservesPitch = false;
      a.playbackRate = rate;
      a.volume = 0.8;
      setTimeout(() => a.play().catch(() => {}), when * 1000);
      return true;
    }
    return false;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    const c = enabled && ac();
    if (!c) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function quackOnce(c, t, pitch) {
    const o = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(560 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(320 * pitch, t + 0.16);
    f.type = 'bandpass';
    f.frequency.value = 1150 * pitch;
    f.Q.value = 3.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(f).connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.2);
  }

  return {
    unlock() { ac(); },
    setEnabled(v) { enabled = !!v; },
    quack() {
      if (!enabled) return;
      const c = ac();
      const p = 0.85 + Math.random() * 0.35;
      const twice = Math.random() < 0.5;
      if (playRecorded(c, 0, p)) {
        if (twice) playRecorded(c, 0.28, p * 0.97);
        return;
      }
      if (!c) return;
      quackOnce(c, c.currentTime, p);
      if (twice) quackOnce(c, c.currentTime + 0.2, p * 0.97);
    },
    beep(go) {
      tone(go ? 880 : 523, go ? 0.5 : 0.2, 'square', 0.1);
    },
    splash() {
      const c = enabled && ac();
      if (!c) return;
      const len = Math.floor(c.sampleRate * 0.6);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = c.createBufferSource();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      src.buffer = buf;
      f.type = 'lowpass';
      f.frequency.value = 1400;
      g.gain.value = 0.5;
      src.connect(f).connect(g).connect(c.destination);
      src.start();
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.22, i * 0.12));
      [523.25, 659.25, 783.99, 1046.5].forEach((n) => tone(n, 1.1, 'triangle', 0.12, 0.5));
    },
  };
})();
