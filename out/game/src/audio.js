// Synthesized sounds: every effect is built with WebAudio oscillators and
// filtered noise, so the game ships no audio files at all.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac || !enabled) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    click() { tone(660, 0.07, 'square', 0.08); },
    place() { tone(220, 0.12, 'triangle', 0.16, 330); },
    thud(strength) {
      const s = Math.min(1, strength / 8);
      if (s < 0.12) return;
      noise(0.12, 0.22 * s, 420);
      tone(90, 0.1, 'sine', 0.2 * s, 55);
    },
    snap() { noise(0.18, 0.3, 900); tone(140, 0.2, 'sawtooth', 0.12, 60); },
    boom() { noise(0.7, 0.6, 500); tone(70, 0.5, 'sine', 0.4, 28); },
    whoosh() { noise(0.35, 0.25, 1400); },
    win() { tone(523, 0.14, 'triangle', 0.18); setTimeout(() => tone(659, 0.14, 'triangle', 0.18), 130); setTimeout(() => tone(784, 0.3, 'triangle', 0.2), 260); },
    lose() { tone(330, 0.25, 'triangle', 0.15, 220); },
    toggle() { enabled = !enabled; return enabled; },
  };
}
