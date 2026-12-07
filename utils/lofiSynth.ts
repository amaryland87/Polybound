// The Lo-Fi playlist synthesizer: 4 original tracks built from oscillators and noise.
// The app plays a pre-rendered recording of it (public/music/lofi-loop.m4a, made by scripts/render-music.mjs),
// which costs far less battery than synthesizing live. This module is kept so the recording can be
// re-rendered after a change here, and as a live fallback if the recording can't be loaded.
// It has no app dependencies so the render script can bundle it on its own.

export interface LofiTrack {
  id: string;
  bpm: number;
  swing: number;
  leadType: 'rhodes' | 'flute' | 'bell' | 'chip';
  chords: number[][];
  bass: number[];
  melody: number[][];
  drums: { kick: number[]; snare: number[]; hat: number[] };
}

export const LOFI_TRACKS: LofiTrack[] = [
  // 1. Sky Terrace — warm ambient electric-piano jazz
  {
    id: 'sky-terrace',
    bpm: 76,
    swing: 0.04,
    leadType: 'rhodes',
    chords: [
      [261.63, 329.63, 392.00, 493.88, 587.33], // Cmaj9
      [220.00, 261.63, 329.63, 392.00, 493.88], // Am9
      [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj7
      [196.00, 246.94, 329.63, 349.23, 440.00], // G13
    ],
    bass: [130.81, 110.00, 87.31, 98.00],
    melody: [
      [783.99, 0, 0, 659.25, 0, 587.33, 659.25, 0, 523.25, 0, 0, 0, 493.88, 0, 523.25, 0],
      [659.25, 0, 0, 587.33, 0, 523.25, 0, 493.88, 440.00, 0, 0, 523.25, 0, 587.33, 0, 0],
      [659.25, 0, 783.99, 0, 880.00, 0, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0, 0, 0],
      [587.33, 0, 659.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 0, 493.88, 0, 440.00, 0, 493.88, 0],
    ],
    drums: { kick: [0, 7, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  },
  // 2. Amber Breeze — mellow swung flute-synth groove
  {
    id: 'amber-breeze',
    bpm: 84,
    swing: 0.06,
    leadType: 'flute',
    chords: [
      [174.61, 220.00, 261.63, 329.63], // Fmaj7
      [164.81, 207.65, 261.63, 293.66], // E7#5
      [220.00, 261.63, 329.63, 392.00], // Am9
      [196.00, 233.08, 293.66, 349.23], // Gm9
    ],
    bass: [87.31, 82.41, 110.00, 98.00],
    melody: [
      [659.25, 0, 523.25, 587.33, 659.25, 0, 880.00, 0, 783.99, 0, 659.25, 0, 523.25, 0, 0, 0],
      [622.25, 0, 659.25, 0, 830.61, 0, 659.25, 0, 587.33, 0, 523.25, 0, 493.88, 0, 523.25, 0],
      [659.25, 0, 783.99, 0, 880.00, 0, 1046.5, 0, 880.00, 0, 783.99, 659.25, 587.33, 0, 0, 0],
      [698.46, 0, 587.33, 0, 523.25, 0, 587.33, 659.25, 523.25, 0, 0, 440.00, 523.25, 0, 587.33, 0],
    ],
    drums: { kick: [0, 6, 10], snare: [4, 12, 15], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  },
  // 3. Starlight Chimes — cozy music-box lullaby
  {
    id: 'starlight-chimes',
    bpm: 72,
    swing: 0.03,
    leadType: 'bell',
    chords: [
      [196.00, 246.94, 293.66, 369.99], // Gmaj7
      [246.94, 293.66, 369.99, 440.00], // Bm7
      [261.63, 329.63, 392.00, 493.88], // Cmaj9
      [261.63, 311.13, 392.00, 440.00], // Cm6
    ],
    bass: [98.00, 123.47, 130.81, 130.81],
    melody: [
      [783.99, 0, 739.99, 0, 659.25, 0, 587.33, 0, 493.88, 0, 587.33, 0, 659.25, 0, 0, 0],
      [739.99, 0, 0, 659.25, 0, 587.33, 0, 493.88, 587.33, 0, 659.25, 0, 739.99, 0, 0, 0],
      [783.99, 0, 880.00, 0, 987.77, 0, 880.00, 0, 783.99, 0, 659.25, 0, 587.33, 0, 0, 0],
      [622.25, 0, 659.25, 0, 783.99, 0, 659.25, 0, 622.25, 0, 587.33, 0, 493.88, 0, 0, 0],
    ],
    drums: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14] },
  },
  // 4. Prism Rooftop — warm 8-bit lo-fi chillhop
  {
    id: 'prism-rooftop',
    bpm: 86,
    swing: 0.05,
    leadType: 'chip',
    chords: [
      [293.66, 369.99, 440.00, 554.37], // Dmaj9
      [246.94, 293.66, 369.99, 440.00], // Bm7
      [164.81, 196.00, 246.94, 293.66, 369.99], // Em9
      [220.00, 277.18, 329.63, 392.00], // A13
    ],
    bass: [146.83, 123.47, 82.41, 110.00],
    melody: [
      [587.33, 0, 739.99, 0, 880.00, 0, 739.99, 880.00, 987.77, 0, 880.00, 0, 739.99, 0, 0, 0],
      [739.99, 0, 659.25, 0, 587.33, 0, 493.88, 0, 587.33, 0, 659.25, 0, 739.99, 0, 0, 0],
      [659.25, 0, 739.99, 0, 783.99, 0, 987.77, 0, 880.00, 0, 739.99, 0, 659.25, 0, 587.33, 0],
      [554.37, 0, 659.25, 0, 739.99, 0, 880.00, 0, 739.99, 0, 659.25, 0, 554.37, 0, 0, 0],
    ],
    drums: { kick: [0, 3, 8, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
  },
];

// Each track plays 2 full 4-bar phrases (8 bars = 128 sixteenth-note steps) before advancing
export const STEPS_PER_TRACK = 128;
export const MUSIC_GAIN = 0.24;
export const VINYL_GAIN = 0.14;


function playRhodesChord(audio: BaseAudioContext, bus: AudioNode, freqs: number[], time: number, dur: number) {
  freqs.forEach((f, idx) => {
    const osc = audio.createOscillator();
    const tine = audio.createOscillator();
    const g = audio.createGain();
    const tg = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * (1 + (idx % 2 === 0 ? 0.0018 : -0.0015)), time);
    tine.type = 'triangle';
    tine.frequency.setValueAtTime(f * 2, time);
    tg.gain.setValueAtTime(0.14, time);
    tg.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    const onset = time + idx * 0.014;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.085, onset + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(g);
    tine.connect(tg).connect(g);
    g.connect(bus);
    osc.start(onset);
    tine.start(onset);
    osc.stop(time + dur + 0.08);
    tine.stop(time + dur + 0.08);
  });
}

function playBass(audio: BaseAudioContext, bus: AudioNode, freq: number, time: number, dur: number) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(0.24, time + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, time + dur);
  osc.connect(g).connect(bus);
  osc.start(time);
  osc.stop(time + dur + 0.05);
}

function playLead(audio: BaseAudioContext, bus: AudioNode, freq: number, time: number, dur: number, style: LofiTrack['leadType']) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  if (style === 'chip') {
    osc.type = 'square';
    const f = audio.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1150, time);
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.065, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(f).connect(g).connect(bus);
  } else if (style === 'flute') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.992, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.035);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.11, time + 0.028);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g).connect(bus);
  } else if (style === 'bell') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const hi = audio.createOscillator();
    const hg = audio.createGain();
    hi.type = 'sine';
    hi.frequency.setValueAtTime(freq * 3, time);
    hg.gain.setValueAtTime(0.03, time);
    hg.gain.exponentialRampToValueAtTime(0.0005, time + 0.22);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.11, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur * 1.4);
    osc.connect(g);
    hi.connect(hg).connect(g);
    g.connect(bus);
    hi.start(time);
    hi.stop(time + dur * 1.45);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.115, time + 0.016);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur * 1.3);
    osc.connect(g).connect(bus);
  }
  osc.start(time);
  osc.stop(time + dur * 1.5);
}

