import { haptic, hapticSequence, Feel } from './native';

// Procedural WebAudio sound effects + calming ambient background music,
// so the game ships with zero external audio files and works offline & in iOS.
let ctx: AudioContext | null = null;
let muted = false;
let musicMuted = false;

try {
  muted = localStorage.getItem('polybound-muted') === '1';
  musicMuted = localStorage.getItem('polybound-music-muted') === '1';
} catch {
  // storage unavailable; default to audio on
}

function getCtx(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

export const isMuted = () => muted;
export const isMusicMuted = () => musicMuted;

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem('polybound-muted', value ? '1' : '0');
  } catch {
    // ignore
  }
  updateMusicGain();
}

export function setMusicMuted(value: boolean) {
  musicMuted = value;
  try {
    localStorage.setItem('polybound-music-muted', value ? '1' : '0');
  } catch {
    // ignore
  }
  if (!value && !muted) startMusic();
  updateMusicGain();
}

// ── Calming Ambient Background Music ─────────────────────────────────────────
// Serene lo-fi/music-box progression: Fmaj7 → Cmaj7 → Dm9 → Am7 → Bbmaj7 → C6
const CHORDS: number[][] = [
  [174.61, 220.00, 261.63, 329.63], // Fmaj7
  [130.81, 196.00, 246.94, 329.63], // Cmaj7
  [146.83, 220.00, 261.63, 329.63], // Dm9
  [220.00, 261.63, 329.63, 392.00], // Am7
  [116.54, 174.61, 220.00, 293.66], // Bbmaj7
  [130.81, 196.00, 220.00, 329.63], // C6
];

// Gentle C-major / F-lydian pentatonic notes for kalimba/harp plucks
const MELODY_POOL: number[][] = [
  [523.25, 659.25, 587.33, 440.00, 523.25], // over Fmaj7
  [659.25, 587.33, 523.25, 392.00, 493.88], // over Cmaj7
  [587.33, 523.25, 440.00, 659.25, 523.25], // over Dm9
  [523.25, 493.88, 440.00, 392.00, 523.25], // over Am7
  [587.33, 523.25, 440.00, 349.23, 440.00], // over Bbmaj7
  [523.25, 659.25, 783.99, 659.25, 587.33], // over C6
];

let musicMaster: GainNode | null = null;
let musicDelay: DelayNode | null = null;
let musicTimer: number | null = null;
let chordStep = 0;
let musicRunning = false;
let gestureHooked = false;

function ensureMusicBus(audio: AudioContext): GainNode {
  if (musicMaster) return musicMaster;
  const master = audio.createGain();
  const target = muted || musicMuted ? 0 : 0.22;
  master.gain.setValueAtTime(target, audio.currentTime);

  // Warm low-pass filter so the background music stays silky & unobtrusive
  const lp = audio.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1450, audio.currentTime);
  lp.Q.setValueAtTime(0.6, audio.currentTime);

  // Subtle ambient echo for dreamy space
  const delay = audio.createDelay(1.0);
  delay.delayTime.setValueAtTime(0.42, audio.currentTime);
  const fb = audio.createGain();
  fb.gain.setValueAtTime(0.26, audio.currentTime);
  const wet = audio.createGain();
  wet.gain.setValueAtTime(0.28, audio.currentTime);

  master.connect(lp);
  lp.connect(audio.destination);
  lp.connect(delay);
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(audio.destination);

  musicMaster = master;
  musicDelay = delay;
  return master;
}

function updateMusicGain() {
  if (!ctx || !musicMaster) return;
  const hidden = typeof document !== 'undefined' && document.hidden;
  const target = muted || musicMuted || hidden ? 0 : 0.22;
  const now = ctx.currentTime;
  musicMaster.gain.cancelScheduledValues(now);
  musicMaster.gain.setTargetAtTime(target, now, 0.25);
}

function scheduleBar() {
  if (!musicRunning || !ctx || muted || musicMuted) return;
  if (typeof document !== 'undefined' && document.hidden) return;
  if (ctx.state === 'suspended') return;

  const bus = ensureMusicBus(ctx);
  const now = ctx.currentTime + 0.05;
  const barLen = 4.6;
  const idx = chordStep % CHORDS.length;
  const chord = CHORDS[idx];
  const melody = MELODY_POOL[idx];
  chordStep++;

  // 1. Soft breathing warm pad chord
  chord.forEach((freq, i) => {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const peak = i === 0 ? 0.095 : 0.045;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 1.35);
    g.gain.setValueAtTime(peak * 0.85, now + barLen - 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + barLen + 0.6);
    osc.connect(g).connect(bus);
    osc.start(now);
    osc.stop(now + barLen + 0.7);
  });

  // 2. Delicate kalimba / music-box plucks drifting across the bar
  const pluckOffsets = [0.25, 1.15, 2.05, 3.0, 3.85];
  pluckOffsets.forEach((off, i) => {
    if (!ctx) return;
    // Leave occasional gentle space so it feels organic and calming
    if ((chordStep + i) % 4 === 0 && i > 1) return;
    const freq = melody[i % melody.length];
    const t = now + off;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, t);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.14, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);

    osc.connect(g);
    overtone.connect(og).connect(g);
    g.connect(bus);

    osc.start(t);
    overtone.start(t);
    osc.stop(t + 1.55);
    overtone.stop(t + 1.55);
  });
}

export function startMusic() {
  if (muted || musicMuted) return;
  const audio = getCtx();
  if (!audio) return;
  ensureMusicBus(audio);
  updateMusicGain();
  if (musicRunning) return;
  musicRunning = true;
  scheduleBar();
  musicTimer = window.setInterval(scheduleBar, 4600);
}

export function stopMusic() {
  musicRunning = false;
  if (musicTimer !== null) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  updateMusicGain();
  void musicDelay;
}

// Start calming background music automatically on the user's first tap/keypress
// (required by mobile/desktop browser autoplay rules) and pause smoothly when backgrounded.
export function initAudioOnGesture() {
  if (gestureHooked || typeof window === 'undefined') return;
  gestureHooked = true;
  const unlock = () => {
    getCtx();
    if (!muted && !musicMuted) startMusic();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    updateMusicGain();
    if (!document.hidden && !muted && !musicMuted && ctx && !musicRunning) {
      startMusic();
    }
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
  if (muted) return;
  haptic(feel, pattern);
}

// Each event has its own feel, so play can be followed without looking:
// place = one light tap, Core = a rising run of taps (one per square), enclose = a thump then a success
// buzz, illegal move = warning, win = success, loss = error.
function buzzSequence(steps: [Feel, number][], pattern: number | number[]) {
  if (muted) return;
  hapticSequence(steps, pattern);
}

export const sfx = {
  // Soft bubbly UI tap for buttons & map stops
  tap: () => {
    tone(520, 0.06, 'sine', 0.045, 0, 680);
  },
  // Crisp marimba pop when picking up a piece
  select: () => {
    tone(587, 0.09, 'sine', 0.06, 0, 740);
    tone(1174, 0.06, 'triangle', 0.025, 0.01);
  },
  // Light tactile click for rotating or flipping a piece
  rotate: () => {
    tone(480, 0.065, 'triangle', 0.045, 0, 620);
  },
  // Gentle rewind chime when undoing a move
  undo: () => {
    tone(520, 0.09, 'sine', 0.045, 0);
    tone(392, 0.12, 'sine', 0.045, 0.055);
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
  unlock: () => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.32, 'sine', 0.06, 0.55 + i * 0.09));
    buzzSequence([['success', 550]], [0, 550, 40]);
  },
};
