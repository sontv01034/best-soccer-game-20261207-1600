// Small sounds, synthesised with WebAudio — no audio files, no network. A thump
// for a kick, a two-tone whistle for kick-off and full time, and a wash of noise for
// the crowd when a goal goes in. Everything is guarded: if audio is unavailable the
// game just stays quiet.
export function createSounds() {
  let context = null;

  function audio() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, seconds, type, gainValue, when = 0) {
    const ctx = audio();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(ctx.currentTime + when);
      oscillator.stop(ctx.currentTime + when + seconds);
    } catch {
      // A sound failing must never break the match.
    }
  }

  function noise(seconds, gainValue) {
    const ctx = audio();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.value = gainValue;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // A sound failing must never break the match.
    }
  }

  return {
    kick() {
      tone(130, 0.09, 'sine', 0.25);
      noise(0.05, 0.12);
    },
    whistle(long) {
      tone(2350, 0.16, 'square', 0.06);
      tone(2350, long ? 0.5 : 0.16, 'square', 0.06, 0.22);
    },
    goal() {
      noise(1.4, 0.35);
      tone(660, 0.35, 'triangle', 0.08);
      tone(880, 0.5, 'triangle', 0.08, 0.12);
    },
  };
}