function playKick(audio: BaseAudioContext, bus: AudioNode, time: number) {
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
  g.gain.setValueAtTime(0.32, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
  osc.connect(g).connect(bus);
  osc.start(time);
  osc.stop(time + 0.18);
}

function playSnare(audio: BaseAudioContext, bus: AudioNode, noiseBuffer: AudioBuffer, time: number, ghost: boolean) {
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const bp = audio.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1100, time);
  const g = audio.createGain();
  g.gain.setValueAtTime(ghost ? 0.045 : 0.11, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
  src.connect(bp).connect(g).connect(bus);
  src.start(time);
  src.stop(time + 0.12);
}

function playHat(audio: BaseAudioContext, bus: AudioNode, noiseBuffer: AudioBuffer, time: number, accent: boolean) {
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = audio.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(5200, time);
  const g = audio.createGain();
  g.gain.setValueAtTime(accent ? 0.032 : 0.018, time);
  g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
  src.connect(hp).connect(g).connect(bus);
  src.start(time);
  src.stop(time + 0.055);
}

export interface MusicBus {
  /** Where the instruments play into: a warm low-pass filter and an ambient echo follow it */
  master: GainNode;
  /** Volume of the vinyl crackle loop, which bypasses the master */
  vinylGain: GainNode;
  noise: AudioBuffer;
}

// Builds the shared effects chain. Gains start at the given values; vinylStopAt ends the crackle loop (for offline renders).
export function createMusicBus(audio: BaseAudioContext, masterGain: number, vinylLevel: number, vinylStopAt?: number): MusicBus {
  const master = audio.createGain();
  master.gain.setValueAtTime(masterGain, audio.currentTime);

  // Warm lo-fi tape low-pass filter
  const lp = audio.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2050, audio.currentTime);
  lp.Q.setValueAtTime(0.7, audio.currentTime);

  // Cozy stereo-feel ambient echo
  const delay = audio.createDelay(1.0);
  delay.delayTime.setValueAtTime(0.34, audio.currentTime);
  const fb = audio.createGain();
  fb.gain.setValueAtTime(0.24, audio.currentTime);
  const wet = audio.createGain();
  wet.gain.setValueAtTime(0.22, audio.currentTime);

  master.connect(lp);
  lp.connect(audio.destination);
  lp.connect(delay);
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(audio.destination);

  // Shared noise buffer for brushed lo-fi snare & hi-hat
  const nLen = audio.sampleRate * 2;
  const noise = audio.createBuffer(1, nLen, audio.sampleRate);
  const nData = noise.getChannelData(0);
  for (let i = 0; i < nLen; i++) nData[i] = Math.random() * 2 - 1;

  // Subtle warm vinyl crackle loop
  const vLen = audio.sampleRate * 3;
  const vBuf = audio.createBuffer(1, vLen, audio.sampleRate);
  const vd = vBuf.getChannelData(0);
  for (let i = 0; i < vLen; i++) {
    vd[i] = (Math.random() * 2 - 1) * 0.011 + (Math.random() < 0.0004 ? (Math.random() * 2 - 1) * 0.3 : 0);
  }
  const vinyl = audio.createBufferSource();
  vinyl.buffer = vBuf;
  vinyl.loop = true;
  const vFilter = audio.createBiquadFilter();
  vFilter.type = 'bandpass';
  vFilter.frequency.setValueAtTime(1800, audio.currentTime);
  const vinylGain = audio.createGain();
  vinylGain.gain.setValueAtTime(vinylLevel, audio.currentTime);
  vinyl.connect(vFilter).connect(vinylGain).connect(audio.destination);
  vinyl.start();
  if (vinylStopAt !== undefined) vinyl.stop(vinylStopAt);

  return { master, vinylGain, noise };
}

