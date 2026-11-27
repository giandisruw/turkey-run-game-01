// All sound is synthesized with WebAudio: no audio files, no network. Short effects are
// one-shot oscillator/noise bursts; the music is a quiet banjo-ish pluck loop scheduled
// ahead of time. Everything is created lazily on the first user gesture, so a page that
// never plays never makes a sound, and M toggles mute.

const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99 };

/** A cheerful little autumn tune, one bar of plucked notes, looped. */
const TUNE = [
  [NOTE.E4, 0.0], [NOTE.G4, 0.18], [NOTE.A4, 0.36], [NOTE.G4, 0.54],
  [NOTE.E4, 0.72], [NOTE.D4, 0.9], [NOTE.C4, 1.08], [NOTE.D4, 1.26],
  [NOTE.E4, 1.44], [NOTE.G4, 1.62], [NOTE.A4, 1.8], [NOTE.C5, 1.98],
  [NOTE.A4, 2.16], [NOTE.G4, 2.34], [NOTE.E4, 2.52], [NOTE.D4, 2.7],
];
const BAR_SECONDS = 2.88;

export function createSound() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.16;
      musicGain.connect(master);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, start, dur, type, volume, slideTo) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function noise(start, dur, volume, lowpass) {
    if (!context) return;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + dur);
  }

  function now() {
    return context ? context.currentTime : 0;
  }

  function pluck(freq) {
    if (!context) return;
    const t = now();
    tone(freq, t, 0.5, 'triangle', 0.5);
    tone(freq * 2, t, 0.22, 'sine', 0.18);
  }

  function startMusic() {
    if (!ensure() || musicTimer !== null) return;
    musicTimer = window.setInterval(() => {
      if (!context || context.state !== 'running') return;
      const step = TUNE[musicStep % TUNE.length];
      pluck(step[0]);
      musicStep += 1;
    }, (BAR_SECONDS / TUNE.length) * 1000);
  }

  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock,
    startMusic,
    stopMusic,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The turkey's gobble: three quick descending quacks. */
    gobble() {
      if (!ensure()) return;
      const t = now();
      for (let i = 0; i < 3; i += 1) {
        tone(340 - i * 50, t + i * 0.11, 0.1, 'sawtooth', 0.22, 180 - i * 30);
        noise(t + i * 0.11, 0.08, 0.1, 900);
      }
    },
    jump() {
      if (!ensure()) return;
      tone(280, now(), 0.16, 'sine', 0.3, 620);
    },
    dash() {
      if (!ensure()) return;
      noise(now(), 0.18, 0.22, 2400);
    },
    pickup() {
      if (!ensure()) return;
      const t = now();
      tone(660, t, 0.09, 'sine', 0.3);
      tone(990, t + 0.08, 0.14, 'sine', 0.3);
    },
    pie() {
      if (!ensure()) return;
      const t = now();
      tone(523, t, 0.1, 'triangle', 0.3);
      tone(659, t + 0.09, 0.1, 'triangle', 0.3);
      tone(784, t + 0.18, 0.18, 'triangle', 0.3);
    },
    /** A thrown knife whistling past. */
    knifeWhoosh() {
      if (!ensure()) return;
      noise(now(), 0.25, 0.16, 3200);
    },
    /** The farmer spots the turkey: two alarm blasts. */
    alarm() {
      if (!ensure()) return;
      const t = now();
      tone(880, t, 0.14, 'square', 0.16, 880);
      tone(880, t + 0.18, 0.14, 'square', 0.16, 660);
    },
    /** A hit: a thud and a squawk. */
    hit() {
      if (!ensure()) return;
      const t = now();
      noise(t, 0.15, 0.3, 700);
      tone(520, t, 0.25, 'sawtooth', 0.25, 140);
    },
    /** Caught by the farmer: a sad descending sting. */
    caught() {
      if (!ensure()) return;
      const t = now();
      tone(392, t, 0.22, 'triangle', 0.3, 370);
      tone(311, t + 0.22, 0.22, 'triangle', 0.3, 290);
      tone(233, t + 0.44, 0.5, 'triangle', 0.3, 180);
    },
    /** Escaped to the woods: a little fanfare. */
    escape() {
      if (!ensure()) return;
      const t = now();
      const notes = [523, 659, 784, 1047];
      for (let i = 0; i < notes.length; i += 1) tone(notes[i], t + i * 0.13, 0.3, 'triangle', 0.3);
      tone(1319, t + 0.55, 0.6, 'triangle', 0.28);
    },
    stage() {
      if (!ensure()) return;
      const t = now();
      tone(440, t, 0.12, 'triangle', 0.25);
      tone(587, t + 0.12, 0.12, 'triangle', 0.25);
      tone(880, t + 0.24, 0.25, 'triangle', 0.25);
    },
  };
}
