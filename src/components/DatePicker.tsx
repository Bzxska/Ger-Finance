import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { LanguageCode } from '../types/finance';

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (isoDate: string) => void;
  language: LanguageCode;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md';
  surface?: 'recessed' | 'surface';
  className?: string;
  ariaLabel?: string;
}

const WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const WEEKDAYS_MN = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTHS_SHORT_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const MONTHS_MN = [
  '1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар',
  '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toISODate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseISODate(value: string): { year: number; month: number; day: number } | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const maxDay = new Date(y, m, 0).getDate();
  return { year: y, month: m - 1, day: Math.min(d, maxDay) };
}

function getTodayISO(): string {
  const now = new Date();
  return toISODate(now.getFullYear(), now.getMonth(), now.getDate());
}

function getYesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toISODate(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatTriggerDate(value: string, language: LanguageCode): string {
  const parsed = parseISODate(value);
  if (!parsed) return '';
  if (language === 'mn') {
    return `${parsed.year}.${pad2(parsed.month + 1)}.${pad2(parsed.day)}`;
  }
  return `${MONTHS_SHORT_EN[parsed.month]} ${parsed.day}, ${parsed.year}`;
}

interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  // Monday-first grid: JS getDay() returns 0=Sun..6=Sat => shift to 0=Mon..6=Sun
  const firstDayOfWeek = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const prevYear = monthIndex === 0 ? year - 1 : year;
  const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;
  const nextYear = monthIndex === 11 ? year + 1 : year;
  const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;

  const cells: CalendarCell[] = [];

  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    cells.push({
      iso: toISODate(prevYear, prevMonth, d),
      day: d,
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      iso: toISODate(year, monthIndex, d),
      day: d,
      inCurrentMonth: true,
    });
  }

  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({
      iso: toISODate(nextYear, nextMonth, nextDay),
      day: nextDay,
      inCurrentMonth: false,
    });
    nextDay++;
  }

  return cells;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  language,
  placeholder,
  clearable = false,
  disabled = false,
  size = 'md',
  surface = 'recessed',
  className = '',
  ariaLabel,
}) => {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const todayISO = getTodayISO();
  const parsedValue = useMemo(() => parseISODate(value), [value]);

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'days' | 'months'>('days');
  const [viewYear, setViewYear] = useState<number>(() => {
    if (parsedValue) return parsedValue.year;
    return new Date().getFullYear();
  });
  const [viewMonth, setViewMonth] = useState<number>(() => {
    if (parsedValue) return parsedValue.month;
    return new Date().getMonth();
  });
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'bottom' | 'top' }>({
    top: 0,
    left: 0,
    placement: 'bottom',
  });

  // Keep calendar view synced when opening
  const openPopover = () => {
    if (disabled) return;
    const base = parsedValue ?? parseISODate(todayISO)!;
    setViewYear(base.year);
    setViewMonth(base.month);
    setViewMode('days');
    setIsOpen(true);
  };

  const togglePopover = () => {
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
    } else {
      openPopover();
    }
  };

  // Compute portal popover position with smart top/bottom flip and viewport clamping
  useEffect(() => {
    if (!isOpen) return;

    const POPOVER_WIDTH = 296;
    const POPOVER_ESTIMATED_HEIGHT = 342;
    const MARGIN = 10;

    const updatePosition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const spaceBelow = vh - rect.bottom;
      const spaceAbove = rect.top;
      const placement: 'bottom' | 'top' =
        spaceBelow < POPOVER_ESTIMATED_HEIGHT && spaceAbove > spaceBelow ? 'top' : 'bottom';

      const actualHeight = popoverRef.current?.offsetHeight || POPOVER_ESTIMATED_HEIGHT;
      let top = placement === 'bottom' ? rect.bottom + 6 : rect.top - actualHeight - 6;
      top = Math.max(MARGIN, Math.min(top, vh - actualHeight - MARGIN));

      let left = rect.left;
      if (left + POPOVER_WIDTH > vw - MARGIN) {
        left = Math.max(MARGIN, rect.right - POPOVER_WIDTH);
      }
      if (left + POPOVER_WIDTH > vw - MARGIN) {
        left = Math.max(MARGIN, vw - POPOVER_WIDTH - MARGIN);
      }

      setCoords({ top, left, placement });
    };

    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, viewMode]);

  // Outside click + Escape dismissal
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDate = (iso: string) => {
    onChange(iso);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(false);
  };

  const formattedDisplay = formatTriggerDate(value, language);
  const resolvedPlaceholder =
    placeholder || (language === 'mn' ? 'Огноо сонгох' : 'Select date');

  const weekdays = language === 'mn' ? WEEKDAYS_MN : WEEKDAYS_EN;
  const monthHeading =
    language === 'mn'
      ? `${viewYear} оны ${MONTHS_MN[viewMonth]}`
      : `${MONTHS_EN[viewMonth]} ${viewYear}`;

  const todayLabel = language === 'mn' ? 'Өнөөдөр' : 'Today';
  const yesterdayLabel = language === 'mn' ? 'Өчигдөр' : 'Yesterday';
  const clearLabel = language === 'mn' ? 'Арилгах' : 'Clear';

  const triggerPadding =
    size === 'sm' ? 'px-3 h-9 text-xs rounded-xl' : 'px-3.5 py-2.5 text-sm rounded-xl';
  const surfaceBg =
    surface === 'surface' ? 'bg-[var(--ger-surface)]' : 'bg-[var(--ger-recessed)]';

  const popoverNode = isOpen
    ? createPortal(
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="false"
          aria-label={ariaLabel || resolvedPlaceholder}
          style={{ top: coords.top, left: coords.left, width: 296 }}
          className="fixed z-[100] bg-[var(--ger-surface)] border border-[var(--ger-border-strong)] rounded-2xl shadow-2xl p-3.5 select-none text-[var(--ger-ink)]"
        >
          {/* Calendar Header */}
          <div className="flex items-center justify-between gap-1 mb-3">
            {viewMode === 'days' ? (
              <>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label={language === 'mn' ? 'Өмнөх сар' : 'Previous month'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('months')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <span>{monthHeading}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--ger-muted)]" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label={language === 'mn' ? 'Дараах сар' : 'Next month'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y - 1)}
                  aria-label={language === 'mn' ? 'Өмнөх жил' : 'Previous year'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('days')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold font-num tabular-nums text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <span>{viewYear}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--ger-muted)] rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y + 1)}
                  aria-label={language === 'mn' ? 'Дараах жил' : 'Next year'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
          </div>

          {/* Body: Days Matrix or Month Picker */}
          {viewMode === 'days' ? (
            <>
              <div className="grid grid-cols-7 gap-0.5 mb-1.5">
                {weekdays.map((wd) => (
                  <div
                    key={wd}
                    className="h-7 flex items-center justify-center text-[11px] font-medium text-[var(--ger-muted)]"
                  >
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {cells.map((cell) => {
                  const isSelected = value === cell.iso;
                  const isToday = todayISO === cell.iso;

                  let cellClasses =
                    'h-9 w-full rounded-lg text-xs font-num tabular-nums flex items-center justify-center transition-colors relative ';
                  if (isSelected) {
                    cellClasses +=
                      'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] font-semibold shadow-sm';
                  } else if (isToday) {
                    cellClasses +=
                      'ring-1 ring-[var(--ger-accent)]/70 text-[var(--ger-accent)] font-semibold hover:bg-[var(--ger-hover)]';
                  } else if (cell.inCurrentMonth) {
                    cellClasses +=
                      'text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] font-medium';
                  } else {
                    cellClasses +=
                      'text-[var(--ger-subtle)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-muted)]';
                  }

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handleSelectDate(cell.iso)}
                      className={cellClasses}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 py-2">
              {(language === 'mn' ? MONTHS_MN : MONTHS_SHORT_EN).map((label, idx) => {
                const isCurrentMonth = idx === viewMonth;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setViewMonth(idx);
                      setViewMode('days');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-medium transition-colors ${
                      isCurrentMonth
                        ? 'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] font-semibold'
                        : 'text-[var(--ger-ink)] hover:bg-[var(--ger-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Footer Quick Actions */}
          <div className="mt-3 pt-2.5 border-t border-[var(--ger-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectDate(todayISO)}
                className="px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--ger-accent)] hover:bg-[var(--ger-hover)] transition-colors"
              >
                {todayLabel}
              </button>
              {!clearable && (
                <button
                  type="button"
                  onClick={() => handleSelectDate(getYesterdayISO())}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors"
                >
                  {yesterdayLabel}
                </button>
              )}
            </div>
            {clearable && value && (
              <button
                type="button"
                onClick={handleClear}
                className="px-2.5 py-1 rounded-lg text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-negative)] hover:bg-[var(--ger-hover)] transition-colors"
              >
                {clearLabel}
              </button>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={togglePopover}
        className={`w-full flex items-center justify-between gap-2 border transition-colors text-left ${surfaceBg} ${triggerPadding} ${
          isOpen
            ? 'border-[var(--ger-accent)] ring-1 ring-[var(--ger-accent)]/30'
            : 'border-[var(--ger-border)] hover:border-[var(--ger-border-strong)]'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          <Calendar
            className={`shrink-0 transition-colors ${size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
              isOpen ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
            }`}
          />
          <span
            className={`truncate font-num tabular-nums ${
              formattedDisplay
                ? 'text-[var(--ger-ink)] font-medium'
                : 'text-[var(--ger-muted)] font-normal'
            }`}
          >
            {formattedDisplay || resolvedPlaceholder}
          </span>
        </span>
        {clearable && value && !disabled ? (
          <span
            role="button"
            tabIndex={0}
            aria-label={clearLabel}
            onClick={handleClear}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleClear(e as unknown as React.MouseEvent);
              }
            }}
            className="p-0.5 rounded text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        ) : (
          <ChevronDown
            className={`shrink-0 text-[var(--ger-muted)] transition-transform duration-150 ${
              size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
            } ${isOpen ? 'rotate-180 text-[var(--ger-accent)]' : ''}`}
          />
        )}
      </button>
      {popoverNode}
    </div>
  );
};