export const stepSeconds = (track: LofiTrack) => 60 / track.bpm / 4;

/** Length of one pass through all four tracks, in seconds: where the recording loops */
export const playlistSeconds = () => LOFI_TRACKS.reduce((sum, tr) => sum + stepSeconds(tr) * STEPS_PER_TRACK, 0);

// Plays one 16th-note step of a track. t is the step's on-beat time; odd steps are swung later.
export function playStep(audio: BaseAudioContext, bus: MusicBus, trackIndex: number, stepIndex: number, t: number) {
  const tr = LOFI_TRACKS[trackIndex % LOFI_TRACKS.length];
  const stepSec = stepSeconds(tr);
  const bar = Math.floor(stepIndex / 16) % tr.chords.length;
  const s = stepIndex % 16;
  const time = t + (s % 2 === 1 ? stepSec * tr.swing * 2.5 : 0);

  if (s === 0) {
    playRhodesChord(audio, bus.master, tr.chords[bar], time, stepSec * 15);
    playBass(audio, bus.master, tr.bass[bar], time, stepSec * 8);
  } else if (s === 10) {
    playBass(audio, bus.master, tr.bass[bar] * 1.5, time, stepSec * 5);
  }

  const note = tr.melody[bar][s];
  if (note > 0) playLead(audio, bus.master, note, time, stepSec * 3.2, tr.leadType);
  if (tr.drums.kick.includes(s)) playKick(audio, bus.master, time);
  if (tr.drums.snare.includes(s)) playSnare(audio, bus.master, bus.noise, time, s === 15);
  if (tr.drums.hat.includes(s)) playHat(audio, bus.master, bus.noise, time, s % 4 === 0);
}

// Schedules the whole playlist once, starting at `start` (used by the offline render)
export function schedulePlaylist(audio: BaseAudioContext, bus: MusicBus, start = 0) {
  let t = start;
  LOFI_TRACKS.forEach((tr, ti) => {
    for (let step = 0; step < STEPS_PER_TRACK; step++) {
      playStep(audio, bus, ti, step, t);
      t += stepSeconds(tr);
    }
  });
}
