import { Capacitor, registerPlugin } from '@capacitor/core';
import { haptic, hapticSequence, Feel } from './native';
import { kvGet, kvSet } from './kv';
import { MUSIC_GAIN, VINYL_GAIN, LOFI_TRACKS, STEPS_PER_TRACK, MusicBus, createMusicBus, playStep, stepSeconds } from './lofiSynth';
import { LOFI_LOOP } from './lofiLoop';

interface NativeAudioPlugin {
  sync(options: { muted?: boolean; musicMuted?: boolean; musicRunning?: boolean }): Promise<void>;
  playSfx(options: { name: string; arg?: number; boolArg?: boolean }): Promise<void>;
}

const NativeAudio = registerPlugin<NativeAudioPlugin>('NativeAudio');
const useNativeAudio = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

function syncNativeAudio() {
  if (!useNativeAudio) return;
  void NativeAudio.sync({ muted, musicMuted, musicRunning }).catch(() => {});
}

function playNativeSfx(name: string, arg?: number, boolArg?: boolean): boolean {
  if (!useNativeAudio) return false;
  if (!muted) {
    void NativeAudio.playSfx({ name, arg, boolArg }).catch(() => {});
  }
  return true;
}

// Procedural WebAudio sound effects + a 4-track original Lo-Fi background playlist.
// The playlist is synthesized by utils/lofiSynth.ts, but the app plays a pre-rendered recording of it
// (public/music/lofi-loop.m4a): one looping buffer instead of creating oscillators for every note keeps
// the phone cool. The live synth is only a fallback if the recording can't be loaded or decoded.
// When nothing is playing, the audio context is suspended so the audio hardware can sleep.
let ctx: AudioContext | null = null;
let muted = false;
let musicMuted = false;
let hapticsEnabled = true;
let backgrounded = false;

const HAPTICS_KEY = 'polybound:haptics';

export function syncAudioPrefs() {
  try {
    muted = kvGet('polybound-muted') === '1';
    musicMuted = kvGet('polybound-music-muted') === '1';
    const storedHaptics = kvGet(HAPTICS_KEY);
    if (storedHaptics !== null) hapticsEnabled = storedHaptics !== '0' && storedHaptics !== 'false';
  } catch {
    // storage unavailable; default to audio & haptics on
  }
  syncNativeAudio();
}

syncAudioPrefs();

function isHidden(): boolean {
  return backgrounded || (typeof document !== 'undefined' && document.hidden);
}

function createAudioContext(): AudioContext | null {
  try {
    const audio = new AudioContext();
    audio.addEventListener('statechange', () => {
      if (ctx !== audio) return;
      if (audio.state === 'running' && musicOn()) {
        syncMusic();
      }
    });
    return audio;
  } catch {
    return null;
  }
}

function rebuildCtx(): AudioContext | null {
  const prev = ctx;
  ctx = null;
  loopPlayer = null;
  liveBus = null;
  clearMusicTimer();
  if (prev && prev.state !== 'closed') {
    void prev.close().catch(() => {});
  }
  // Decoded AudioBuffers can be reused across contexts with matching sampleRate,
  // but clearing loopLoad/loopBuffer guarantees a clean decode if sampleRate changed.
  loopBuffer = null;
  loopLoad = null;
  ctx = createAudioContext();
  return ctx;
}

