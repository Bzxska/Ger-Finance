import { FormEvent, MouseEvent, memo, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Flame, Plus, Trash2 } from 'lucide-react';
import { LanguageCode } from '../../types/finance';
import { PlannerHabit, PlannerHabitInput } from '../../types/planner';
import { addDaysISO } from '../../utils/plannerHelpers';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface HabitTrackerTileProps {
  habits: PlannerHabit[];
  todayISO: string;
  language: LanguageCode;
  tileIndex: number;
  onSaveHabit: (input: PlannerHabitInput, existingId?: string) => Promise<string | null>;
  onToggleHabitDate: (habit: PlannerHabit, dateISO: string) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onMouseMove?: (e: MouseEvent<HTMLElement>) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const HABIT_COLORS = ['#D9385A', '#34D399', '#38BDF8', '#FBBF24', '#A78BFA', '#FB7185'];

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

function computeHabitStreak(completedDates: string[], todayISO: string): number {
  const set = new Set(completedDates);
  let cursor = set.has(todayISO) ? todayISO : addDaysISO(todayISO, -1);
  let streak = 0;
  while (set.has(cursor) && streak < 90) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export const HabitTrackerTile = memo(function HabitTrackerTile({
  habits,
  todayISO,
  language,
  tileIndex,
  onSaveHabit,
  onToggleHabitDate,
  onDeleteHabit,
  onMouseMove,
}: HabitTrackerTileProps) {
  const pt = getPlannerTranslations(language);
  const locale = language === 'mn' ? 'mn-MN' : 'en-US';
  const [newTitle, setNewTitle] = useState('');
  const [adding, setAdding] = useState(false);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived).slice(0, 8),
    [habits]
  );

  // Last 7 days ending today
  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const iso = addDaysISO(todayISO, idx - 6);
      const dt = new Date(`${iso}T00:00:00`);
      return {
        iso,
        shortLabel: dt.toLocaleDateString(locale, { weekday: 'narrow' }),
        dayNum: dt.getDate(),
        isToday: iso === todayISO,
      };
    });
  }, [todayISO, locale]);

  const completedTodayCount = useMemo(
    () => activeHabits.filter((h) => h.completedDates.includes(todayISO)).length,
    [activeHabits, todayISO]
  );

  const handleAddHabit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newTitle.trim();
    if (!cleaned || adding) return;
    setAdding(true);
    try {
      const color = HABIT_COLORS[activeHabits.length % HABIT_COLORS.length];
      setNewTitle('');
      await onSaveHabit({
        title: cleaned.slice(0, 80),
        color,
        targetDaysPerWeek: 7,
        completedDates: [],
        archived: false,
      });
    } finally {
      setAdding(false);
    }
  };

  return (
    <motion.section
      custom={tileIndex}
      initial="hidden"
      animate="visible"
      variants={TILE_VARIANTS}
      onMouseMove={onMouseMove}
      className="bento-tile md:col-span-6 xl:col-span-6 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Flame className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
            {pt.today.habitsTitle}
          </h2>
        </div>
        <span className="font-mono text-xs tabular-nums text-[var(--ger-muted)] shrink-0">
          {completedTodayCount}/{activeHabits.length}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        {activeHabits.length === 0 ? (
          <p className="py-5 text-center text-xs text-[var(--ger-muted)]">
            {pt.today.habitsEmpty}
          </p>
        ) : (
          <div className="space-y-2">
            {/* Day header row */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-1">
              <span className="text-[10px] font-medium text-[var(--ger-subtle)]">
                {language === 'mn' ? 'Сүүлийн 7 өдөр' : 'Last 7 days'}
              </span>
              <div className="grid grid-cols-7 gap-1.5 w-[168px] text-center">
                {last7Days.map((d) => (
                  <span
                    key={d.iso}
                    className={`text-[10px] font-mono tabular-nums ${
                      d.isToday
                        ? 'font-semibold text-[var(--ger-accent)]'
                        : 'text-[var(--ger-subtle)]'
                    }`}
                  >
                    {d.shortLabel}
                  </span>
                ))}
              </div>
            </div>

            {/* Habit rows */}
            <div className="divide-y divide-[var(--ger-border)]">
              {activeHabits.map((habit) => {
                const doneSet = new Set(habit.completedDates);
                const streak = computeHabitStreak(habit.completedDates, todayISO);
                return (
                  <div
                    key={habit.id}
                    className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: habit.color }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-medium text-[var(--ger-ink)] truncate">
                        {habit.title}
                      </span>
                      {streak > 0 ? (
                        <span className="font-mono text-[10px] font-semibold tabular-nums text-[var(--ger-accent)] shrink-0">
                          {streak}d
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void onDeleteHabit(habit.id)}
                        aria-label={`Delete ${habit.title}`}
                        className="opacity-0 group-hover:opacity-100 ml-auto p-1 text-[var(--ger-subtle)] hover:text-[var(--ger-negative)] transition-opacity cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5 w-[168px]">
                      {last7Days.map((d) => {
                        const checked = doneSet.has(d.iso);
                        return (
                          <motion.button
                            key={d.iso}
                            whileTap={{ scale: 0.85 }}
                            type="button"
                            onClick={() => void onToggleHabitDate(habit, d.iso)}
                            title={`${habit.title} · ${d.iso}`}
                            aria-label={`Toggle ${habit.title} on ${d.iso}`}
                            aria-pressed={checked}
                            style={
                              checked
                                ? { backgroundColor: habit.color, borderColor: habit.color }
                                : undefined
                            }
                            className={`h-5 w-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                              checked
                                ? 'text-white'
                                : d.isToday
                                  ? 'border-[var(--ger-border-strong)] bg-[var(--ger-recessed)] hover:border-[var(--ger-accent)]'
                                  : 'border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 hover:bg-[var(--ger-hover)]'
                            }`}
                          >
                            {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Quick-Add Habit */}
        <form onSubmit={handleAddHabit} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            maxLength={80}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={pt.today.addHabitPlaceholder}
            className="flex-1 min-w-0 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
          />
          <motion.button
            whileTap={{ scale: 0.92 }}
            type="submit"
            disabled={!newTitle.trim() || adding}
            aria-label="Add habit"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] disabled:opacity-35 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </motion.button>
        </form>
      </div>
    </motion.section>
  );
});
