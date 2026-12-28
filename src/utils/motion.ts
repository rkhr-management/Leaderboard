export const EA_EASE = [0.16, 1, 0.3, 1] as const;

export const EA_DURATION = {
  micro: 0.12,
  tab: 0.14,
  standard: 0.22,
  staggerStep: 0.03,
} as const;

export const EA_SPRING = {
  snap: { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 },
  reorder: { type: 'spring' as const, stiffness: 360, damping: 30 },
  pop: { type: 'spring' as const, stiffness: 500, damping: 28 },
  drawer: { type: 'spring' as const, stiffness: 300, damping: 32 },
  odometer: { type: 'spring' as const, mass: 0.8, stiffness: 120, damping: 18 },
} as const;

export const CONFETTI_COLORS = [
  '#0F2942',
  '#059669',
  '#D97706',
  '#C81E1E',
  '#163A5F',
  '#F59E0B',
] as const;

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vr: number;
  opacity: number;
  shape: 'rect' | 'dot';
}

const MAX_CONFETTI_DT_SEC = 0.05;
const CONFETTI_DRAG_PER_60HZ_FRAME = 0.985;
const CONFETTI_GRAVITY_PER_60HZ_FRAME = 0.16;
const CONFETTI_FADE_START = 0.62;
const CONFETTI_COUNT = 56;

export function createConfettiParticles(
  originX: number,
  originY: number,
  rng: () => number = Math.random
): ConfettiParticle[] {
  return Array.from({ length: CONFETTI_COUNT }, (_, i) => {
    const spread = (rng() - 0.5) * Math.PI * 1.15;
    const speed = 3.2 + rng() * 5.2;
    return {
      x: originX + (rng() - 0.5) * 40,
      y: originY + (rng() - 0.5) * 14,
      vx: Math.sin(spread) * speed * 1.25,
      vy: -Math.cos(spread) * speed * 0.85 - 1.2,
      size: 4 + rng() * 4.5,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotation: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 0.2,
      opacity: 1,
      shape: i % 3 === 0 ? 'dot' : 'rect',
    };
  });
}

/**
 * Pure delta-time step for confetti particles (normalized to 60Hz velocity units).
 * Trapezoidal position update keeps 30Hz, 60Hz, and 120Hz trajectories aligned.
 */
export function computeConfettiStep(
  particles: readonly ConfettiParticle[],
  dtSeconds: number,
  elapsedMs: number,
  durationMs: number
): ConfettiParticle[] {
  const clampedDt = Math.max(0, Math.min(MAX_CONFETTI_DT_SEC, dtSeconds));
  const frames = clampedDt * 60;
  const drag = Math.pow(CONFETTI_DRAG_PER_60HZ_FRAME, frames);
  const progress = durationMs > 0 ? Math.min(1, Math.max(0, elapsedMs / durationMs)) : 1;
  const opacity =
    progress > CONFETTI_FADE_START
      ? Math.max(0, 1 - (progress - CONFETTI_FADE_START) / (1 - CONFETTI_FADE_START))
      : 1;

  return particles.map((p) => {
    const nextVx = p.vx * drag;
    const nextVy = p.vy + CONFETTI_GRAVITY_PER_60HZ_FRAME * frames;
    return {
      x: p.x + (p.vx + nextVx) * 0.5 * frames,
      y: p.y + (p.vy + nextVy) * 0.5 * frames,
      vx: nextVx,
      vy: nextVy,
      size: p.size,
      color: p.color,
      rotation: p.rotation + p.vr * frames,
      vr: p.vr,
      opacity,
      shape: p.shape,
    };
  });
}
