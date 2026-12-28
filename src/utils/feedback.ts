const SOUND_PREF_KEY = 'rkhr_sound_haptics_enabled_v1';

export type SoundCueKind =
  | 'tap'
  | 'step'
  | 'toggle'
  | 'deduction'
  | 'major'
  | 'rankUp'
  | 'crown';

const DEFAULT_CUE_COOLDOWN_MS: Record<SoundCueKind, number> = {
  tap: 65,
  step: 45,
  toggle: 70,
  deduction: 90,
  major: 260,
  rankUp: 320,
  crown: 360,
};

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterBus: AudioNode | null = null;
const lastCueTimestamp = new Map<SoundCueKind, number>();

export function loadSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

/**
 * Cooldown gate so rapid bulk edits never clip or stack audio cues.
 */
export function shouldPlayCue(
  kind: SoundCueKind,
  nowMs: number,
  minGapMs: number = DEFAULT_CUE_COOLDOWN_MS[kind]
): boolean {
  const prev = lastCueTimestamp.get(kind);
  if (prev !== undefined && nowMs >= prev && nowMs - prev < minGapMs) {
    return false;
  }
  lastCueTimestamp.set(kind, nowMs);
  return true;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
      sharedMasterBus = null;
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function getMasterBus(ctx: AudioContext): AudioNode {
  if (sharedMasterBus) return sharedMasterBus;
  try {
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1500, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.7, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.knee.setValueAtTime(12, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.12, ctx.currentTime);

    lowpass.connect(compressor);
    compressor.connect(ctx.destination);
    sharedMasterBus = lowpass;
    return lowpass;
  } catch {
    return ctx.destination;
  }
}

function playTone(
  ctx: AudioContext,
  bus: AudioNode,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  wave: 'sine' | 'triangle' = 'triangle',
  endFrequency?: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const startAt = ctx.currentTime + startOffsetSec;
  osc.type = wave;
  osc.frequency.setValueAtTime(frequency, startAt);
  if (endFrequency !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFrequency), startAt + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peakGain, startAt + Math.min(0.012, durationSec * 0.3));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSec);

  osc.connect(gain);
  gain.connect(bus);
  osc.start(startAt);
  osc.stop(startAt + durationSec + 0.02);
}

/**
 * Plays a crisp, restrained earcon and soft mobile vibration when enabled.
 * Strictly no-ops when muted (default) or inside cooldown window.
 */
export function playScoreFeedback(params: {
  enabled: boolean;
  kind: SoundCueKind;
}): void {
  if (!params.enabled) return;
  if (!shouldPlayCue(params.kind, Date.now())) return;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (params.kind === 'major' || params.kind === 'rankUp' || params.kind === 'crown') {
        navigator.vibrate([18, 40, 26]);
      } else if (params.kind === 'step') {
        navigator.vibrate(8);
      } else {
        navigator.vibrate(14);
      }
    }
  } catch {
    // Ignore vibration denial
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const bus = getMasterBus(ctx);
    switch (params.kind) {
      case 'step':
        playTone(ctx, bus, 320, 0, 0.036, 0.026, 'sine', 90);
        break;
      case 'toggle':
        playTone(ctx, bus, 587.33, 0, 0.075, 0.028, 'sine');
        break;
      case 'deduction':
        playTone(ctx, bus, 261.63, 0, 0.14, 0.03, 'sine', 220);
        break;
      case 'major':
        playTone(ctx, bus, 523.25, 0, 0.15, 0.034, 'triangle');
        playTone(ctx, bus, 659.25, 0.07, 0.17, 0.032, 'sine');
        playTone(ctx, bus, 783.99, 0.14, 0.24, 0.036, 'triangle');
        break;
      case 'rankUp':
        playTone(ctx, bus, 392.0, 0, 0.13, 0.03, 'sine');
        playTone(ctx, bus, 587.33, 0.065, 0.16, 0.034, 'triangle');
        playTone(ctx, bus, 783.99, 0.13, 0.22, 0.038, 'sine');
        break;
      case 'crown':
        playTone(ctx, bus, 587.33, 0, 0.16, 0.032, 'triangle');
        playTone(ctx, bus, 880.0, 0.075, 0.2, 0.036, 'sine');
        playTone(ctx, bus, 1174.66, 0.155, 0.3, 0.04, 'sine');
        break;
      case 'tap':
      default:
        playTone(ctx, bus, 659.25, 0, 0.085, 0.032, 'triangle');
        break;
    }
  } catch {
    // Ignore audio synthesis errors
  }
}