function getCtx(): AudioContext | null {
  if (useNativeAudio) return null;
  try {
    if (!ctx || ctx.state === 'closed') ctx = createAudioContext();
    if (!ctx) return null;
    // Handle both 'suspended' and iOS WebKit's 'interrupted' state (after calls/Siri/alarms/tab switches)
    if (ctx.state !== 'running' && !muted && !isHidden()) {
      const audio = ctx;
      void audio.resume().then(() => {
        if (ctx === audio && musicOn()) syncMusic();
      }).catch(() => {});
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
  kvSet(HAPTICS_KEY, value ? '1' : '0');
}

export function setMuted(value: boolean) {
  muted = value;
  kvSet('polybound-muted', value ? '1' : '0');
  if (useNativeAudio) {
    if (!value && !musicMuted) musicRunning = true;
    syncNativeAudio();
    return;
  }
  if (value) {
    syncMusic(true);
    if (ctx && ctx.state === 'running') void ctx.suspend().catch(() => {});
  } else if (!isHidden()) {
    if (!musicMuted) startMusic();
    else resumeThenSync();
  }
}

export function setMusicMuted(value: boolean) {
  musicMuted = value;
  kvSet('polybound-music-muted', value ? '1' : '0');
  if (useNativeAudio) {
    if (!value && !muted) musicRunning = true;
    syncNativeAudio();
    return;
  }
  if (!value && !muted && !isHidden()) startMusic();
  else syncMusic();
}

// ── Music playback ───────────────────────────────────────────────────────────

let musicRunning = false; // the app wants music (true after the first tap)
let gestureHooked = false;

const musicOn = () => musicRunning && !muted && !musicMuted && !isHidden();

// Recorded loop
let loopBuffer: AudioBuffer | null = null;
let loopLoad: Promise<void> | null = null;
let loopPlayer: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let loopStartedAt = 0; // context time the current source started
let loopPos = 0; // where in the loop (seconds) the current source started, so music resumes where it left off
let useLiveSynth = false; // the recording failed to load: synthesize live instead

function loadLoop(audio: AudioContext): Promise<void> {
  if (!loopLoad) {
    loopLoad = fetch(LOFI_LOOP.url)
      .then(r => {
        if (!r.ok) throw new Error(`music ${r.status}`);
        return r.arrayBuffer();
      })
      .then(data => audio.decodeAudioData(data))
      .then(buf => {
        // Very old Safari only has the callback form of decodeAudioData and resolves to nothing here
        if (!buf) throw new Error('decode');
        loopBuffer = buf;
      })
      .catch(() => { useLiveSynth = true; });
  }
  return loopLoad;
}

function startLoop(audio: AudioContext, buffer: AudioBuffer) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.setTargetAtTime(LOFI_LOOP.gain, audio.currentTime, 0.25);
  gain.connect(audio.destination);
  const src = audio.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.loopStart = LOFI_LOOP.loopStart;
  src.loopEnd = LOFI_LOOP.loopStart + LOFI_LOOP.loopSeconds;
  src.connect(gain);
  src.start(audio.currentTime, LOFI_LOOP.loopStart + loopPos);
  loopStartedAt = audio.currentTime;
  loopPlayer = { src, gain };
}

function stopLoop(audio: AudioContext, immediate: boolean) {
  if (!loopPlayer) return;
  const { src, gain } = loopPlayer;
  loopPlayer = null;
  const elapsed = Number.isFinite(audio.currentTime - loopStartedAt) ? audio.currentTime - loopStartedAt : 0;
  loopPos = (((loopPos + elapsed) % LOFI_LOOP.loopSeconds) + LOFI_LOOP.loopSeconds) % LOFI_LOOP.loopSeconds;
  const now = audio.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(0, now, immediate ? 0.01 : 0.12);
  try { src.stop(now + (immediate ? 0.05 : 0.6)); } catch { /* already stopped */ }
}

// Brings playback in line with musicOn(). `immediate` skips the fade (muting, going to the background).
function syncMusic(immediate = false) {
  const audio = ctx;
  if (!audio) return;
  if (useLiveSynth) {
    syncLiveSynth(audio);
  } else if (musicOn()) {
    if (!loopBuffer) {
      void loadLoop(audio).then(() => syncMusic());
      return;
    }
    if (!loopPlayer) startLoop(audio, loopBuffer);
  } else {
    stopLoop(audio, immediate);
  }
  if (!musicOn()) scheduleIdleSuspend(1000);
}

// Resume the context (if it was suspended) before starting anything, so new sources don't queue up silently
function resumeThenSync() {
  if (useNativeAudio) {
    syncNativeAudio();
    return;
  }
  const audio = getCtx();
  if (!audio) return;
  if (audio.state !== 'running' && !muted && !isHidden()) {
    void audio.resume().then(() => {
      if (ctx === audio) syncMusic();
    }, () => {
      // Context failed to resume (e.g. stuck interrupted after window switch); rebuild once and retry
      if (ctx === audio && !muted && !isHidden()) {
        const fresh = rebuildCtx();
        if (fresh) void fresh.resume().then(() => syncMusic(), () => {});
      }
    });
  } else {
    syncMusic();
  }
}

// Suspend the context once nothing has played for a while: a running context keeps the audio hardware awake
// even when silent. Any sound effect resumes it (see getCtx).
const IDLE_SUSPEND_MS = 4000;
let idleTimer: number | null = null;
function scheduleIdleSuspend(soundMs: number) {
  if (typeof window === 'undefined') return;
  if (idleTimer !== null) clearTimeout(idleTimer);
  idleTimer = window.setTimeout(() => {
    idleTimer = null;
    if (ctx && ctx.state === 'running' && !musicOn() && !loopPlayer) void ctx.suspend().catch(() => {});
  }, soundMs + IDLE_SUSPEND_MS);
}

// Live synth fallback: schedules each 16th note just before it plays
let liveBus: MusicBus | null = null;
let musicTimer: number | null = null;
let trackIndex = 0;
let stepIndex = 0;

function syncLiveSynth(audio: AudioContext) {
  const on = musicOn();
  if (on && !liveBus) liveBus = createMusicBus(audio, 0, 0);
  if (liveBus) {
    const now = audio.currentTime;
    for (const [node, level] of [[liveBus.master, MUSIC_GAIN], [liveBus.vinylGain, VINYL_GAIN]] as const) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(on ? level : 0, now, 0.25);
    }
  }
  if (!on) clearMusicTimer();
  else if (musicTimer === null) scheduleNextStep();
}

