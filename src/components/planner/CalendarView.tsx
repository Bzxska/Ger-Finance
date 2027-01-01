import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  GripVertical,
  MapPin,
  Plus,
  Repeat,
} from 'lucide-react';
import {
  CurrencyCode,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  Subscription,
} from '../../types/finance';
import {
  CALENDAR_CATEGORIES,
  CALENDAR_CATEGORY_MAP,
  CalendarCategory,
  CalendarDisplayMode,
  PlannerEvent,
  PlannerEventInput,
  PlannerNote,
  PlannerTask,
} from '../../types/planner';
import { convertCurrency, formatCurrency, getTodayISO, parseISODateLocal } from '../../utils/finance';
import {
  addDaysISO,
  buildOverlaysInRange,
  expandEventsInRange,
  FinanceOverlayItem,
  formatISODate,
  getMonthGridDates,
  getWeekDatesFromISO,
  minutesToTime,
  timeToMinutes,
} from '../../utils/plannerHelpers';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface CalendarViewProps {
  events: PlannerEvent[];
  tasks: PlannerTask[];
  notes: PlannerNote[];
  subscriptions: Subscription[];
  loans: Loan[];
  goals: Goal[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  language: LanguageCode;
  initialDateISO?: string;
  onCreateEvent: (prefill?: Partial<PlannerEventInput>) => void;
  onEditEvent: (event: PlannerEvent) => void;
  onSaveEvent?: (input: PlannerEventInput, existingId?: string) => Promise<string | null>;
  onToggleEventCompleted: (eventId: string, completed: boolean) => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
  onOpenNote: (noteId: string) => void;
  onOpenTask?: (taskId: string) => void;
  onOpenTasks: () => void;
  onExportICS: () => void;
}

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 56; // px per hour
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_MN = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

export function CalendarView({
  events,
  tasks,
  notes,
  subscriptions,
  loans,
  goals,
  currency,
  exchangeRates,
  language,
  initialDateISO,
  onCreateEvent,
  onEditEvent,
  onSaveEvent,
  onToggleEventCompleted,
  onRecordSubscriptionPayment,
  onOpenNote,
  onOpenTask,
  onOpenTasks,
  onExportICS,
}: CalendarViewProps) {
  const pt = getPlannerTranslations(language);
  const todayISO = getTodayISO();
  const [viewMode, setViewMode] = useState<CalendarDisplayMode>('week');
  const [anchorDateISO, setAnchorDateISO] = useState<string>(initialDateISO || todayISO);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [resizePreview, setResizePreview] = useState<{ eventId: string; endMin: number } | null>(null);
  const justResizedRef = useRef(false);

  const [enabledCalendars, setEnabledCalendars] = useState<Record<CalendarCategory, boolean>>({
    personal: true,
    work: true,
    focus: true,
    health: true,
    finance: true,
    social: true,
  });

  const [showBills, setShowBills] = useState(true);
  const [showIncome, setShowIncome] = useState(true);
  const [showLoans, setShowLoans] = useState(true);
  const [showTasks, setShowTasks] = useState(true);

  const toEventInput = (
    ev: PlannerEvent,
    overrides: Partial<PlannerEventInput>
  ): PlannerEventInput => ({
    title: ev.title,
    date: ev.date,
    endDate: ev.endDate,
    startTime: ev.startTime,
    endTime: ev.endTime,
    allDay: ev.allDay,
    calendar: ev.calendar,
    repeat: ev.repeat,
    location: ev.location,
    notes: ev.notes,
    linkedNoteId: ev.linkedNoteId,
    linkedTaskId: ev.linkedTaskId,
    completed: ev.completed,
    ...overrides,
  });

  const unscheduledTasks = useMemo(() => {
    const scheduledTaskIds = new Set(events.map((e) => e.linkedTaskId).filter(Boolean));
    return tasks
      .filter((tk) => tk.status !== 'done' && !scheduledTaskIds.has(tk.id))
      .slice(0, 6);
  }, [tasks, events]);

  const handleDropOnDate = (e: React.DragEvent, iso: string, forceAllDay = false) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetKey(null);
    if (!onSaveEvent) return;

    const eventId = e.dataTransfer.getData('application/x-ger-event');
    if (eventId) {
      const ev = events.find((item) => item.id === eventId);
      if (!ev) return;
      if (ev.date === iso && (!forceAllDay || ev.allDay)) return;
      void onSaveEvent(
        toEventInput(ev, forceAllDay ? { date: iso, allDay: true } : { date: iso }),
        ev.id
      );
      return;
    }

    const taskId = e.dataTransfer.getData('application/x-ger-task');
    if (taskId) {
      const tk = tasks.find((item) => item.id === taskId);
      if (!tk) return;
      const start = tk.dueTime || '10:00';
      const end = minutesToTime(Math.min(23 * 60 + 45, timeToMinutes(start) + 60));
      void onSaveEvent({
        title: tk.title,
        date: iso,
        endDate: '',
        startTime: start,
        endTime: end,
        allDay: forceAllDay,
        calendar: 'focus',
        repeat: 'none',
        location: '',
        notes: tk.description,
        linkedNoteId: tk.linkedNoteId,
        linkedTaskId: tk.id,
        completed: false,
      });
    }
  };

  const handleDropOnTimeSlot = (e: React.DragEvent, iso: string, hour: number) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetKey(null);
    if (!onSaveEvent) return;

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const halfOffset = e.clientY - rect.top >= HOUR_HEIGHT / 2 ? 30 : 0;
    const newStartMin = Math.min(23 * 60, Math.max(START_HOUR * 60, hour * 60 + halfOffset));

    const eventId = e.dataTransfer.getData('application/x-ger-event');
    if (eventId) {
      const ev = events.find((item) => item.id === eventId);
      if (!ev) return;
      const origStart = ev.startTime ? timeToMinutes(ev.startTime) : 9 * 60;
      const origEnd = ev.endTime ? timeToMinutes(ev.endTime) : origStart + 60;
      const duration = Math.max(30, origEnd - origStart);
      const newEndMin = Math.min(23 * 60 + 55, newStartMin + duration);
      void onSaveEvent(
        toEventInput(ev, {
          date: iso,
          allDay: false,
          startTime: minutesToTime(newStartMin),
          endTime: minutesToTime(newEndMin),
        }),
        ev.id
      );
      return;
    }

    const taskId = e.dataTransfer.getData('application/x-ger-task');
    if (taskId) {
      const tk = tasks.find((item) => item.id === taskId);
      if (!tk) return;
      const newEndMin = Math.min(23 * 60 + 55, newStartMin + 60);
      void onSaveEvent({
        title: tk.title,
        date: iso,
        endDate: '',
        startTime: minutesToTime(newStartMin),
        endTime: minutesToTime(newEndMin),
        allDay: false,
        calendar: 'focus',
        repeat: 'none',
        location: '',
        notes: tk.description,
        linkedNoteId: tk.linkedNoteId,
        linkedTaskId: tk.id,
        completed: false,
      });
    }
  };

  const handleStartResize = (
    e: React.PointerEvent,
    ev: PlannerEvent,
    startMin: number,
    origEndMin: number
  ) => {
    if (!onSaveEvent) return;
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    let latestEndMin = origEndMin;

    const onMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const deltaMins = Math.round(((deltaY / HOUR_HEIGHT) * 60) / 15) * 15;
      latestEndMin = Math.min((END_HOUR + 1) * 60, Math.max(startMin + 30, origEndMin + deltaMins));
      setResizePreview({ eventId: ev.id, endMin: latestEndMin });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setResizePreview(null);
      justResizedRef.current = true;
      window.setTimeout(() => {
        justResizedRef.current = false;
      }, 150);
      if (latestEndMin !== origEndMin) {
        void onSaveEvent(
          toEventInput(ev, { endTime: minutesToTime(Math.min(23 * 60 + 55, latestEndMin)) }),
          ev.id
        );
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const anchorDate = useMemo(() => parseISODateLocal(anchorDateISO), [anchorDateISO]);
  const weekdays = language === 'mn' ? WEEKDAYS_MN : WEEKDAYS_EN;
  const locale = language === 'mn' ? 'mn-MN' : 'en-US';

  const miniMonthDates = useMemo(
    () => getMonthGridDates(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate]
  );

  const rangeBounds = useMemo(() => {
    if (viewMode === 'month') {
      return {
        startISO: miniMonthDates[0],
        endISO: miniMonthDates[miniMonthDates.length - 1],
      };
    }
    if (viewMode === 'week') {
      const wk = getWeekDatesFromISO(anchorDateISO);
      return { startISO: wk[0], endISO: wk[6] };
    }
    if (viewMode === 'day') {
      return { startISO: anchorDateISO, endISO: anchorDateISO };
    }
    // agenda: 30 days from anchor
    return { startISO: anchorDateISO, endISO: addDaysISO(anchorDateISO, 30) };
  }, [viewMode, miniMonthDates, anchorDateISO]);

  // Also expand events for mini-calendar indicators across visible month
  const visibleEvents = useMemo(() => {
    const filtered = events.filter((e) => enabledCalendars[e.calendar]);
    const minStart = rangeBounds.startISO < miniMonthDates[0] ? rangeBounds.startISO : miniMonthDates[0];
    const maxEnd =
      rangeBounds.endISO > miniMonthDates[miniMonthDates.length - 1]
        ? rangeBounds.endISO
        : miniMonthDates[miniMonthDates.length - 1];
    return expandEventsInRange(filtered, minStart, maxEnd);
  }, [events, enabledCalendars, rangeBounds, miniMonthDates]);

  const overlays = useMemo(
    () =>
      buildOverlaysInRange({
        startISO: rangeBounds.startISO,
        endISO: rangeBounds.endISO,
        subscriptions,
        loans,
        goals,
        tasks,
        showBills,
        showIncome,
        showLoans,
        showTasks,
      }),
    [rangeBounds, subscriptions, loans, goals, tasks, showBills, showIncome, showLoans, showTasks]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof visibleEvents>();
    for (const item of visibleEvents) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [visibleEvents]);

  const overlaysByDate = useMemo(() => {
    const map = new Map<string, FinanceOverlayItem[]>();
    for (const ov of overlays) {
      const list = map.get(ov.date) ?? [];
      list.push(ov);
      map.set(ov.date, list);
    }
    return map;
  }, [overlays]);

  const navigateStep = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + direction, 1);
      setAnchorDateISO(formatISODate(d));
    } else if (viewMode === 'week') {
      setAnchorDateISO(addDaysISO(anchorDateISO, direction * 7));
    } else if (viewMode === 'day') {
      setAnchorDateISO(addDaysISO(anchorDateISO, direction));
    } else {
      setAnchorDateISO(addDaysISO(anchorDateISO, direction * 14));
    }
  };

  const periodHeading = useMemo(() => {
    if (viewMode === 'month') {
      return anchorDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const wk = getWeekDatesFromISO(anchorDateISO);
      const s = parseISODateLocal(wk[0]);
      const e = parseISODateLocal(wk[6]);
      const sameMonth = s.getMonth() === e.getMonth();
      return sameMonth
        ? `${s.toLocaleDateString(locale, { month: 'long' })} ${s.getDate()}–${e.getDate()}, ${e.getFullYear()}`
        : `${s.toLocaleDateString(locale, { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    if (viewMode === 'day') {
      return anchorDate.toLocaleDateString(locale, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return `${anchorDate.toLocaleDateString(locale, { month: 'short', day: 'numeric' })} – ${parseISODateLocal(addDaysISO(anchorDateISO, 30)).toLocaleDateString(locale, { month: 'short', day: 'numeric' })}`;
  }, [viewMode, anchorDate, anchorDateISO, locale]);

  const formatOverlayAmount = (ov: FinanceOverlayItem) => {
    if (typeof ov.amount !== 'number') return '';
    const srcCur = (ov.currency as CurrencyCode) || currency;
    const converted = convertCurrency(ov.amount, srcCur, currency, exchangeRates);
    return formatCurrency(converted, currency);
  };

  const nowDate = new Date();
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes();
  const nowLineTop =
    nowMinutes >= START_HOUR * 60 && nowMinutes <= (END_HOUR + 1) * 60
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : null;

  const weekDates = useMemo(() => getWeekDatesFromISO(anchorDateISO), [anchorDateISO]);

  const renderOverlayChip = (ov: FinanceOverlayItem, compact = false) => {
    const labelPrefix =
      ov.kind === 'bill'
        ? pt.calendar.billTag
        : ov.kind === 'income'
          ? pt.calendar.incomeTag
          : ov.kind === 'loan'
            ? pt.calendar.loanTag
            : ov.kind === 'task'
              ? pt.calendar.taskTag
              : 'Goal';

    return (
      <button
        key={ov.id}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (ov.subscription) {
            onRecordSubscriptionPayment(ov.subscription);
          } else if (ov.task) {
            if (onOpenTask) onOpenTask(ov.task.id);
            else onOpenTasks();
          }
        }}
        style={{
          borderColor: `${ov.color}55`,
          backgroundColor: `${ov.color}18`,
        }}
        className={`w-full flex items-center justify-between gap-1.5 rounded-md border px-1.5 ${
          compact ? 'py-0.5 text-[11px]' : 'py-1 text-xs'
        } text-left text-[var(--ger-ink)] hover:brightness-110 transition-all cursor-pointer truncate`}
      >
        <span className="truncate font-medium">
          <span style={{ color: ov.color }} className="mr-1 font-semibold">
            {labelPrefix}
          </span>
          {ov.title}
        </span>
        {typeof ov.amount === 'number' ? (
          <span className="shrink-0 font-mono tabular-nums text-[10px] text-[var(--ger-muted)]">
            {formatOverlayAmount(ov)}
          </span>
        ) : null}
      </button>
    );
  };

  const renderTimeGrid = (dates: string[]) => {
    return (
      <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
        {/* Sticky Day Header + All-day strip */}
        <div
          className="grid border-b border-[var(--ger-border)] bg-[var(--ger-recessed)]"
          style={{ gridTemplateColumns: `56px repeat(${dates.length}, minmax(0, 1fr))` }}
        >
          <div className="border-r border-[var(--ger-border)] p-2 flex items-end justify-end">
            <span className="text-[10px] font-mono text-[var(--ger-subtle)]">
              {pt.calendar.allDay}
            </span>
          </div>
          {dates.map((iso) => {
            const d = parseISODateLocal(iso);
            const isToday = iso === todayISO;
            const dow = weekdays[(d.getDay() + 6) % 7];
            const dayEvs = (eventsByDate.get(iso) ?? []).filter((x) => x.event.allDay || !x.event.startTime);
            const dayOvs = overlaysByDate.get(iso) ?? [];

            const allDayKey = `allday:${iso}`;
            return (
              <div
                key={iso}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetKey(allDayKey);
                }}
                onDragLeave={() => {
                  if (dropTargetKey === allDayKey) setDropTargetKey(null);
                }}
                onDrop={(e) => handleDropOnDate(e, iso, true)}
                className={`border-r last:border-r-0 border-[var(--ger-border)] p-2 min-w-0 space-y-1.5 transition-colors ${
                  dropTargetKey === allDayKey ? 'bg-[var(--ger-accent-soft)]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAnchorDateISO(iso);
                    if (dates.length > 1) setViewMode('day');
                  }}
                  className="flex items-center gap-2 text-left cursor-pointer group"
                >
                  <span className="text-[11px] font-medium text-[var(--ger-muted)]">{dow}</span>
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums transition-colors ${
                      isToday
                        ? 'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)]'
                        : 'text-[var(--ger-ink)] group-hover:bg-[var(--ger-hover)]'
                    }`}
                  >
                    {d.getDate()}
                  </span>
                </button>

                {(dayEvs.length > 0 || dayOvs.length > 0) && (
                  <div className="space-y-1 max-h-24 overflow-y-auto pr-0.5">
                    {dayEvs.map((item) => {
                      const meta = CALENDAR_CATEGORY_MAP[item.event.calendar];
                      return (
                        <button
                          key={item.instanceKey}
                          type="button"
                          draggable={Boolean(onSaveEvent)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/x-ger-event', item.event.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onClick={() => onEditEvent(item.event)}
                          style={{
                            backgroundColor: meta.softBg,
                            borderColor: meta.border,
                          }}
                          className="w-full rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium text-[var(--ger-ink)] truncate cursor-grab active:cursor-grabbing hover:brightness-110"
                        >
                          {item.event.title}
                        </button>
                      );
                    })}
                    {dayOvs.slice(0, 3).map((ov) => renderOverlayChip(ov, true))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Scrollable Hourly Grid */}
        <div className="max-h-[640px] overflow-y-auto relative">
          <div
            className="grid relative"
            style={{
              gridTemplateColumns: `56px repeat(${dates.length}, minmax(0, 1fr))`,
              height: `${HOURS.length * HOUR_HEIGHT}px`,
            }}
          >
            {/* Hour labels column */}
            <div className="border-r border-[var(--ger-border)] relative select-none">
              {HOURS.map((h, idx) => (
                <div
                  key={h}
                  style={{ height: `${HOUR_HEIGHT}px` }}
                  className="pr-2 pt-0.5 text-right text-[11px] font-mono tabular-nums text-[var(--ger-subtle)]"
                >
                  {idx > 0 ? `${String(h).padStart(2, '0')}:00` : ''}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {dates.map((iso) => {
              const isToday = iso === todayISO;
              const timedEvents = (eventsByDate.get(iso) ?? []).filter(
                (x) => !x.event.allDay && Boolean(x.event.startTime)
              );

              return (
                <div
                  key={iso}
                  className="relative border-r last:border-r-0 border-[var(--ger-border)]"
                >
                  {/* Interactive hour slots (click to create or drop event/task) */}
                  {HOURS.map((h) => {
                    const slotKey = `slot:${iso}:${h}`;
                    const isOver = dropTargetKey === slotKey;
                    return (
                      <button
                        key={h}
                        type="button"
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropTargetKey !== slotKey) setDropTargetKey(slotKey);
                        }}
                        onDragLeave={() => {
                          if (dropTargetKey === slotKey) setDropTargetKey(null);
                        }}
                        onDrop={(e) => handleDropOnTimeSlot(e, iso, h)}
                        onClick={() =>
                          onCreateEvent({
                            date: iso,
                            allDay: false,
                            startTime: `${String(h).padStart(2, '0')}:00`,
                            endTime: `${String(Math.min(23, h + 1)).padStart(2, '0')}:00`,
                          })
                        }
                        aria-label={`Schedule on ${iso} at ${String(h).padStart(2, '0')}:00`}
                        style={{ height: `${HOUR_HEIGHT}px` }}
                        className={`block w-full border-b border-[var(--ger-border)]/60 transition-colors cursor-pointer ${
                          isOver
                            ? 'bg-[var(--ger-accent-soft)] ring-1 ring-inset ring-[var(--ger-accent)]'
                            : 'hover:bg-[var(--ger-hover)]/60'
                        }`}
                      />
                    );
                  })}

                  {/* Current time hairline */}
                  {isToday && nowLineTop !== null ? (
                    <div
                      style={{ top: `${nowLineTop}px` }}
                      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    >
                      <span className="h-2 w-2 -ml-1 rounded-full bg-[var(--ger-negative)]" />
                      <div className="h-[1.5px] flex-1 bg-[var(--ger-negative)]" />
                    </div>
                  ) : null}

                  {/* Positioned timed events (draggable + bottom-edge resizable) */}
                  {timedEvents.map((item) => {
                    const ev = item.event;
                    const meta = CALENDAR_CATEGORY_MAP[ev.calendar];
                    const startMin = Math.max(START_HOUR * 60, timeToMinutes(ev.startTime));
                    const rawEndMin = ev.endTime ? timeToMinutes(ev.endTime) : startMin + 60;
                    const isResizing = resizePreview?.eventId === ev.id;
                    const effectiveEndMin = isResizing ? resizePreview.endMin : rawEndMin;
                    const endMin = Math.min((END_HOUR + 1) * 60, Math.max(startMin + 30, effectiveEndMin));
                    const topPx = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                    const heightPx = Math.max(28, ((endMin - startMin) / 60) * HOUR_HEIGHT - 3);
                    const displayEnd = isResizing
                      ? minutesToTime(Math.min(23 * 60 + 55, endMin))
                      : ev.endTime || minutesToTime(startMin + 60);

                    return (
                      <div
                        key={item.instanceKey}
                        role="button"
                        tabIndex={0}
                        draggable={Boolean(onSaveEvent) && !isResizing}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-ger-event', ev.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (justResizedRef.current) return;
                          onEditEvent(ev);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onEditEvent(ev);
                          }
                        }}
                        style={{
                          top: `${topPx + 1}px`,
                          height: `${heightPx}px`,
                          backgroundColor: meta.softBg,
                          borderColor: isResizing ? 'var(--ger-accent)' : meta.border,
                        }}
                        className={`group absolute inset-x-1 z-10 rounded-lg border px-2 py-1 text-left overflow-hidden hover:brightness-110 transition-colors cursor-grab active:cursor-grabbing select-none ${
                          ev.completed ? 'opacity-60' : ''
                        } ${isResizing ? 'ring-1 ring-[var(--ger-accent)] z-30' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-xs font-semibold text-[var(--ger-ink)] truncate ${
                              ev.completed ? 'line-through' : ''
                            }`}
                          >
                            {ev.title}
                          </span>
                          {ev.repeat !== 'none' ? (
                            <Repeat className="h-3 w-3 shrink-0 text-[var(--ger-muted)]" aria-hidden="true" />
                          ) : null}
                        </div>
                        {heightPx >= 40 ? (
                          <div className="text-[10px] font-mono tabular-nums text-[var(--ger-muted)] truncate">
                            {ev.startTime}–{displayEnd}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </div>
                        ) : null}

                        {/* 15-minute bottom-edge resize handle */}
                        {onSaveEvent ? (
                          <div
                            onPointerDown={(e) => handleStartResize(e, ev, startMin, endMin)}
                            title={language === 'mn' ? 'Хугацаа сунгах' : 'Drag to resize duration'}
                            className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <span className="h-0.5 w-6 rounded-full bg-[var(--ger-ink)]/40" />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  // Linked notes for Day view sidebar
  const dayLinkedNotes = useMemo(
    () => notes.filter((n) => !n.archived && n.linkedDate === anchorDateISO),
    [notes, anchorDateISO]
  );

  // Agenda grouped dates
  const agendaDates = useMemo(() => {
    const set = new Set<string>();
    for (const ev of visibleEvents) {
      if (ev.date >= rangeBounds.startISO && ev.date <= rangeBounds.endISO) set.add(ev.date);
    }
    for (const ov of overlays) {
      set.add(ov.date);
    }
    return Array.from(set).sort();
  }, [visibleEvents, overlays, rangeBounds]);

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ger-ink)]">
            {pt.calendar.title}
          </h1>
          <p className="text-sm text-[var(--ger-muted)]">{pt.calendar.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportICS}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-2 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pt.calendar.exportIcs}</span>
          </button>

          <button
            type="button"
            onClick={() => onCreateEvent({ date: anchorDateISO })}
            style={{ boxShadow: 'var(--ger-btn-shadow)' }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{pt.calendar.newEventBtn}</span>
          </button>
        </div>
      </div>

      {/* Navigation & View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnchorDateISO(todayISO)}
            className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] whitespace-nowrap cursor-pointer"
          >
            {pt.calendar.todayBtn}
          </button>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => navigateStep(-1)}
              aria-label="Previous"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigateStep(1)}
              aria-label="Next"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] pl-1">
            {periodHeading}
          </h2>
        </div>

        <div
          role="group"
          aria-label="Calendar view mode"
          className="flex items-center gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
        >
          {(
            [
              { id: 'month', label: pt.calendar.viewMonth },
              { id: 'week', label: pt.calendar.viewWeek },
              { id: 'day', label: pt.calendar.viewDay },
              { id: 'agenda', label: pt.calendar.viewAgenda },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              aria-pressed={viewMode === tab.id}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === tab.id
                  ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                  : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Mini Calendar Rail + Active Calendar Canvas */}
      <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
        {/* Left Mini-Calendar & Filters */}
        <aside className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 space-y-5">
          {/* Mini Month Grid */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ger-ink)]">
                {anchorDate.toLocaleDateString(locale, { month: 'short', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setAnchorDateISO(
                      formatISODate(new Date(anchorDate.getFullYear(), anchorDate.getMonth() - 1, 1))
                    )
                  }
                  aria-label="Previous month"
                  className="p-1 rounded-md text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAnchorDateISO(
                      formatISODate(new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 1))
                    )
                  }
                  aria-label="Next month"
                  className="p-1 rounded-md text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {weekdays.map((w) => (
                <span key={w} className="text-[10px] font-medium text-[var(--ger-subtle)] py-1">
                  {w.slice(0, 2)}
                </span>
              ))}
              {miniMonthDates.map((iso) => {
                const d = parseISODateLocal(iso);
                const inMonth = d.getMonth() === anchorDate.getMonth();
                const isToday = iso === todayISO;
                const isSelected = iso === anchorDateISO;
                const hasItems = (eventsByDate.get(iso)?.length ?? 0) > 0;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setAnchorDateISO(iso)}
                    className={`relative flex h-7 w-7 mx-auto items-center justify-center rounded-full font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                      isToday
                        ? 'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] font-semibold'
                        : isSelected
                          ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] font-semibold'
                          : inMonth
                            ? 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]'
                            : 'text-[var(--ger-subtle)]/50 hover:bg-[var(--ger-hover)]'
                    }`}
                  >
                    {d.getDate()}
                    {hasItems && !isToday ? (
                      <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-[var(--ger-accent)]" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Lanes */}
          <div className="space-y-2 border-t border-[var(--ger-border)] pt-4">
            <p className="text-xs font-semibold text-[var(--ger-ink)]">{pt.calendar.myCalendars}</p>
            <div className="space-y-1.5">
              {CALENDAR_CATEGORIES.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-2.5 text-xs text-[var(--ger-ink-secondary)] cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={enabledCalendars[cat.id]}
                    onChange={(e) =>
                      setEnabledCalendars((prev) => ({ ...prev, [cat.id]: e.target.checked }))
                    }
                    style={{ accentColor: cat.color }}
                    className="h-3.5 w-3.5 rounded"
                  />
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{pt.calendar.categories[cat.id]}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Finance & Task Overlays */}
          <div className="space-y-2 border-t border-[var(--ger-border)] pt-4">
            <p className="text-xs font-semibold text-[var(--ger-ink)]">
              {pt.calendar.financeOverlays}
            </p>
            <div className="space-y-1.5">
              {[
                { label: pt.calendar.overlayBills, checked: showBills, set: setShowBills, color: '#FBBF24' },
                { label: pt.calendar.overlayIncome, checked: showIncome, set: setShowIncome, color: '#34D399' },
                { label: pt.calendar.overlayLoans, checked: showLoans, set: setShowLoans, color: '#FB7185' },
                { label: pt.calendar.overlayTasks, checked: showTasks, set: setShowTasks, color: '#A78BFA' },
              ].map((row) => (
                <label
                  key={row.label}
                  className="flex items-center gap-2.5 text-xs text-[var(--ger-ink-secondary)] cursor-pointer py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={row.checked}
                    onChange={(e) => row.set(e.target.checked)}
                    style={{ accentColor: row.color }}
                    className="h-3.5 w-3.5 rounded"
                  />
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: row.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{row.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Draggable Unscheduled Tasks Rail */}
          {onSaveEvent && unscheduledTasks.length > 0 ? (
            <div className="space-y-2 border-t border-[var(--ger-border)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[var(--ger-ink)]">
                  {language === 'mn' ? 'Цаг төлөвлөх ажлууд' : 'Time-Block Tasks'}
                </p>
                <span className="text-[10px] text-[var(--ger-subtle)]">
                  {language === 'mn' ? 'Чирж тавих' : 'Drag to slot'}
                </span>
              </div>
              <div className="space-y-1.5">
                {unscheduledTasks.map((tk) => (
                  <div
                    key={tk.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-ger-task', tk.id);
                      e.dataTransfer.effectAllowed = 'copyMove';
                    }}
                    onClick={() => (onOpenTask ? onOpenTask(tk.id) : onOpenTasks())}
                    className="flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2 py-1.5 text-xs text-[var(--ger-ink-secondary)] hover:border-[var(--ger-accent)]/50 hover:text-[var(--ger-ink)] cursor-grab active:cursor-grabbing transition-colors"
                  >
                    <GripVertical className="h-3 w-3 shrink-0 text-[var(--ger-subtle)]" aria-hidden="true" />
                    <span className="truncate font-medium flex-1">{tk.title}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </aside>

        {/* Active View Surface */}
        <div className="min-w-0 space-y-3">
          {viewMode === 'month' ? (
            <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
              <div className="grid grid-cols-7 border-b border-[var(--ger-border)] bg-[var(--ger-recessed)]">
                {weekdays.map((w) => (
                  <div
                    key={w}
                    className="px-3 py-2.5 text-xs font-medium text-[var(--ger-muted)] border-r last:border-r-0 border-[var(--ger-border)]"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {miniMonthDates.map((iso) => {
                  const d = parseISODateLocal(iso);
                  const inMonth = d.getMonth() === anchorDate.getMonth();
                  const isToday = iso === todayISO;
                  const dayEvs = eventsByDate.get(iso) ?? [];
                  const dayOvs = overlaysByDate.get(iso) ?? [];

                  const monthCellKey = `month:${iso}`;
                  const isCellDrop = dropTargetKey === monthCellKey;

                  return (
                    <div
                      key={iso}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetKey !== monthCellKey) setDropTargetKey(monthCellKey);
                      }}
                      onDragLeave={() => {
                        if (dropTargetKey === monthCellKey) setDropTargetKey(null);
                      }}
                      onDrop={(e) => handleDropOnDate(e, iso, false)}
                      onClick={() => onCreateEvent({ date: iso })}
                      className={`min-h-[112px] border-r border-b border-[var(--ger-border)] p-2 transition-colors cursor-pointer ${
                        isCellDrop
                          ? 'bg-[var(--ger-accent-soft)] ring-1 ring-inset ring-[var(--ger-accent)]'
                          : 'hover:bg-[var(--ger-hover)]/45'
                      } ${!inMonth ? 'opacity-45 bg-[var(--ger-recessed)]/40' : ''}`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs tabular-nums ${
                            isToday
                              ? 'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] font-semibold'
                              : 'text-[var(--ger-ink-secondary)] font-medium'
                          }`}
                        >
                          {d.getDate()}
                        </span>
                      </div>

                      <div className="space-y-1">
                        {dayEvs.slice(0, 3).map((item) => {
                          const meta = CALENDAR_CATEGORY_MAP[item.event.calendar];
                          return (
                            <button
                              key={item.instanceKey}
                              type="button"
                              draggable={Boolean(onSaveEvent)}
                              onDragStart={(e) => {
                                e.dataTransfer.setData('application/x-ger-event', item.event.id);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditEvent(item.event);
                              }}
                              style={{
                                backgroundColor: meta.softBg,
                                borderColor: meta.border,
                              }}
                              className={`w-full flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium text-[var(--ger-ink)] truncate hover:brightness-110 cursor-grab active:cursor-grabbing ${
                                item.event.completed ? 'line-through opacity-60' : ''
                              }`}
                            >
                              {!item.event.allDay && item.event.startTime ? (
                                <span className="font-mono text-[10px] text-[var(--ger-muted)] shrink-0">
                                  {item.event.startTime}
                                </span>
                              ) : null}
                              <span className="truncate">{item.event.title}</span>
                            </button>
                          );
                        })}
                        {dayOvs.slice(0, Math.max(0, 3 - dayEvs.length)).map((ov) => renderOverlayChip(ov, true))}
                        {dayEvs.length + dayOvs.length > 3 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAnchorDateISO(iso);
                              setViewMode('day');
                            }}
                            className="text-[11px] font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] px-1 cursor-pointer"
                          >
                            +{dayEvs.length + dayOvs.length - 3} more
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : viewMode === 'week' ? (
            <>
              {renderTimeGrid(weekDates)}
              <p className="text-xs text-[var(--ger-muted)] px-1">{pt.calendar.clickSlotHint}</p>
            </>
          ) : viewMode === 'day' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-4 items-start">
              <div>{renderTimeGrid([anchorDateISO])}</div>

              <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--ger-ink)]">
                    {anchorDate.toLocaleDateString(locale, { month: 'short', day: 'numeric' })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => onCreateEvent({ date: anchorDateISO })}
                    className="text-xs font-medium text-[var(--ger-accent)] hover:underline cursor-pointer"
                  >
                    + {pt.calendar.newEventBtn}
                  </button>
                </div>

                {/* Day Finance & Task Overlays */}
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[var(--ger-muted)]">
                    {pt.calendar.financeOverlays}
                  </p>
                  {(overlaysByDate.get(anchorDateISO) ?? []).length === 0 ? (
                    <p className="text-xs text-[var(--ger-subtle)]">{pt.calendar.noEventsDay}</p>
                  ) : (
                    (overlaysByDate.get(anchorDateISO) ?? []).map((ov) => renderOverlayChip(ov))
                  )}
                </div>

                {/* Linked Notion Pages for this date */}
                {dayLinkedNotes.length > 0 ? (
                  <div className="space-y-1.5 border-t border-[var(--ger-border)] pt-3">
                    <p className="text-xs font-medium text-[var(--ger-muted)]">
                      {pt.notes.title}
                    </p>
                    {dayLinkedNotes.map((note) => (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => onOpenNote(note.id)}
                        className="w-full flex items-center gap-2 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-left text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                        <span className="truncate">{note.title}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            /* Agenda List View */
            <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] divide-y divide-[var(--ger-border)]">
              {agendaDates.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-[var(--ger-muted)]">{pt.calendar.noUpcomingAgenda}</p>
                  <button
                    type="button"
                    onClick={() => onCreateEvent({ date: anchorDateISO })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{pt.calendar.newEventBtn}</span>
                  </button>
                </div>
              ) : (
                agendaDates.map((iso) => {
                  const d = parseISODateLocal(iso);
                  const isToday = iso === todayISO;
                  const dayEvs = eventsByDate.get(iso) ?? [];
                  const dayOvs = overlaysByDate.get(iso) ?? [];

                  return (
                    <div key={iso} className="p-4 flex flex-col sm:flex-row gap-4">
                      <div className="sm:w-36 shrink-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isToday ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-ink)]'
                            }`}
                          >
                            {d.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                        {isToday ? (
                          <span className="text-[11px] text-[var(--ger-accent)]">
                            {pt.calendar.todayBtn}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex-1 min-w-0 space-y-2">
                        {dayEvs.map((item) => {
                          const ev = item.event;
                          const meta = CALENDAR_CATEGORY_MAP[ev.calendar];
                          return (
                            <div
                              key={item.instanceKey}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 hover:bg-[var(--ger-hover)] transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleEventCompleted(ev.id, !ev.completed)}
                                  aria-label={pt.calendar.markDone}
                                  className="shrink-0 cursor-pointer"
                                >
                                  <CheckCircle2
                                    className="h-4 w-4"
                                    style={{ color: ev.completed ? 'var(--ger-positive)' : meta.color }}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onEditEvent(ev)}
                                  className="min-w-0 text-left cursor-pointer"
                                >
                                  <p
                                    className={`text-sm font-medium text-[var(--ger-ink)] truncate ${
                                      ev.completed ? 'line-through opacity-60' : ''
                                    }`}
                                  >
                                    {ev.title}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ger-muted)]">
                                    <span className="font-mono tabular-nums">
                                      {ev.allDay ? pt.calendar.allDay : `${ev.startTime}–${ev.endTime}`}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>{pt.calendar.categories[ev.calendar]}</span>
                                    {ev.location ? (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="inline-flex items-center gap-1 truncate">
                                          <MapPin className="h-3 w-3" aria-hidden="true" />
                                          {ev.location}
                                        </span>
                                      </>
                                    ) : null}
                                  </div>
                                </button>
                              </div>

                              {ev.linkedNoteId ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenNote(ev.linkedNoteId)}
                                  className="shrink-0 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span className="hidden sm:inline">{pt.calendar.openLinkedNote}</span>
                                </button>
                              ) : null}
                            </div>
                          );
                        })}

                        {dayOvs.map((ov) => renderOverlayChip(ov))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
