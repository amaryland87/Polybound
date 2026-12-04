import { haptic, hapticSequence, Feel } from './native';

// Procedural WebAudio sound effects + 4-track Lo-Fi Nintendo/Mario-inspired background playlist,
// so the game ships with zero external audio files and works offline & in iOS.
let ctx: AudioContext | null = null;
let muted = false;
let musicMuted = false;
let hapticsEnabled = true;
let backgrounded = false;

const HAPTICS_KEY = 'polybound:haptics';

try {
  muted = localStorage.getItem('polybound-muted') === '1';
  musicMuted = localStorage.getItem('polybound-music-muted') === '1';
  const storedHaptics = localStorage.getItem(HAPTICS_KEY);
  if (storedHaptics !== null) hapticsEnabled = storedHaptics !== '0' && storedHaptics !== 'false';
} catch {
  // storage unavailable; default to audio & haptics on
}

function isHidden(): boolean {
  return backgrounded || (typeof document !== 'undefined' && document.hidden);
}

function getCtx(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended' && !muted && !isHidden()) {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

export const isMuted = () => muted;
export const isMusicMuted = () => musicMuted;
export const isHapticsEnabled = () => hapticsEnabled;

export function setHapticsEnabled(value: boolean) {
  hapticsEnabled = value;
  try {
    localStorage.setItem(HAPTICS_KEY, value ? '1' : '0');
  } catch {
    // ignore
  }
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem('polybound-muted', value ? '1' : '0');
  } catch {
    // ignore
  }
  if (value) {
    clearMusicTimer();
    updateMusicGain();
    if (ctx && ctx.state === 'running') {
      void ctx.suspend().catch(() => {});
    }
  } else {
    if (!isHidden()) {
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().then(() => {
          updateMusicGain();
          if (!muted && !musicMuted && musicRunning && musicTimer === null) scheduleNextStep();
        }).catch(() => {});
      }
      if (!musicMuted) startMusic();
    }
    updateMusicGain();
  }
}

export function setMusicMuted(value: boolean) {
  musicMuted = value;
  try {
    localStorage.setItem('polybound-music-muted', value ? '1' : '0');
  } catch {
    // ignore
  }
  if (value) {
    clearMusicTimer();
  } else if (!muted && !isHidden()) {
    startMusic();
  }
  updateMusicGain();
}

// ── 4-Track Lo-Fi Playlist (cycles smoothly through all four) ────────────────
interface LofiTrack {
  id: string;
  bpm: number;
  swing: number;
  leadType: 'rhodes' | 'flute' | 'bell' | 'chip';
  chords: number[][];
  bass: number[];
  melody: number[][];
  drums: { kick: number[]; snare: number[]; hat: number[] };
}