function clearMusicTimer() {
  if (musicTimer !== null) {
    clearTimeout(musicTimer);
    musicTimer = null;
  }
}

function scheduleNextStep() {
  musicTimer = null;
  if (!musicOn() || !liveBus) return;
  if (ctx && ctx.state === 'running') {
    playStep(ctx, liveBus, trackIndex, stepIndex, ctx.currentTime + 0.04);
    stepIndex++;
    if (stepIndex >= STEPS_PER_TRACK) {
      stepIndex = 0;
      trackIndex = (trackIndex + 1) % LOFI_TRACKS.length;
    }
  }
  // Schedule next 16th note using the active track's BPM so tempo transitions stay tight
  musicTimer = window.setTimeout(scheduleNextStep, stepSeconds(LOFI_TRACKS[trackIndex]) * 1000);
}

let recoveryTimer: number | null = null;

function clearRecoveryTimer() {
  if (recoveryTimer !== null) {
    clearTimeout(recoveryTimer);
    recoveryTimer = null;
  }
}

export function startMusic() {
  if (muted || musicMuted || isHidden()) return;
  musicRunning = true;
  if (useNativeAudio) {
    syncNativeAudio();
    return;
  }
  resumeThenSync();
}

export function stopMusic() {
  musicRunning = false;
  if (useNativeAudio) {
    syncNativeAudio();
    return;
  }
  syncMusic();
}

export function suspendAudioForBackground() {
  backgrounded = true;
  clearRecoveryTimer();
  if (useNativeAudio) return; // handled natively by PolyboundAudioEngine
  syncMusic(true);
  if (ctx && ctx.state === 'running') {
    void ctx.suspend().catch(() => {});
  }
}

export function resumeAudioFromBackground() {
  backgrounded = false;
  if (useNativeAudio) {
    if (!muted && !musicMuted) musicRunning = true;
    syncNativeAudio();
    return;
  }
  if (muted) return;
  if (!musicMuted && (ctx || musicRunning)) musicRunning = true;
  if (!ctx && !musicRunning) return;
  resumeThenSync();
  // Browsers/OS occasionally take a moment to hand the audio route back after switching windows.
  if (typeof window !== 'undefined') {
    clearRecoveryTimer();
    recoveryTimer = window.setTimeout(() => {
      recoveryTimer = null;
      if (muted || isHidden()) return;
      const needsMusic = musicOn() && !useLiveSynth && !loopPlayer;
      const stalled = !ctx || ctx.state !== 'running';
      if (stalled || needsMusic) {
        if (ctx && (ctx.state as string) === 'interrupted') {
          rebuildCtx();
        }
        resumeThenSync();
      }
    }, 250);
  }
}

