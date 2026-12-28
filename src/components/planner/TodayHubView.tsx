import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Circle,
  FileText,
  Pin,
  Plus,
  Wallet,
} from 'lucide-react';
import {
  Account,
  CurrencyCode,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  Subscription,
  Transaction,
} from '../../types/finance';
import {
  CALENDAR_CATEGORY_MAP,
  PlannerEvent,
  PlannerEventInput,
  PlannerNote,
  PlannerNoteInput,
  PlannerTask,
  TaskStatus,
} from '../../types/planner';
import { generateSafeId } from '../../services/firestoreService';
import {
  buildAccountCurrencyMap,
  convertCurrency,
  formatCurrency,
  getCycleMonthKey,
  getNormalizedRecurringKind,
  getPeriodDateRange,
  getTodayISO,
  getTransactionCurrency,
  isCountedExpenseTransaction,
} from '../../utils/finance';
import { addDaysISO, buildOverlaysInRange, expandEventsInRange } from '../../utils/plannerHelpers';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface TodayHubViewProps {
  userDisplayName: string;
  events: PlannerEvent[];
  tasks: PlannerTask[];
  notes: PlannerNote[];
  accounts: Account[];
  transactions: Transaction[];
  subscriptions: Subscription[];
  goals: Goal[];
  loans: Loan[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  paydayDay: number;
  language: LanguageCode;
  onCreateEvent: (prefill?: Partial<PlannerEventInput>) => void;
  onEditEvent: (event: PlannerEvent) => void;
  onToggleEventCompleted: (eventId: string, completed: boolean) => void;
  onQuickAddTask: (title: string, dueDate?: string) => Promise<string | null>;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onScheduleTaskOnCalendar: (task: PlannerTask) => Promise<string | null>;
  onCreateNote: (partial?: Partial<PlannerNoteInput>, templateId?: string) => Promise<string | null>;
  onSaveNote: (noteId: string, input: PlannerNoteInput) => Promise<boolean>;
  onOpenNote: (noteId: string) => void;
  onOpenCalendar: () => void;
  onOpenTasks: () => void;
  onOpenFinance: () => void;
  onQuickAddTransaction: () => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
}

export function TodayHubView({
  userDisplayName,
  events,
  tasks,
  notes,
  accounts,
  transactions,
  subscriptions,
  goals,
  loans,
  currency,
  exchangeRates,
  paydayDay,
  language,
  onCreateEvent,
  onEditEvent,
  onToggleEventCompleted,
  onQuickAddTask,
  onUpdateTaskStatus,
  onScheduleTaskOnCalendar,
  onCreateNote,
  onSaveNote,
  onOpenNote,
  onOpenCalendar,
  onOpenTasks,
  onOpenFinance,
  onQuickAddTransaction,
  onRecordSubscriptionPayment,
}: TodayHubViewProps) {
  const pt = getPlannerTranslations(language);
  const todayISO = getTodayISO();
  const locale = language === 'mn' ? 'mn-MN' : 'en-US';

  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  // Greeting
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? pt.today.greetingMorning
      : hour < 18
        ? pt.today.greetingAfternoon
        : pt.today.greetingEvening;
  const firstName = (userDisplayName || '').trim().split(/\s+/)[0] || '';
  const formattedToday = new Date().toLocaleDateString(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  // Today's events (expanded for recurrence)
  const todayEvents = useMemo(
    () => expandEventsInRange(events, todayISO, todayISO),
    [events, todayISO]
  );

  // Upcoming 7-day finance overlays
  const next7Overlays = useMemo(
    () =>
      buildOverlaysInRange({
        startISO: todayISO,
        endISO: addDaysISO(todayISO, 7),
        subscriptions,
        loans,
        goals,
        tasks: [],
        showBills: true,
        showIncome: true,
        showLoans: true,
        showTasks: false,
      }),
    [todayISO, subscriptions, loans, goals]
  );

  // Prioritized open tasks
  const openTasks = useMemo(() => {
    const priorityRank = { urgent: 0, high: 1, medium: 2, low: 3 };
    return tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => {
        const aDue = a.dueDate || '9999-99-99';
        const bDue = b.dueDate || '9999-99-99';
        if (aDue !== bDue) return aDue.localeCompare(bDue);
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [tasks]);

  // Finance summary
  const netWorth = useMemo(
    () =>
      accounts
        .filter((a) => !a.archived)
        .reduce(
          (sum, acc) =>
            sum + convertCurrency(acc.balance, acc.currency ?? currency, currency, exchangeRates),
          0
        ),
    [accounts, currency, exchangeRates]
  );

  const monthSummary = useMemo(() => {
    const curCycle = getCycleMonthKey(new Date(), paydayDay);
    const range = getPeriodDateRange('monthly', curCycle, '', paydayDay);
    const accCurMap = buildAccountCurrencyMap(accounts, currency);
    let income = 0;
    let expenses = 0;
    for (const tx of transactions) {
      if (tx.date < range.startISO || tx.date > range.endISO) continue;
      const txCur = getTransactionCurrency(tx, accCurMap, currency);
      const val = convertCurrency(tx.amount, txCur, currency, exchangeRates);
      if (tx.type === 'income') {
        income += val;
      } else if (isCountedExpenseTransaction(tx)) {
        expenses += val;
      }
    }
    return { income, expenses };
  }, [transactions, currency, exchangeRates, accounts, paydayDay]);

  // Daily scratchpad synced with today's Journal note
  const dailyNote = useMemo(
    () => notes.find((n) => !n.archived && n.folder === 'journal' && n.linkedDate === todayISO) ?? null,
    [notes, todayISO]
  );
  const [scratchText, setScratchText] = useState('');
  const [scratchStatus, setScratchStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const scratchTimerRef = useRef<number | null>(null);
  const hydratedDailyIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (dailyNote && hydratedDailyIdRef.current !== dailyNote.id) {
      hydratedDailyIdRef.current = dailyNote.id;
      setScratchText(dailyNote.blocks.map((b) => b.content).join('\n'));
      setScratchStatus('saved');
    }
  }, [dailyNote]);

  useEffect(() => {
    return () => {
      if (scratchTimerRef.current) window.clearTimeout(scratchTimerRef.current);
    };
  }, []);

  const handleScratchChange = (val: string) => {
    setScratchText(val);
    setScratchStatus('saving');
    if (scratchTimerRef.current) window.clearTimeout(scratchTimerRef.current);
    scratchTimerRef.current = window.setTimeout(async () => {
      const lines = val.split('\n');
      const blocks = (lines.length ? lines : ['']).slice(0, 120).map((line, idx) => ({
        id: dailyNote?.blocks[idx]?.id || generateSafeId('blk'),
        type: dailyNote?.blocks[idx]?.type || ('paragraph' as const),
        content: line,
        checked: Boolean(dailyNote?.blocks[idx]?.checked),
      }));

      if (dailyNote) {
        await onSaveNote(dailyNote.id, {
          title: dailyNote.title,
          icon: dailyNote.icon,
          folder: dailyNote.folder,
          parentId: dailyNote.parentId,
          pinned: dailyNote.pinned,
          archived: false,
          tags: dailyNote.tags,
          linkedDate: dailyNote.linkedDate,
          blocks,
        });
      } else if (val.trim()) {
        const newId = await onCreateNote({
          title: `Daily Note — ${todayISO}`,
          icon: 'compass',
          folder: 'journal',
          linkedDate: todayISO,
          tags: ['daily'],
          blocks,
        });
        if (newId) hydratedDailyIdRef.current = newId;
      }
      setScratchStatus('saved');
    }, 1100);
  };

  const pinnedNotes = useMemo(
    () => notes.filter((n) => !n.archived && n.pinned).slice(0, 5),
    [notes]
  );

  const handleQuickTaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    const text = quickTaskTitle.trim();
    setQuickTaskTitle('');
    await onQuickAddTask(text, todayISO);
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-[var(--ger-muted)] mb-1">{formattedToday}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ger-ink)]">
            {greeting}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          <p className="text-sm text-[var(--ger-muted)] mt-0.5">{pt.today.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateEvent({ date: todayISO })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] whitespace-nowrap cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
            <span>{pt.today.addEvent}</span>
          </button>
          <button
            type="button"
            onClick={onQuickAddTransaction}
            style={{ boxShadow: 'var(--ger-btn-shadow)' }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{pt.today.logTransaction}</span>
          </button>
        </div>
      </div>

      {/* 4-Metric Unified KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={onOpenCalendar}
          className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--ger-muted)]">{pt.today.eventsToday}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ger-ink)]">
            {todayEvents.length}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenTasks}
          className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--ger-muted)]">{pt.today.tasksDue}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ger-ink)]">
            {openTasks.length}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenFinance}
          className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--ger-muted)]">{pt.today.netWorth}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ger-ink)] truncate">
            {formatCurrency(netWorth, currency)}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenCalendar}
          className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-[var(--ger-muted)]">{pt.today.upcomingBills}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[var(--ger-warning)]">
            {next7Overlays.length}
          </p>
        </button>
      </div>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-5 items-start">
        {/* Left: Schedule + Priority Tasks */}
        <div className="space-y-5">
          {/* Today's Schedule */}
          <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                {pt.today.scheduleTitle}
              </h2>
              <button
                type="button"
                onClick={onOpenCalendar}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <span>{pt.today.openCalendar}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {todayEvents.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm text-[var(--ger-muted)]">{pt.today.scheduleEmpty}</p>
                  <button
                    type="button"
                    onClick={() => onCreateEvent({ date: todayISO })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pt.today.addEvent}</span>
                  </button>
                </div>
              ) : (
                todayEvents.map((item) => {
                  const ev = item.event;
                  const meta = CALENDAR_CATEGORY_MAP[ev.calendar];
                  return (
                    <div
                      key={item.instanceKey}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 hover:border-[var(--ger-border-strong)] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => onToggleEventCompleted(ev.id, !ev.completed)}
                          className="shrink-0 cursor-pointer"
                          aria-label="Toggle event complete"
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
                          <p className="text-xs text-[var(--ger-muted)]">
                            <span className="font-mono tabular-nums">
                              {ev.allDay ? pt.today.allDay : `${ev.startTime}–${ev.endTime}`}
                            </span>
                            {' · '}
                            {pt.calendar.categories[ev.calendar]}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </p>
                        </button>
                      </div>

                      {ev.linkedNoteId ? (
                        <button
                          type="button"
                          onClick={() => onOpenNote(ev.linkedNoteId)}
                          className="shrink-0 rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                          aria-label="Open linked document"
                        >
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Priority Tasks */}
          <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                {pt.today.focusTasksTitle}
              </h2>
              <button
                type="button"
                onClick={onOpenTasks}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <span>{pt.today.openTasks}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <form onSubmit={handleQuickTaskSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={160}
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                  placeholder={pt.today.addTaskPlaceholder}
                  className="flex-1 min-w-0 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
                />
                <button
                  type="submit"
                  disabled={!quickTaskTitle.trim()}
                  className="rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-segment-active)] px-3 py-2 text-xs font-semibold text-[var(--ger-ink)] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              {openTasks.length === 0 ? (
                <p className="py-5 text-center text-sm text-[var(--ger-muted)]">
                  {pt.today.focusTasksEmpty}
                </p>
              ) : (
                <div className="divide-y divide-[var(--ger-border)]">
                  {openTasks.slice(0, 7).map((task) => {
                    const isOverdue = Boolean(task.dueDate && task.dueDate < todayISO);
                    return (
                      <div
                        key={task.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => onUpdateTaskStatus(task.id, 'done')}
                            aria-label="Complete task"
                            className="shrink-0 text-[var(--ger-muted)] hover:text-[var(--ger-positive)] cursor-pointer"
                          >
                            <Circle className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--ger-ink)] truncate">
                              {task.title}
                            </p>
                            <p className="text-xs text-[var(--ger-muted)]">
                              <span>{pt.tasks.priority[task.priority]}</span>
                              {task.project ? ` · ${task.project}` : ''}
                              {task.dueDate ? (
                                <span
                                  className={`font-mono tabular-nums ${
                                    isOverdue ? ' text-[var(--ger-negative)] font-medium' : ''
                                  }`}
                                >
                                  {' · '}
                                  {task.dueDate}
                                </span>
                              ) : null}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onScheduleTaskOnCalendar(task)}
                          title={pt.tasks.scheduleOnCalendar}
                          className="shrink-0 rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                        >
                          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Daily Scratchpad + Finance Pulse + Pinned Docs */}
        <div className="space-y-5">
          {/* Daily Scratchpad */}
          <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                  {pt.today.dailyNoteTitle}
                </h2>
                {scratchStatus !== 'idle' ? (
                  <span className="text-[11px] text-[var(--ger-subtle)]">
                    {scratchStatus === 'saving' ? pt.today.savingNote : pt.today.savedNote}
                  </span>
                ) : null}
              </div>

              {dailyNote ? (
                <button
                  type="button"
                  onClick={() => onOpenNote(dailyNote.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                >
                  <span>{pt.today.openFullNote}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="p-4">
              <textarea
                rows={5}
                value={scratchText}
                onChange={(e) => handleScratchChange(e.target.value)}
                placeholder={pt.today.dailyNotePlaceholder}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-3 text-sm leading-relaxed text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] resize-none focus:border-[var(--ger-border-strong)]"
              />
            </div>
          </section>

          {/* Finance Pulse */}
          <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-[var(--ger-muted)]" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                  {pt.today.financePulseTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenFinance}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <span>{pt.today.openFinance}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3">
                  <p className="text-[11px] text-[var(--ger-muted)]">{pt.today.monthlyInflow}</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ger-positive)]">
                    {formatCurrency(monthSummary.income, currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3">
                  <p className="text-[11px] text-[var(--ger-muted)]">{pt.today.monthlyOutflow}</p>
                  <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--ger-negative)]">
                    {formatCurrency(monthSummary.expenses, currency)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[var(--ger-muted)]">
                  {pt.today.billsDueSoon}
                </p>
                {next7Overlays.length === 0 ? (
                  <p className="text-xs text-[var(--ger-subtle)]">{pt.today.noBillsDue}</p>
                ) : (
                  <div className="divide-y divide-[var(--ger-border)]">
                    {next7Overlays.slice(0, 5).map((ov) => {
                      const srcCur = (ov.currency as CurrencyCode) || currency;
                      const amt =
                        typeof ov.amount === 'number'
                          ? formatCurrency(
                              convertCurrency(ov.amount, srcCur, currency, exchangeRates),
                              currency
                            )
                          : '';
                      const isIncome =
                        ov.subscription && getNormalizedRecurringKind(ov.subscription) === 'income';
                      return (
                        <div
                          key={ov.id}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--ger-ink)] truncate">{ov.title}</p>
                            <p className="font-mono tabular-nums text-[11px] text-[var(--ger-muted)]">
                              {ov.date}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono font-medium tabular-nums ${
                                isIncome
                                  ? 'text-[var(--ger-positive)]'
                                  : 'text-[var(--ger-ink-secondary)]'
                              }`}
                            >
                              {amt}
                            </span>
                            {ov.subscription ? (
                              <button
                                type="button"
                                onClick={() => onRecordSubscriptionPayment(ov.subscription!)}
                                className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2 py-1 text-[11px] font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                              >
                                {pt.today.recordNow}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Pinned Docs */}
          <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                {pt.today.pinnedDocsTitle}
              </h2>
              <button
                type="button"
                onClick={async () => {
                  const id = await onCreateNote();
                  if (id) onOpenNote(id);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.today.newDoc}</span>
              </button>
            </div>

            <div className="p-4">
              {pinnedNotes.length === 0 ? (
                <p className="text-xs text-[var(--ger-subtle)]">{pt.today.pinnedDocsEmpty}</p>
              ) : (
                <div className="space-y-1.5">
                  {pinnedNotes.map((note) => (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => onOpenNote(note.id)}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-left text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                        <span className="truncate">{note.title}</span>
                      </span>
                      <Pin className="h-3 w-3 shrink-0 text-[var(--ger-accent)]" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
