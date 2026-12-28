import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EA_DURATION,
  EA_EASE,
  EA_SPRING,
  computeConfettiStep,
  createConfettiParticles,
  type ConfettiParticle,
} from '../src/utils/motion';
import {
  playScoreFeedback,
  shouldPlayCue,
  type SoundCueKind,
} from '../src/utils/feedback';

const ALL_CUE_KINDS: SoundCueKind[] = [
  'tap',
  'step',
  'toggle',
  'deduction',
  'major',
  'rankUp',
  'crown',
];

function makeParticle(overrides: Partial<ConfettiParticle> = {}): ConfettiParticle {
  return {
    x: 400,
    y: 200,
    vx: 3.5,
    vy: -4.2,
    size: 6,
    color: '#0F2942',
    rotation: 0.4,
    vr: 0.12,
    opacity: 1,
    shape: 'rect',
    ...overrides,
  };
}

function advance(
  initial: ConfettiParticle[],
  fps: number,
  totalSeconds: number,
  durationMs = 1750
): ConfettiParticle[] {
  const steps = Math.round(fps * totalSeconds);
  const dt = 1 / fps;
  let current = initial;
  for (let i = 1; i <= steps; i++) {
    current = computeConfettiStep(current, dt, i * dt * 1000, durationMs);
  }
  return current;
}

test('EA_SPRING tokens have sane positive stiffness and damping >= 18 (no jelly bounce)', () => {
  const keys: Array<keyof typeof EA_SPRING> = [
    'snap',
    'reorder',
    'pop',
    'drawer',
    'odometer',
  ];
  for (const key of keys) {
    const spring = EA_SPRING[key];
    assert.ok(spring, `Missing spring token: ${key}`);
    assert.equal(spring.type, 'spring');
    assert.ok(spring.stiffness > 0, `${key}.stiffness must be positive`);
    assert.ok(spring.damping >= 18, `${key}.damping must be >= 18, got ${spring.damping}`);
    if ('mass' in spring && spring.mass !== undefined) {
      assert.ok(spring.mass > 0, `${key}.mass must be positive`);
    }
  }
});

test('EA_DURATION and EA_EASE uphold restrained corporate timing invariants', () => {
  assert.equal(EA_EASE.length, 4);
  const [x1, y1, x2, y2] = EA_EASE;
  assert.ok(x1 >= 0 && x1 <= 1);
  assert.ok(x2 >= 0 && x2 <= 1);
  assert.ok(x1 < x2, 'Ease curve x control points must advance');
  assert.ok(y1 > x1 && y2 === 1, 'Ease curve should settle sharply without overshoot');

  assert.ok(EA_DURATION.micro > 0);
  assert.ok(EA_DURATION.micro <= EA_DURATION.tab);
  assert.ok(EA_DURATION.tab <= EA_DURATION.standard);
  assert.ok(EA_DURATION.standard <= 0.5);
  assert.ok(EA_DURATION.staggerStep > 0 && EA_DURATION.staggerStep <= 0.05);
});

test('computeConfettiStep stays consistent across 30Hz, 60Hz, and 120Hz', () => {
  const initial = [makeParticle(), makeParticle({ vx: -2.8, vy: -3.1, shape: 'dot' })];
  const at30 = advance(initial, 30, 0.8);
  const at60 = advance(initial, 60, 0.8);
  const at120 = advance(initial, 120, 0.8);

  for (let i = 0; i < initial.length; i++) {
    assert.ok(Math.abs(at30[i].x - at60[i].x) < 0.25, `x drift 30 vs 60 too high`);
    assert.ok(Math.abs(at120[i].x - at60[i].x) < 0.25, `x drift 120 vs 60 too high`);
    assert.ok(Math.abs(at30[i].y - at60[i].y) < 0.25, `y drift 30 vs 60 too high`);
    assert.ok(Math.abs(at120[i].y - at60[i].y) < 0.25, `y drift 120 vs 60 too high`);
    assert.ok(Math.abs(at30[i].vx - at60[i].vx) < 0.01, `vx drift 30 vs 60 too high`);
    assert.ok(Math.abs(at120[i].vy - at60[i].vy) < 0.01, `vy drift 120 vs 60 too high`);
    assert.ok(Math.abs(at30[i].rotation - at120[i].rotation) < 0.001, `rotation drift too high`);
  }
});

test('computeConfettiStep clamps dt at 0.05s, fades opacity to 0, and stays immutable', () => {
  const frozen = Object.freeze([Object.freeze(makeParticle())]) as unknown as ConfettiParticle[];
  const snapshot = { ...frozen[0] };

  const clampedHigh = computeConfettiStep(frozen, 2.5, 500, 1750);
  const exactClamp = computeConfettiStep(frozen, 0.05, 500, 1750);
  assert.deepEqual(clampedHigh, exactClamp);

  const clampedNeg = computeConfettiStep(frozen, -0.5, 500, 1750);
  const zeroStep = computeConfettiStep(frozen, 0, 500, 1750);
  assert.deepEqual(clampedNeg, zeroStep);

  assert.notEqual(clampedHigh, frozen);
  assert.notEqual(clampedHigh[0], frozen[0]);
  assert.deepEqual(frozen[0], snapshot);

  const early = computeConfettiStep(frozen, 1 / 60, 500, 1750);
  const midFade = computeConfettiStep(frozen, 1 / 60, 1400, 1750);
  const done = computeConfettiStep(frozen, 1 / 60, 1750, 1750);
  const pastEnd = computeConfettiStep(frozen, 1 / 60, 2400, 1750);
  assert.equal(early[0].opacity, 1);
  assert.ok(midFade[0].opacity > 0 && midFade[0].opacity < 1);
  assert.equal(done[0].opacity, 0);
  assert.equal(pastEnd[0].opacity, 0);
});

test('createConfettiParticles builds 56 restrained RK-palette particles deterministically', () => {
  let seed = 0.25;
  const rng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const particles = createConfettiParticles(640, 200, rng);
  assert.equal(particles.length, 56);
  for (const p of particles) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(Number.isFinite(p.vx) && Number.isFinite(p.vy));
    assert.equal(p.opacity, 1);
    assert.ok(p.shape === 'rect' || p.shape === 'dot');
    assert.match(p.color, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('playScoreFeedback safely no-ops when muted or AudioContext is absent for all cue kinds', () => {
  for (const kind of ALL_CUE_KINDS) {
    assert.doesNotThrow(() => playScoreFeedback({ enabled: false, kind }));
    assert.doesNotThrow(() => playScoreFeedback({ enabled: true, kind }));
  }
});

test('shouldPlayCue enforces per-kind cooldown gaps cleanly', () => {
  assert.equal(shouldPlayCue('tap', 1000, 80), true);
  assert.equal(shouldPlayCue('tap', 1040, 80), false);
  assert.equal(shouldPlayCue('tap', 1080, 80), true);
  // Independent cue kind is not blocked by tap
  assert.equal(shouldPlayCue('step', 1085, 50), true);
  assert.equal(shouldPlayCue('step', 1100, 50), false);
  assert.equal(shouldPlayCue('step', 1140, 50), true);
});