// Start the Lo-Fi playlist automatically on the user's first tap/keypress
// (required by mobile/desktop browser autoplay rules) and recover cleanly after window/tab switches.
export function initAudioOnGesture() {
  if (gestureHooked || typeof window === 'undefined') return;
  gestureHooked = true;
  if (useNativeAudio) {
    if (!muted && !musicMuted && !isHidden()) {
      musicRunning = true;
    }
    syncNativeAudio();
    return;
  }
  let unlocked = false;
  const onGesture = () => {
    if (!unlocked) {
      unlocked = true;
      getCtx();
      if (!muted && !musicMuted && !isHidden()) startMusic();
      else scheduleIdleSuspend(0);
      return;
    }
    // After a tab/window switch, some browsers block ctx.resume() outside a user gesture.
    // Recover on the very next tap/keypress if audio is still suspended or music stopped.
    if (muted || isHidden()) return;
    const needsMusic = musicOn() && !useLiveSynth && !loopPlayer;
    if ((ctx && ctx.state !== 'running') || needsMusic) {
      if (ctx && (ctx.state as string) === 'interrupted') rebuildCtx();
      resumeThenSync();
    }
  };
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendAudioForBackground();
    else resumeAudioFromBackground();
  });
  window.addEventListener('pageshow', () => {
    if (!document.hidden) resumeAudioFromBackground();
  });
  window.addEventListener('focus', () => {
    if (!document.hidden) resumeAudioFromBackground();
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
    scheduleIdleSuspend((delay + duration) * 1000);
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
    if (!playNativeSfx('tap')) tone(520, 0.06, 'sine', 0.045, 0, 680);
    buzz('light', 8);
  },
  // Crisp marimba pop when picking up a piece
  select: () => {
    if (!playNativeSfx('select')) {
      tone(587, 0.09, 'sine', 0.06, 0, 740);
      tone(1174, 0.06, 'triangle', 0.025, 0.01);
    }
    buzz('light', 10);
  },
  // Light tactile click for rotating or flipping a piece
  rotate: () => {
    if (!playNativeSfx('rotate')) tone(480, 0.065, 'triangle', 0.045, 0, 620);
    buzz('light', 8);
  },
  // Gentle rewind chime when undoing a move
  undo: () => {
    if (!playNativeSfx('undo')) {
      tone(520, 0.09, 'sine', 0.045, 0);
      tone(392, 0.12, 'sine', 0.045, 0.055);
    }
    buzz('light', 10);
  },
  // Light haptic detent when snapping onto a new grid cell during drag
  snap: () => {
    if (!playNativeSfx('snap')) tone(660, 0.02, 'sine', 0.015);
    buzz('light', 6);
  },
  // Quiet peg-click + light haptic for the SpinWheel
  tick: () => {
    if (!playNativeSfx('tick')) tone(880, 0.025, 'triangle', 0.028, 0, 520);
    buzz('light', 6);
  },
  // Subtle swoosh-to-thud placement cue + light tactile tap for AI moves
  aiMove: () => {
    if (!playNativeSfx('aiMove')) {
      tone(420, 0.08, 'sine', 0.032, 0, 260);
      tone(293.66, 0.13, 'triangle', 0.05, 0.045, 246.94);
      tone(466.16, 0.12, 'sine', 0.025, 0.055);
    }
    buzz('light', 10);
  },
  // Soft warning chime + haptic when the turn timer is running low
  timerWarn: () => {
    if (!playNativeSfx('timerWarn')) {
      tone(740, 0.14, 'sine', 0.05, 0);
      tone(587.33, 0.18, 'sine', 0.045, 0.09);
    }
    buzz('warning', [18, 35, 18]);
  },
  // Immediate medium haptic + crystalline activation chime for boosters
  booster: () => {
    if (!playNativeSfx('booster')) {
      tone(523.25, 0.12, 'triangle', 0.06, 0, 783.99);
      tone(1046.5, 0.22, 'sine', 0.055, 0.05);
    }
    buzz('medium', 20);
  },
  // Satisfying wooden/crystal tile snap when confirming a placement
  place: (player: 1 | 2) => {
    if (!playNativeSfx('place', player)) {
      const base = player === 1 ? 246.94 : 293.66;
      tone(base, 0.14, 'triangle', 0.075, 0, base * 0.88);
      tone(base * 2, 0.18, 'sine', 0.06, 0.025);
      tone(base * 3, 0.14, 'sine', 0.025, 0.04);
    }
    buzz('medium', 16);
  },
  // Soft muted double-knock for illegal placement (gentle, never harsh)
  invalid: () => {
    if (!playNativeSfx('invalid')) {
      tone(185, 0.11, 'triangle', 0.055, 0, 140);
      tone(155, 0.12, 'triangle', 0.045, 0.08, 125);
    }
    buzz('error', [22, 32, 22]);
  },
  // Shimmering ascending bell arpeggio, one note per Core square taken
  core: (squares: number) => {
    const notes = [784, 880, 988, 1175, 1319];
    const n = Math.min(squares, notes.length);
    if (!playNativeSfx('core', squares)) {
      for (let i = 0; i < n; i++) {
        tone(notes[i], 0.22, 'sine', 0.055, 0.1 + i * 0.065);
        tone(notes[i] * 2, 0.14, 'sine', 0.018, 0.1 + i * 0.065);
      }
    }
    const feels: Feel[] = ['light', 'medium', 'medium', 'heavy', 'heavy'];
    buzzSequence(
      feels.slice(0, n).map((f, i) => [f, i ? 60 : 120] as [Feel, number]),
      Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? 45 : 12))
    );
  },
  // Rich triumphant chord bloom when enclosing opponent pieces
  surround: (count = 1) => {
    if (!playNativeSfx('surround', count)) {
      const lift = Math.pow(1.122, Math.max(0, count - 1) * 2);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f * lift, 0.28, 'triangle', 0.065, i * 0.065));
      tone(130.81 * lift, 0.45, 'sine', 0.085);
      if (count > 1) [1318.5, 1568].forEach((f, i) => tone(f * lift, 0.32, 'sine', 0.05, 0.3 + i * 0.08));
    }
    buzzSequence(
      count > 1 ? [['heavy', 0], ['heavy', 110], ['success', 140]] : [['heavy', 0], ['success', 160]],
      count > 1 ? [30, 40, 30, 40, 60] : [25, 40, 40]
    );
  },
  skip: () => {
    if (!playNativeSfx('skip')) tone(330, 0.22, 'sine', 0.05, 0, 260);
    buzz('warning', 40);
  },
  // Warm victory fanfare or gentle descending cadence
  gameOver: (won: boolean) => {
    if (!playNativeSfx('gameOver', undefined, won)) {
      const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 329.63, 261.63];
      notes.forEach((f, i) => {
        tone(f, 0.42, 'triangle', 0.065, i * 0.11);
        if (won) tone(f * 1.5, 0.3, 'sine', 0.025, i * 0.11 + 0.02);
      });
    }
    buzzSequence([[won ? 'success' : 'error', 0]], won ? [40, 60, 80] : [80]);
  },
  // Celebratory rising harp glissando + sparkle chime when traveling up to a new level on the map
  levelUp: () => {
    if (!playNativeSfx('levelUp')) {
      const gliss = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
      gliss.forEach((f, i) => tone(f, 0.26, 'sine', 0.05, 0.32 + i * 0.085));
      // Arrival sparkle chord
      [783.99, 1046.5, 1567.98].forEach((f, i) => tone(f, 0.5, 'triangle', 0.055, 1.32 + i * 0.04));
    }
    buzzSequence([['light', 350], ['success', 970]], [0, 350, 20, 950, 50]);
  },
  unlock: (delaySec = 0.55) => {
    if (!playNativeSfx('unlock', delaySec)) {
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.32, 'sine', 0.06, delaySec + i * 0.09));
    }
    const delayMs = Math.max(0, Math.round(delaySec * 1000));
    buzzSequence([['success', delayMs]], delayMs > 0 ? [0, delayMs, 40] : 40);
  },
};
