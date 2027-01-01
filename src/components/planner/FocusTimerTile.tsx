import { MouseEvent, memo, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface FocusTimerTileProps {
  pct: number;
  done: number;
  total: number;
  tileIndex: number;
  onMouseMove?: (e: MouseEvent<HTMLElement>) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const FOCUS_DEFAULT_SEC = 25 * 60;
const RING_RADIUS = 30;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const TILE_VARIANTS = {
  hidden: { opacity: 0, y: 16, scale: 0.985 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: Math.min(i * 0.04, 0.42),
      duration: 0.48,
      ease: EASE_OUT,
    },
  }),
};

export const FocusTimerTile = memo(function FocusTimerTile({
  pct,
  done,
  total,
  tileIndex,
  onMouseMove,
}: FocusTimerTileProps) {
  const [focusSec, setFocusSec] = useState(FOCUS_DEFAULT_SEC);
  const [focusRunning, setFocusRunning] = useState(false);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setFocusSec((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          return FOCUS_DEFAULT_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning]);

  const focusMinStr = String(Math.floor(focusSec / 60)).padStart(2, '0');
  const focusSecStr = String(focusSec % 60).padStart(2, '0');
  const ringDashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);

  return (
    <motion.section
      custom={tileIndex}
      initial="hidden"
      animate="visible"
      variants={TILE_VARIANTS}
      onMouseMove={onMouseMove}
      className="bento-tile md:col-span-2 xl:col-span-2 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 flex flex-col items-center justify-between gap-3"
    >
      <div className="relative flex items-center justify-center">
        <svg width="78" height="78" viewBox="0 0 78 78" className="-rotate-90" aria-hidden="true">
          <circle
            cx="39"
            cy="39"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--ger-track)"
            strokeWidth="6"
          />
          <motion.circle
            cx="39"
            cy="39"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--ger-accent)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            initial={{ strokeDashoffset: RING_CIRCUMFERENCE }}
            animate={{ strokeDashoffset: ringDashOffset }}
            transition={{ duration: 0.9, ease: EASE_OUT }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-sm font-bold tabular-nums text-[var(--ger-ink)]">
            {pct}%
          </span>
          <span className="text-[10px] text-[var(--ger-muted)] tabular-nums">
            {done}/{total}
          </span>
        </div>
      </div>

      <div className="w-full border-t border-[var(--ger-border)] pt-2.5 text-center space-y-1.5">
        <p className="font-mono text-base font-semibold tabular-nums text-[var(--ger-ink)]">
          {focusMinStr}:{focusSecStr}
        </p>
        <div className="flex items-center justify-center gap-1.5">
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => setFocusRunning((r) => !r)}
            aria-label={focusRunning ? 'Pause timer' : 'Start focus timer'}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ger-accent-soft)] text-[var(--ger-accent)] hover:bg-[var(--ger-btn-bg)] hover:text-[var(--ger-btn-text)] transition-colors cursor-pointer"
          >
            {focusRunning ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => {
              setFocusRunning(false);
              setFocusSec(FOCUS_DEFAULT_SEC);
            }}
            aria-label="Reset focus timer"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </motion.button>
        </div>
      </div>
    </motion.section>
  );
});