const LOFI_TRACKS: LofiTrack[] = [
  // 1. Cloudtop Rhodes — dreamy Mario 64 water-level Rhodes jazz
  {
    id: 'cloudtop',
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
  // 2. Mushroom Coffee — bouncy SMW swing + retro flute-synth
  {
    id: 'mushroom',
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
  // 3. Starlight Yoshi — cozy music-box lullaby
  {
    id: 'yoshi',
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
  // 4. Pixel Rooftop — warm 8-bit lo-fi chillhop
  {
    id: 'pixel',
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
const STEPS_PER_TRACK = 128;
const MUSIC_GAIN = 0.24;
const VINYL_GAIN = 0.14;

let musicMaster: GainNode | null = null;
let vinylGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let musicTimer: number | null = null;
let trackIndex = 0;
let stepIndex = 0;
let musicRunning = false;
let gestureHooked = false;

function ensureMusicBus(audio: AudioContext): GainNode {
  if (musicMaster) return musicMaster;
  const master = audio.createGain();
  const hidden = typeof document !== 'undefined' && document.hidden;
  master.gain.setValueAtTime(muted || musicMuted || hidden ? 0 : MUSIC_GAIN, audio.currentTime);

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
  noiseBuffer = audio.createBuffer(1, nLen, audio.sampleRate);
  const nData = noiseBuffer.getChannelData(0);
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
  vinylGain = audio.createGain();
  vinylGain.gain.setValueAtTime(muted || musicMuted || hidden ? 0 : VINYL_GAIN, audio.currentTime);
  vinyl.connect(vFilter).connect(vinylGain).connect(audio.destination);
  vinyl.start();

  musicMaster = master;
  return master;
}

function updateMusicGain() {
  if (!ctx || !musicMaster) return;
  const on = !muted && !musicMuted && !isHidden() && musicRunning;
  const now = ctx.currentTime;
  musicMaster.gain.cancelScheduledValues(now);
  musicMaster.gain.setTargetAtTime(on ? MUSIC_GAIN : 0, now, 0.25);
  if (vinylGain) {
    vinylGain.gain.cancelScheduledValues(now);
    vinylGain.gain.setTargetAtTime(on ? VINYL_GAIN : 0, now, 0.25);
  }
}

function playRhodesChord(audio: AudioContext, bus: GainNode, freqs: number[], time: number, dur: number) {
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

function playBass(audio: AudioContext, bus: GainNode, freq: number, time: number, dur: number) {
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

function playLead(audio: AudioContext, bus: GainNode, freq: number, time: number, dur: number, style: LofiTrack['leadType']) {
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

function playKick(audio: AudioContext, bus: GainNode, time: number) {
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

function playSnare(audio: AudioContext, bus: GainNode, time: number, ghost: boolean) {
  if (!noiseBuffer) return;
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

function playHat(audio: AudioContext, bus: GainNode, time: number, accent: boolean) {
  if (!noiseBuffer) return;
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

function clearMusicTimer() {
  if (musicTimer !== null) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
}

function scheduleNextStep() {
  musicTimer = null;
  if (!musicRunning || muted || musicMuted || isHidden()) return;
  const tr = LOFI_TRACKS[trackIndex % LOFI_TRACKS.length];
  const stepSec = 60 / tr.bpm / 4;

  if (ctx && ctx.state === 'running') {
    const bus = ensureMusicBus(ctx);
    const bar = Math.floor(stepIndex / 16) % tr.chords.length;
    const s = stepIndex % 16;
    const swingOffset = s % 2 === 1 ? stepSec * tr.swing * 2.5 : 0;
    const t = ctx.currentTime + 0.04 + swingOffset;

    if (s === 0) {
      playRhodesChord(ctx, bus, tr.chords[bar], t, stepSec * 15);
      playBass(ctx, bus, tr.bass[bar], t, stepSec * 8);
    } else if (s === 10) {
      playBass(ctx, bus, tr.bass[bar] * 1.5, t, stepSec * 5);
    }

    const note = tr.melody[bar][s];
    if (note > 0) playLead(ctx, bus, note, t, stepSec * 3.2, tr.leadType);
    if (tr.drums.kick.includes(s)) playKick(ctx, bus, t);
    if (tr.drums.snare.includes(s)) playSnare(ctx, bus, t, s === 15);
    if (tr.drums.hat.includes(s)) playHat(ctx, bus, t, s % 4 === 0);

    stepIndex++;
    if (stepIndex >= STEPS_PER_TRACK) {
      stepIndex = 0;
      trackIndex = (trackIndex + 1) % LOFI_TRACKS.length;
    }
  }

  // Schedule next 16th note using the active track's BPM so tempo transitions stay tight
  if (!musicRunning || muted || musicMuted || isHidden()) return;
  const nextTrack = LOFI_TRACKS[trackIndex % LOFI_TRACKS.length];
  const nextStepMs = (60 / nextTrack.bpm / 4) * 1000;
  musicTimer = window.setTimeout(scheduleNextStep, nextStepMs);
}

export function startMusic() {
  if (muted || musicMuted || isHidden()) return;
  const audio = getCtx();
  if (!audio) return;
  ensureMusicBus(audio);
  musicRunning = true;
  updateMusicGain();
  if (musicTimer === null) {
    scheduleNextStep();
  }
}

export function stopMusic() {
  musicRunning = false;
  clearMusicTimer();
  updateMusicGain();
}

export function suspendAudioForBackground() {
  backgrounded = true;
  clearMusicTimer();
  updateMusicGain();
  if (ctx && ctx.state === 'running') {
    void ctx.suspend().catch(() => {});
  }
}

export function resumeAudioFromBackground() {
  backgrounded = false;
  if (muted) return;
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().then(() => {
      updateMusicGain();
      if (!muted && !musicMuted && !isHidden()) {
        if (musicRunning && musicTimer === null) scheduleNextStep();
        else if (!musicRunning) startMusic();
      }
    }).catch(() => {});
  } else {
    updateMusicGain();
    if (!muted && !musicMuted && !isHidden()) {
      if (ctx && !musicRunning) startMusic();
      else if (musicRunning && musicTimer === null) scheduleNextStep();
    }
  }
}

// Start the Lo-Fi playlist automatically on the user's first tap/keypress
// (required by mobile/desktop browser autoplay rules) and pause smoothly when backgrounded.
export function initAudioOnGesture() {
  if (gestureHooked || typeof window === 'undefined') return;
  gestureHooked = true;
  const unlock = () => {
    getCtx();
    if (!muted && !musicMuted && !isHidden()) startMusic();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendAudioForBackground();
    else resumeAudioFromBackground();
  });
}

// ── Tactile Sound Effects ────────────────────────────────────────────────────

function tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0, slideTo?: number) {
  if (muted) return;
  const audio = getCtx();
  if (!audio) return;
  try {
    const t = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    }
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  } catch {
    // audio not available
  }
}

// Short buzz: the Taptic Engine in the iOS app, navigator.vibrate on Android browsers
export function buzz(feel: Feel, pattern: number | number[]) {
  if (!hapticsEnabled) return;
  haptic(feel, pattern);
}

// Each event has its own feel, so play can be followed without looking:
// place = one light tap, Core = a rising run of taps (one per square), enclose = a thump then a success
// buzz, illegal move = warning, win = success, loss = error.
function buzzSequence(steps: [Feel, number][], pattern: number | number[]) {
  if (!hapticsEnabled) return;
  hapticSequence(steps, pattern);
}

export const sfx = {
  // Soft bubbly UI tap for buttons & map stops
  tap: () => {
    tone(520, 0.06, 'sine', 0.045, 0, 680);
    buzz('light', 8);
  },
  // Crisp marimba pop when picking up a piece
  select: () => {
    tone(587, 0.09, 'sine', 0.06, 0, 740);
    tone(1174, 0.06, 'triangle', 0.025, 0.01);
    buzz('light', 10);
  },
  // Light tactile click for rotating or flipping a piece
  rotate: () => {
    tone(480, 0.065, 'triangle', 0.045, 0, 620);
    buzz('light', 8);
  },
  // Gentle rewind chime when undoing a move
  undo: () => {
    tone(520, 0.09, 'sine', 0.045, 0);
    tone(392, 0.12, 'sine', 0.045, 0.055);
    buzz('light', 10);
  },
  // Light haptic detent when snapping onto a new grid cell during drag
  snap: () => {
    tone(660, 0.02, 'sine', 0.015);
    buzz('light', 6);
  },
  // Quiet peg-click + light haptic for the SpinWheel
  tick: () => {
    tone(880, 0.025, 'triangle', 0.028, 0, 520);
    buzz('light', 6);
  },
  // Subtle distinct placement cue for AI moves
  aiMove: () => {
    tone(311.13, 0.12, 'sine', 0.045, 0, 277.18);
    tone(466.16, 0.14, 'triangle', 0.025, 0.02);
  },
  // Soft warning chime + haptic when the turn timer is running low
  timerWarn: () => {
    tone(740, 0.14, 'sine', 0.05, 0);
    tone(587.33, 0.18, 'sine', 0.045, 0.09);
    buzz('warning', [18, 35, 18]);
  },
  // Immediate medium haptic + crystalline activation chime for boosters
  booster: () => {
    tone(523.25, 0.12, 'triangle', 0.06, 0, 783.99);
    tone(1046.5, 0.22, 'sine', 0.055, 0.05);
    buzz('medium', 20);
  },
  // Satisfying wooden/crystal tile snap when confirming a placement
  place: (player: 1 | 2) => {
    const base = player === 1 ? 246.94 : 293.66;
    tone(base, 0.14, 'triangle', 0.075, 0, base * 0.88);
    tone(base * 2, 0.18, 'sine', 0.06, 0.025);
    tone(base * 3, 0.14, 'sine', 0.025, 0.04);
    buzz('light', 12);
  },
  // Soft muted double-knock for illegal placement (gentle, never harsh)
  invalid: () => {
    tone(185, 0.11, 'triangle', 0.055, 0, 140);
    tone(155, 0.12, 'triangle', 0.045, 0.08, 125);
    buzz('warning', [20, 30, 20]);
  },
  // Shimmering ascending bell arpeggio, one note per Core square taken
  core: (squares: number) => {
    const notes = [784, 880, 988, 1175, 1319];
    const n = Math.min(squares, notes.length);
    for (let i = 0; i < n; i++) {
      tone(notes[i], 0.22, 'sine', 0.055, 0.1 + i * 0.065);
      tone(notes[i] * 2, 0.14, 'sine', 0.018, 0.1 + i * 0.065);
    }
    const feels: Feel[] = ['light', 'medium', 'medium', 'heavy', 'heavy'];
    buzzSequence(
      feels.slice(0, n).map((f, i) => [f, i ? 60 : 120] as [Feel, number]),
      Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? 45 : 12))
    );
  },
  // Rich triumphant chord bloom when enclosing opponent pieces
  surround: (count = 1) => {
    const lift = Math.pow(1.122, Math.max(0, count - 1) * 2);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f * lift, 0.28, 'triangle', 0.065, i * 0.065));
    tone(130.81 * lift, 0.45, 'sine', 0.085);
    if (count > 1) [1318.5, 1568].forEach((f, i) => tone(f * lift, 0.32, 'sine', 0.05, 0.3 + i * 0.08));
    buzzSequence(
      count > 1 ? [['heavy', 0], ['heavy', 110], ['success', 140]] : [['heavy', 0], ['success', 160]],
      count > 1 ? [30, 40, 30, 40, 60] : [25, 40, 40]
    );
  },
  skip: () => {
    tone(330, 0.22, 'sine', 0.05, 0, 260);
    buzz('warning', 40);
  },
  // Warm victory fanfare or gentle descending cadence
  gameOver: (won: boolean) => {
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 329.63, 261.63];
    notes.forEach((f, i) => {
      tone(f, 0.42, 'triangle', 0.065, i * 0.11);
      if (won) tone(f * 1.5, 0.3, 'sine', 0.025, i * 0.11 + 0.02);
    });
    buzzSequence([[won ? 'success' : 'error', 0]], won ? [40, 60, 80] : [80]);
  },
  // Celebratory rising harp glissando + sparkle chime when traveling up to a new level on the map
  levelUp: () => {
    const gliss = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
    gliss.forEach((f, i) => tone(f, 0.26, 'sine', 0.05, 0.32 + i * 0.085));
    // Arrival sparkle chord
    [783.99, 1046.5, 1567.98].forEach((f, i) => tone(f, 0.5, 'triangle', 0.055, 1.32 + i * 0.04));
    buzzSequence([['light', 350], ['success', 1320]], [0, 350, 20, 950, 50]);
  },
  unlock: (delaySec = 0.55) => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.32, 'sine', 0.06, delaySec + i * 0.09));
    const delayMs = Math.max(0, Math.round(delaySec * 1000));
    buzzSequence([['success', delayMs]], delayMs > 0 ? [0, delayMs, 40] : 40);
  },
};
