// Sound, all synthesized: no audio files, no network. A tiny step sequencer plays a
// gentle looping melody under the game, and each event gets its own small blip.
// Audio starts on the first user gesture (browsers block it before that).

/** Notes of the lantern theme, as [midi, beats] pairs, looping. */
const MELODY = [
  [72, 1], [76, 1], [79, 1], [76, 1], [74, 1], [71, 1], [74, 1], [76, 1],
  [77, 1], [79, 1], [81, 1], [79, 1], [76, 1], [74, 1], [72, 0.5], [71, 0.5],
];
/** A low root that hums under the melody, one note per bar. */
const BASS = [48, 45, 43, 41];

/** Beats per minute of the loop. */
const BPM = 92;

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    musicGain: null,
    muted: false,
    started: false,
    step: 0,
    nextTime: 0,
    timer: null,
  };
  return audio;
}

/** Start the audio graph. Call from a user gesture. */
export function ensureAudio(audio) {
  if (audio.started) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.musicGain = audio.ctx.createGain();
    audio.musicGain.gain.value = 0.16;
    audio.musicGain.connect(audio.master);
    audio.started = true;
    audio.nextTime = audio.ctx.currentTime + 0.1;
    audio.timer = window.setInterval(() => scheduleMusic(audio), 120);
  } catch {
    audio.started = false;
  }
}

function scheduleMusic(audio) {
  if (!audio.ctx || audio.muted) return;
  const beat = 60 / BPM;
  while (audio.nextTime < audio.ctx.currentTime + 0.35) {
    const [midi, beats] = MELODY[audio.step % MELODY.length];
    const bar = Math.floor(audio.step / MELODY.length) % BASS.length;
    const when = audio.nextTime;
    pluck(audio, midiToFreq(midi), when, beat * beats * 0.9, 0.5);
    if (audio.step % MELODY.length === 0) {
      pluck(audio, midiToFreq(BASS[bar]), when, beat * 4, 0.35);
    }
    audio.nextTime += beat * beats;
    audio.step += 1;
  }
}

/** One soft plucked note. */
function pluck(audio, freq, when, duration, volume) {
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
  osc.connect(gain);
  gain.connect(audio.musicGain);
  osc.start(when);
  osc.stop(when + duration + 0.05);
}

/** A short effect blip, above the music. */
function blip(audio, freq, duration, type, volume, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

/** Toggle mute. Returns the new muted state. */
export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

export const sfx = {
  step(audio) { blip(audio, 190, 0.05, 'triangle', 0.05); },
  crystal(audio) { blip(audio, 880, 0.18, 'sine', 0.22, 1320); },
  star(audio) { blip(audio, 660, 0.22, 'sine', 0.2, 990); blip(audio, 990, 0.22, 'sine', 0.12, 1320); },
  shard(audio) { blip(audio, 1174, 0.25, 'sine', 0.2, 1568); },
  tool(audio) { blip(audio, 520, 0.12, 'square', 0.1, 780); },
  door(audio) { blip(audio, 220, 0.3, 'triangle', 0.18, 440); },
  reveal(audio) { blip(audio, 440, 0.4, 'sine', 0.16, 880); },
  freeze(audio) { blip(audio, 1046, 0.35, 'sine', 0.14, 523); },
  dash(audio) { blip(audio, 300, 0.15, 'sawtooth', 0.08, 600); },
  portal(audio) { blip(audio, 392, 0.3, 'sine', 0.18, 784); blip(audio, 784, 0.3, 'sine', 0.1, 392); },
  flame(audio) { blip(audio, 160, 0.35, 'sawtooth', 0.22, 70); },
  shadow(audio) { blip(audio, 110, 0.5, 'sawtooth', 0.2, 55); },
  exitOpen(audio) {
    [523, 659, 784, 1046].forEach((f, i) => {
      window.setTimeout(() => blip(audio, f, 0.3, 'sine', 0.2), i * 90);
    });
  },
  level(audio) {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      window.setTimeout(() => blip(audio, f, 0.35, 'sine', 0.2), i * 110);
    });
  },
  win(audio) {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => {
      window.setTimeout(() => blip(audio, f, 0.4, 'sine', 0.22), i * 130);
    });
  },
  over(audio) {
    [392, 330, 262, 196].forEach((f, i) => {
      window.setTimeout(() => blip(audio, f, 0.4, 'sine', 0.18), i * 150);
    });
  },
};
