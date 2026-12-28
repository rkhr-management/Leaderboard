import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Sparkles, TrendingUp } from 'lucide-react';
import { CelebrationEvent } from '../utils/engagement';
import {
  EA_SPRING,
  computeConfettiStep,
  createConfettiParticles,
} from '../utils/motion';

interface CelebrationOverlayProps {
  event: CelebrationEvent | null;
  onComplete: (id: string) => void;
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readPrefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.(REDUCED_MOTION_QUERY).matches)
  );
}

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  event,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(readPrefersReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mql.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener?.(onChange);
    return () => mql.removeListener?.(onChange);
  }, []);

  const shouldRenderCanvas = Boolean(event?.confetti && !reducedMotion);

  useEffect(() => {
    if (!event) return;

    const timeoutMs = event.confetti ? 2300 : 1550;
    const clearTimer = window.setTimeout(() => {
      onComplete(event.id);
    }, timeoutMs);

    if (!shouldRenderCanvas) {
      return () => window.clearTimeout(clearTimer);
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return () => window.clearTimeout(clearTimer);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return () => window.clearTimeout(clearTimer);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Subtle, restrained burst from upper-center so office dashboards feel clean
    const originX = width * 0.5;
    const originY = Math.min(height * 0.28, 220);
    let particles = createConfettiParticles(originX, originY);

    let rafId = 0;
    const startTime = performance.now();
    let lastTime = startTime;
    const duration = 1750;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const dtSeconds = (now - lastTime) / 1000;
      lastTime = now;
      particles = computeConfettiStep(particles, dtSeconds, elapsed, duration);

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
        }
        ctx.restore();
      }

      if (elapsed < duration) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.clearTimeout(clearTimer);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [event, onComplete, shouldRenderCanvas]);

  const isMajor = event?.kind === 'major';
  const Icon = event && isMajor
    ? event.sublabel.toLowerCase().includes('rank up')
      ? TrendingUp
      : event.sublabel.toLowerCase().includes('milestone')
        ? Award
        : Sparkles
    : Sparkles;

  return (
    <div
      aria-live="polite"
      className="fixed inset-0 z-[70] pointer-events-none flex items-start justify-center pt-20 sm:pt-24 px-4"
    >
      {shouldRenderCanvas && (
        <canvas
          ref={canvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none"
        />
      )}

      <AnimatePresence>
        {event && !event.confettiOnly && (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 14, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            transition={EA_SPRING.snap}
            className={`relative overflow-hidden pointer-events-none flex items-center gap-3 rounded-2xl border px-4 py-2.5 ${
              isMajor
                ? 'bg-[var(--color-ea-navy)] border-amber-400/40 text-white ea-shadow-podium-gold'
                : 'bg-white border-emerald-200 text-slate-900 ea-shadow-float'
            }`}
          >
            {isMajor && (
              <div aria-hidden="true" className="rk-sheen-overlay">
                <div className="rk-sheen-beam" />
              </div>
            )}
            <span
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                isMajor
                  ? 'bg-amber-400/15 border border-amber-400/30 text-amber-300'
                  : 'bg-[var(--color-ea-emerald-soft)] border border-emerald-200 text-[var(--color-ea-emerald)]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </span>
            <span
              className={`relative text-base font-bold font-mono tabular-nums ${
                isMajor ? 'text-emerald-300' : 'text-[var(--color-ea-emerald)]'
              }`}
            >
              {event.headline}
            </span>
            {event.sublabel && (
              <span
                className={`relative text-xs font-medium ${
                  isMajor ? 'text-slate-200' : 'text-slate-600'
                }`}
              >
                {event.sublabel}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
