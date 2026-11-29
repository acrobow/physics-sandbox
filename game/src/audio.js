// All sound is synthesized with WebAudio — no audio files, no network.
// Thuds, snaps, booms and pops are built from filtered noise bursts and
// short oscillator slides, so the game stays silent until the player first
// interacts (browsers block audio before a gesture) and never needs a file.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  /** Resume the context after the player's first click or keypress. */
  function unlock() {
    const ctx = ensureContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function noiseBuffer(duration) {
    const ctx = ensureContext();
    if (!ctx) return null;
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * duration)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function playNoise({ duration, frequency, gain, type = 'lowpass', slideTo = null }) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(duration);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), ctx.currentTime + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    source.start();
    source.stop(ctx.currentTime + duration);
  }

  function playTone({ from, to, duration, gain, type = 'sine' }) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), ctx.currentTime + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(amp);
    amp.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  /** A dull thud whose weight grows with impact speed (0..1). */
  function thud(strength) {
    const s = Math.min(1, Math.max(0.08, strength));
    playNoise({ duration: 0.12 + 0.1 * s, frequency: 300 + 500 * (1 - s), gain: 0.25 + 0.45 * s });
  }

  /** The sharp crack of a joint snapping. */
  function snap() {
    playNoise({ duration: 0.07, frequency: 2600, gain: 0.35, type: 'highpass' });
    playTone({ from: 900, to: 220, duration: 0.08, gain: 0.18, type: 'square' });
  }

  /** A deep barrel explosion: noise wash plus a falling bass thump. */
  function boom() {
    playNoise({ duration: 0.7, frequency: 900, gain: 0.7, slideTo: 90 });
    playTone({ from: 160, to: 32, duration: 0.55, gain: 0.6 });
  }

  /** A bright pop when a part is placed or a ball is scored. */
  function pop() {
    playTone({ from: 520, to: 880, duration: 0.09, gain: 0.16, type: 'triangle' });
  }

  /** Two-note chime for a challenge win. */
  function win() {
    playTone({ from: 660, to: 660, duration: 0.14, gain: 0.2, type: 'triangle' });
    setTimeout(() => playTone({ from: 880, to: 990, duration: 0.22, gain: 0.2, type: 'triangle' }), 140);
  }

  /** Low buzz for a challenge fail. */
  function fail() {
    playTone({ from: 220, to: 130, duration: 0.35, gain: 0.2, type: 'sawtooth' });
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, thud, snap, boom, pop, win, fail, toggleMute, isMuted: () => muted };
}
