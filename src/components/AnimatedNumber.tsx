import React, { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  durationMs?: number;
  className?: string;
  pulseOnChange?: boolean;
}

function defaultFormat(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toLocaleString() : rounded.toFixed(1);
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  formatter = defaultFormat,
  durationMs = 380,
  className,
  pulseOnChange = false,
}) => {
  const [display, setDisplay] = useState<number>(value);
  const [tickKey, setTickKey] = useState<number>(0);
  const currentRef = useRef<number>(value);
  const durationRef = useRef<number>(durationMs);
  const pulseRef = useRef<boolean>(pulseOnChange);
  const hasMountedRef = useRef<boolean>(false);

  durationRef.current = durationMs;
  pulseRef.current = pulseOnChange;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const from = currentRef.current;
    const to = value;
    const changed = Math.abs(to - from) >= 0.01;

    if (hasMountedRef.current && changed && pulseRef.current && !prefersReduced) {
      setTickKey((k) => k + 1);
    }
    hasMountedRef.current = true;

    if (prefersReduced || !changed) {
      currentRef.current = to;
      setDisplay(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const activeDuration = Math.max(1, durationRef.current);
    const roundIntermediate = Number.isInteger(to);

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / activeDuration);
      // Ease-out cubic for snappy settling
      const eased = 1 - Math.pow(1 - t, 3);
      const rawNext = from + (to - from) * eased;
      const next = roundIntermediate ? Math.round(rawNext) : rawNext;
      currentRef.current = next;
      setDisplay(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = to;
        setDisplay(to);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value]);

  if (!pulseOnChange) {
    return <span className={className}>{formatter(display)}</span>;
  }

  return (
    <span className={className}>
      <span
        key={tickKey}
        className={tickKey > 0 ? 'inline-block rk-number-tick' : 'inline-block'}
      >
        {formatter(display)}
      </span>
    </span>
  );
};
