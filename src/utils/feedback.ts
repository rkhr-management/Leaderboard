const SOUND_PREF_KEY = 'rkhr_sound_haptics_enabled_v1';

let sharedAudioCtx: AudioContext | null = null;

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

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency, ctx.currentTime + startOffsetSec);

  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffsetSec);
  gain.gain.exponentialRampToValueAtTime(
    peakGain,
    ctx.currentTime + startOffsetSec + 0.015
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startOffsetSec + durationSec
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffsetSec);
  osc.stop(ctx.currentTime + startOffsetSec + durationSec + 0.02);
}

/**
 * Plays a crisp, restrained chime and soft mobile vibration when enabled.
 * Strictly no-ops when muted (default).
 */
export function playScoreFeedback(params: {
  enabled: boolean;
  kind: 'tap' | 'major' | 'toggle';
}): void {
  if (!params.enabled) return;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      if (params.kind === 'major') {
        navigator.vibrate([18, 40, 26]);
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
    if (params.kind === 'major') {
      // Warm ascending major-third/fifth chime (C5 -> E5 -> G5)
      playTone(ctx, 523.25, 0, 0.16, 0.08);
      playTone(ctx, 659.25, 0.075, 0.18, 0.07);
      playTone(ctx, 783.99, 0.15, 0.28, 0.075);
    } else if (params.kind === 'toggle') {
      playTone(ctx, 587.33, 0, 0.09, 0.045);
    } else {
      // Soft single confirmation tap chime (G5)
      playTone(ctx, 783.99, 0, 0.11, 0.055);
    }
  } catch {
    // Ignore audio synthesis errors
  }
}
