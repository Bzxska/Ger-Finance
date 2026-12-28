import { FormEvent, MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  CreditCard,
  FileText,
  Landmark,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Target,
  Wallet,
} from 'lucide-react';
import {
  Account,
  Budget,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  Subscription,
  Transaction,
  ViewTab,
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
import {
  addDaysISO,
  buildOverlaysInRange,
  expandEventsInRange,
  formatISODate,
  getMonthGridDates,
} from '../../utils/plannerHelpers';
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
  budgets?: Budget[];
  categories?: Category[];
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
  onNavigate?: (tab: ViewTab) => void;
  onQuickAddTransaction: () => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
}

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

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

function handleSpotlightMove(e: MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
}

function diffDaysISO(fromISO: string, toISO: string): number {
  const a = new Date(`${fromISO}T00:00:00`).getTime();
  const b = new Date(`${toISO}T00:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

const FOCUS_DEFAULT_SEC = 25 * 60;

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
  budgets = [],
  categories = [],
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
  onNavigate,
  onQuickAddTransaction,
  onRecordSubscriptionPayment,
}: TodayHubViewProps) {
  const pt = getPlannerTranslations(language);
  const isMn = language === 'mn';
  const todayISO = getTodayISO();
  const locale = isMn ? 'mn-MN' : 'en-US';

  const navigate = (tab: ViewTab) => {
    if (onNavigate) {
      onNavigate(tab);
      return;
    }
    if (tab === 'calendar') onOpenCalendar();
    else if (tab === 'tasks') onOpenTasks();
    else onOpenFinance();
  };

  // Live clock
  const [nowTick, setNowTick] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const hour = nowTick.getHours();
  const greeting =
    hour < 12
      ? pt.today.greetingMorning
      : hour < 18
        ? pt.today.greetingAfternoon
        : pt.today.greetingEvening;
  const firstName = (userDisplayName || '').trim().split(/\s+/)[0] || '';
  const formattedToday = nowTick.toLocaleDateString(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const formattedTime = nowTick.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  // Mini Calendar selection state
  const [selectedDateISO, setSelectedDateISO] = useState<string>(todayISO);
  const [miniCalCursor, setMiniCalCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const miniCalDates = useMemo(
    () => getMonthGridDates(miniCalCursor.year, miniCalCursor.month),
    [miniCalCursor]
  );
  const miniCalStart = miniCalDates[0];
  const miniCalEnd = miniCalDates[miniCalDates.length - 1];
  const miniCalMonthLabel = new Date(miniCalCursor.year, miniCalCursor.month, 1).toLocaleDateString(
    locale,
    { month: 'long', year: 'numeric' }
  );

  // Events & overlays across mini-calendar range
  const monthExpandedEvents = useMemo(
    () => expandEventsInRange(events, miniCalStart, miniCalEnd),
    [events, miniCalStart, miniCalEnd]
  );
  const monthOverlays = useMemo(
    () =>
      buildOverlaysInRange({
        startISO: miniCalStart,
        endISO: miniCalEnd,
        subscriptions,
        loans,
        goals,
        tasks: [],
        showBills: true,
        showIncome: true,
        showLoans: true,
        showTasks: false,
      }),
    [miniCalStart, miniCalEnd, subscriptions, loans, goals]
  );

  const eventCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of monthExpandedEvents) {
      map.set(item.date, (map.get(item.date) ?? 0) + 1);
    }
    return map;
  }, [monthExpandedEvents]);

  const billCountByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const ov of monthOverlays) {
      map.set(ov.date, (map.get(ov.date) ?? 0) + 1);
    }
    return map;
  }, [monthOverlays]);

  // Selected day schedule
  const selectedDayEvents = useMemo(
    () => expandEventsInRange(events, selectedDateISO, selectedDateISO),
    [events, selectedDateISO]
  );
  const selectedDayOverlays = useMemo(
    () =>
      buildOverlaysInRange({
        startISO: selectedDateISO,
        endISO: selectedDateISO,
        subscriptions,
        loans,
        goals,
        tasks: [],
        showBills: true,
        showIncome: true,
        showLoans: true,
        showTasks: false,
      }),
    [selectedDateISO, subscriptions, loans, goals]
  );

  // Today's completion momentum
  const todayEvents = useMemo(
    () => expandEventsInRange(events, todayISO, todayISO),
    [events, todayISO]
  );
  const todayTasksDueOrDone = useMemo(
    () => tasks.filter((t) => t.dueDate === todayISO),
    [tasks, todayISO]
  );
  const momentumStats = useMemo(() => {
    const totalEvents = todayEvents.length;
    const doneEvents = todayEvents.filter((e) => e.event.completed).length;
    const totalTasks = todayTasksDueOrDone.length;
    const doneTasks = todayTasksDueOrDone.filter((t) => t.status === 'done').length;
    const total = totalEvents + totalTasks;
    const done = doneEvents + doneTasks;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
  }, [todayEvents, todayTasksDueOrDone]);

  // Built-in Focus Timer (25 min Pomodoro)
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

  // Tasks with interactive filter
  const [taskFilter, setTaskFilter] = useState<'all' | 'urgent' | 'today'>('all');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const quickTaskInputRef = useRef<HTMLInputElement | null>(null);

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

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'urgent') {
      return openTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high');
    }
    if (taskFilter === 'today') {
      return openTasks.filter((t) => t.dueDate && t.dueDate <= todayISO);
    }
    return openTasks;
  }, [openTasks, taskFilter, todayISO]);

  // Upcoming 14-day finance overlays
  const next14Overlays = useMemo(
    () =>
      buildOverlaysInRange({
        startISO: todayISO,
        endISO: addDaysISO(todayISO, 14),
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

  // Accounts & Net Worth
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  const accCurMap = useMemo(
    () => buildAccountCurrencyMap(accounts, currency),
    [accounts, currency]
  );
  const netWorth = useMemo(
    () =>
      activeAccounts.reduce(
        (sum, acc) =>
          sum + convertCurrency(acc.balance, acc.currency ?? currency, currency, exchangeRates),
        0
      ),
    [activeAccounts, currency, exchangeRates]
  );
  const positiveAccountSum = useMemo(
    () =>
      activeAccounts.reduce((sum, acc) => {
        const v = convertCurrency(acc.balance, acc.currency ?? currency, currency, exchangeRates);
        return sum + (v > 0 ? v : 0);
      }, 0),
    [activeAccounts, currency, exchangeRates]
  );

  // Current cycle finance summary + budget spend
  const monthSummary = useMemo(() => {
    const curCycle = getCycleMonthKey(new Date(), paydayDay);
    const range = getPeriodDateRange('monthly', curCycle, '', paydayDay);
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
    const net = income - expenses;
    const totalFlow = income + expenses;
    const incomeRatio = totalFlow > 0 ? (income / totalFlow) * 100 : 50;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
    return { income, expenses, net, incomeRatio, savingsRate };
  }, [transactions, accCurMap, currency, exchangeRates, paydayDay]);

  const budgetPulse = useMemo(() => {
    const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
    if (totalLimit <= 0) return null;
    const pct = Math.min(100, Math.round((monthSummary.expenses / totalLimit) * 100));
    return { totalLimit, pct, over: monthSummary.expenses > totalLimit };
  }, [budgets, monthSummary.expenses]);

  // Loans total
  const totalLoanBalance = useMemo(
    () =>
      loans.reduce(
        (sum, l) =>
          sum + convertCurrency(l.remainingBalance, l.currency ?? currency, currency, exchangeRates),
        0
      ),
    [loans, currency, exchangeRates]
  );

  // Category map & recent transactions
  const categoryNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categories) m.set(c.id, c.name);
    return m;
  }, [categories]);
  const accountNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of accounts) m.set(a.id, a.name);
    return m;
  }, [accounts]);
  const recentTx = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
        })
        .slice(0, 5),
    [transactions]
  );

  // Daily scratchpad synced with today's Journal note
  const dailyNote = useMemo(
    () =>
      notes.find((n) => !n.archived && n.folder === 'journal' && n.linkedDate === todayISO) ?? null,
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

  // Pinned or recent notes
  const displayNotes = useMemo(() => {
    const pinned = notes.filter((n) => !n.archived && n.pinned);
    if (pinned.length > 0) return pinned.slice(0, 4);
    return notes.filter((n) => !n.archived).slice(0, 4);
  }, [notes]);

  const handleQuickTaskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    const text = quickTaskTitle.trim();
    setQuickTaskTitle('');
    await onQuickAddTask(text, selectedDateISO);
  };

  const weekdayLabels = useMemo(() => {
    const base = new Date(2024, 0, 1); // Monday
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return d.toLocaleDateString(locale, { weekday: 'narrow' });
    });
  }, [locale]);

  const selectedDateLabel =
    selectedDateISO === todayISO
      ? isMn
        ? 'Өнөөдөр'
        : 'Today'
      : new Date(`${selectedDateISO}T00:00:00`).toLocaleDateString(locale, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });

  const ringRadius = 30;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - momentumStats.pct / 100);

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid grid-cols-1 md:grid-cols-6 xl:grid-cols-12 gap-4 items-stretch">
        {/* 1. HERO GREETING & INLINE QUICK CAPTURE DOCK (6 cols) */}
        <motion.section
          custom={0}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-6 xl:col-span-6 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-xs text-[var(--ger-muted)] tabular-nums">
                {formattedToday} · {formattedTime}
              </p>
              <h1 className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--ger-ink)] leading-tight text-balance">
                {greeting}
                {firstName ? `, ${firstName}` : ''}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[var(--ger-muted)] tabular-nums">
                {todayEvents.length} {isMn ? 'үйл явдал' : 'events'}
                {' · '}
                {openTasks.length} {isMn ? 'нээлттэй ажил' : 'open tasks'}
                {' · '}
                {next14Overlays.length} {isMn ? 'удахгүй болох төлбөр' : 'upcoming bills'}
              </p>
            </div>
          </div>

          {/* Integrated Quick Capture Strip (replaces top-bar Create New) */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--ger-border)]">
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => onCreateEvent({ date: selectedDateISO })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap cursor-pointer"
              style={{ boxShadow: 'var(--ger-btn-shadow)' }}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isMn ? 'Үйл явдал' : 'Event'}</span>
            </motion.button>

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => quickTaskInputRef.current?.focus()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:border-[var(--ger-border-strong)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
              <span>{isMn ? 'Даалгавар' : 'Task'}</span>
            </motion.button>

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={onQuickAddTransaction}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:border-[var(--ger-border-strong)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Wallet className="h-3.5 w-3.5 text-[var(--ger-positive)]" aria-hidden="true" />
              <span>{isMn ? 'Гүйлгээ' : 'Transaction'}</span>
            </motion.button>

            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={async () => {
                const id = await onCreateNote();
                if (id) onOpenNote(id);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:border-[var(--ger-border-strong)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
              <span>{isMn ? 'Шинэ хуудас' : 'New Page'}</span>
            </motion.button>
          </div>
        </motion.section>

        {/* 2. NET WORTH & MONTHLY CASH FLOW — VELVET HERO BOX (4 cols) */}
        <motion.button
          custom={1}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.99 }}
          type="button"
          onClick={() => navigate('dashboard')}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-4 xl:col-span-4 rounded-3xl border border-[var(--ger-border-strong)] bg-gradient-to-br from-[#2B0915] via-[#190A10] to-[var(--ger-recessed)] p-5 sm:p-6 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#E9B5C2]">
                {pt.today.netWorth}
              </p>
              <p className="mt-1.5 font-display text-2xl sm:text-3xl font-bold font-num tabular-nums tracking-tight text-[#FFF7F9]">
                {formatCurrency(netWorth, currency)}
              </p>
            </div>
            <ArrowUpRight className="h-4 w-4 text-[#F2748E] shrink-0 mt-1" aria-hidden="true" />
          </div>

          <div className="space-y-2.5">
            {/* Inflow vs Outflow visual split bar */}
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden flex">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(4, Math.min(96, monthSummary.incomeRatio))}%` }}
                transition={{ duration: 0.75, ease: EASE_OUT }}
                className="h-full bg-[var(--ger-positive)]"
              />
              <div className="h-full flex-1 bg-[var(--ger-negative)]/85" />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
              <span className="text-[var(--ger-positive)]">
                +{formatCurrency(monthSummary.income, currency)}
              </span>
              <span className="text-[#D9B6BF]">
                {monthSummary.savingsRate}% {isMn ? 'хадгаламж' : 'saved'}
              </span>
              <span className="text-[var(--ger-negative)]">
                -{formatCurrency(monthSummary.expenses, currency)}
              </span>
            </div>
          </div>
        </motion.button>

        {/* 3. MOMENTUM RING & FOCUS TIMER BOX (2 cols) */}
        <motion.section
          custom={2}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-2 xl:col-span-2 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 flex flex-col items-center justify-between gap-3"
        >
          <div className="relative flex items-center justify-center">
            <svg width="78" height="78" viewBox="0 0 78 78" className="-rotate-90" aria-hidden="true">
              <circle
                cx="39"
                cy="39"
                r={ringRadius}
                fill="none"
                stroke="var(--ger-track)"
                strokeWidth="6"
              />
              <motion.circle
                cx="39"
                cy="39"
                r={ringRadius}
                fill="none"
                stroke="var(--ger-accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={{ strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringDashOffset }}
                transition={{ duration: 0.9, ease: EASE_OUT }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-sm font-bold tabular-nums text-[var(--ger-ink)]">
                {momentumStats.pct}%
              </span>
              <span className="text-[10px] text-[var(--ger-muted)] tabular-nums">
                {momentumStats.done}/{momentumStats.total}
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

        {/* 4. INTERACTIVE MINI CALENDAR BOX (3 cols) */}
        <motion.section
          custom={3}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-3 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate('calendar')}
              className="font-display text-sm font-semibold text-[var(--ger-ink)] hover:text-[var(--ger-accent)] transition-colors capitalize truncate cursor-pointer"
            >
              {miniCalMonthLabel}
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setMiniCalCursor((c) =>
                    c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                  )
                }
                aria-label="Previous month"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setMiniCalCursor({ year: d.getFullYear(), month: d.getMonth() });
                  setSelectedDateISO(formatISODate(d));
                }}
                className="rounded-lg px-1.5 py-1 text-[10px] font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                {isMn ? 'Өн' : 'Now'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setMiniCalCursor((c) =>
                    c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                  )
                }
                aria-label="Next month"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdayLabels.map((wd, idx) => (
              <span key={idx} className="text-[10px] font-medium text-[var(--ger-subtle)] pb-1">
                {wd}
              </span>
            ))}
            {miniCalDates.map((iso) => {
              const d = new Date(`${iso}T00:00:00`);
              const inMonth = d.getMonth() === miniCalCursor.month;
              const isToday = iso === todayISO;
              const isSelected = iso === selectedDateISO;
              const evCount = eventCountByDate.get(iso) ?? 0;
              const bCount = billCountByDate.get(iso) ?? 0;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDateISO(iso)}
                  className={`relative flex flex-col items-center justify-center h-8 rounded-lg text-[11px] font-mono tabular-nums transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] font-semibold'
                      : isToday
                        ? 'border border-[var(--ger-accent)]/60 text-[var(--ger-accent)] font-semibold'
                        : inMonth
                          ? 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]'
                          : 'text-[var(--ger-subtle)]/50 hover:bg-[var(--ger-hover)]'
                  }`}
                >
                  <span>{d.getDate()}</span>
                  {(evCount > 0 || bCount > 0) && !isSelected ? (
                    <span className="absolute bottom-0.5 flex items-center gap-0.5">
                      {evCount > 0 ? (
                        <span className="h-1 w-1 rounded-full bg-[var(--ger-accent)]" />
                      ) : null}
                      {bCount > 0 ? (
                        <span className="h-1 w-1 rounded-full bg-[var(--ger-warning)]" />
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </motion.section>

        {/* 5. SELECTED DAY SCHEDULE & OVERLAYS (5 cols) */}
        <motion.section
          custom={4}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-5 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5 gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
                {selectedDateLabel}
                {' · '}
                <span className="text-[var(--ger-muted)] font-normal text-sm">
                  {pt.today.scheduleTitle}
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onCreateEvent({ date: selectedDateISO })}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ger-accent-soft)] text-[var(--ger-accent)] hover:bg-[var(--ger-btn-bg)] hover:text-[var(--ger-btn-text)] transition-colors cursor-pointer"
                aria-label={pt.today.addEvent}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-4 flex-1 overflow-y-auto max-h-[290px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedDateISO}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="space-y-2"
              >
                {selectedDayEvents.length === 0 && selectedDayOverlays.length === 0 ? (
                  <div className="py-10 text-center space-y-2.5">
                    <p className="text-sm text-[var(--ger-muted)]">{pt.today.scheduleEmpty}</p>
                    <button
                      type="button"
                      onClick={() => onCreateEvent({ date: selectedDateISO })}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
                      <span>{pt.today.addEvent}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {selectedDayEvents.map((item) => {
                      const ev = item.event;
                      const meta = CALENDAR_CATEGORY_MAP[ev.calendar];
                      return (
                        <motion.div
                          key={item.instanceKey}
                          whileHover={{ x: 2 }}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 hover:border-[var(--ger-border-strong)] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <motion.button
                              whileTap={{ scale: 0.85 }}
                              type="button"
                              onClick={() => onToggleEventCompleted(ev.id, !ev.completed)}
                              className="shrink-0 cursor-pointer"
                              aria-label="Toggle event complete"
                            >
                              {ev.completed ? (
                                <CheckCircle2
                                  className="h-4 w-4 text-[var(--ger-positive)]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="h-4 w-4"
                                  style={{ color: meta.color }}
                                  aria-hidden="true"
                                />
                              )}
                            </motion.button>
                            <button
                              type="button"
                              onClick={() => onEditEvent(ev)}
                              className="min-w-0 text-left cursor-pointer"
                            >
                              <p
                                className={`text-sm font-medium text-[var(--ger-ink)] truncate ${
                                  ev.completed ? 'line-through opacity-55' : ''
                                }`}
                              >
                                {ev.title}
                              </p>
                              <p className="text-[11px] text-[var(--ger-muted)]">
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
                              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          ) : null}
                        </motion.div>
                      );
                    })}

                    {selectedDayOverlays.map((ov) => {
                      const srcCur = (ov.currency as CurrencyCode) || currency;
                      const amt =
                        typeof ov.amount === 'number'
                          ? formatCurrency(
                              convertCurrency(ov.amount, srcCur, currency, exchangeRates),
                              currency
                            )
                          : '';
                      return (
                        <div
                          key={ov.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-[var(--ger-border-strong)] bg-[var(--ger-accent-soft)]/50 px-3.5 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--ger-ink)] truncate">{ov.title}</p>
                            <p className="text-[11px] text-[var(--ger-muted)] capitalize">
                              {ov.kind} · <span className="font-mono tabular-nums">{ov.date}</span>
                            </p>
                          </div>
                          {amt ? (
                            <span className="font-mono tabular-nums font-medium text-[var(--ger-ink)] shrink-0">
                              {amt}
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.section>

        {/* 6. PRIORITY TASKS HUB WITH LAYOUT-ID TABS (4 cols) */}
        <motion.section
          custom={5}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-6 xl:col-span-4 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3 gap-2">
            <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
              {pt.today.focusTasksTitle}
            </h2>

            <div className="flex items-center gap-0.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5 shrink-0">
              {(['all', 'urgent', 'today'] as const).map((key) => {
                const active = taskFilter === key;
                const label =
                  key === 'all'
                    ? isMn
                      ? 'Бүгд'
                      : 'All'
                    : key === 'urgent'
                      ? isMn
                        ? 'Яаралтай'
                        : 'High'
                      : isMn
                        ? 'Өнөө'
                        : 'Due';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTaskFilter(key)}
                    className={`relative px-2 py-1 text-[10px] font-medium rounded-md transition-colors cursor-pointer ${
                      active ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="bento-task-filter-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-[var(--ger-segment-active)]"
                      />
                    ) : null}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 flex flex-col gap-3 flex-1">
            <form onSubmit={handleQuickTaskSubmit} className="flex items-center gap-2">
              <input
                ref={quickTaskInputRef}
                type="text"
                maxLength={160}
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder={pt.today.addTaskPlaceholder}
                className="flex-1 min-w-0 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
              />
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="submit"
                disabled={!quickTaskTitle.trim()}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] disabled:opacity-35 cursor-pointer"
                aria-label="Add task"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </motion.button>
            </form>

            <div className="flex-1 overflow-y-auto max-h-[225px] pr-0.5">
              {filteredTasks.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--ger-muted)]">
                  {pt.today.focusTasksEmpty}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--ger-border)]">
                  <AnimatePresence initial={false}>
                    {filteredTasks.slice(0, 7).map((task) => {
                      const isOverdue = Boolean(task.dueDate && task.dueDate < todayISO);
                      return (
                        <motion.li
                          key={task.id}
                          layout
                          initial={{ opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: 18, height: 0 }}
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          className="flex items-center justify-between gap-2.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <motion.button
                              whileTap={{ scale: 0.8 }}
                              type="button"
                              onClick={() => onUpdateTaskStatus(task.id, 'done')}
                              aria-label="Complete task"
                              className="group shrink-0 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[var(--ger-border-strong)] text-transparent hover:border-[var(--ger-positive)] hover:bg-[var(--ger-positive)]/15 hover:text-[var(--ger-positive)] transition-colors cursor-pointer"
                            >
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            </motion.button>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--ger-ink)] truncate">
                                {task.title}
                              </p>
                              <p className="text-[11px] text-[var(--ger-muted)] truncate">
                                {pt.tasks.priority[task.priority]}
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
                            className="shrink-0 rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-accent)] cursor-pointer"
                          >
                            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>
              )}
            </div>
          </div>
        </motion.section>

        {/* 7. DAILY JOURNAL SCRATCHPAD (5 cols) */}
        <motion.section
          custom={6}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-6 xl:col-span-5 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5 gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
                {pt.today.dailyNoteTitle}
              </h2>
              {scratchStatus !== 'idle' ? (
                <span className="text-[11px] text-[var(--ger-subtle)] shrink-0">
                  {scratchStatus === 'saving' ? pt.today.savingNote : pt.today.savedNote}
                </span>
              ) : null}
            </div>

            {dailyNote ? (
              <button
                type="button"
                onClick={() => onOpenNote(dailyNote.id)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] shrink-0 cursor-pointer"
              >
                <span>{pt.today.openFullNote}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="p-4 flex-1 flex flex-col">
            <textarea
              rows={5}
              value={scratchText}
              onChange={(e) => handleScratchChange(e.target.value)}
              placeholder={pt.today.dailyNotePlaceholder}
              className="w-full flex-1 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-3 text-sm leading-relaxed text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] resize-none focus:border-[var(--ger-accent)] focus:outline-none"
            />
          </div>
        </motion.section>

        {/* 8. UPCOMING BILLS & PAYDAYS — 14 DAYS (4 cols) */}
        <motion.section
          custom={7}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-4 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
              {pt.today.billsDueSoon}
            </h2>
            <button
              type="button"
              onClick={() => navigate('subscriptions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 flex-1 overflow-y-auto max-h-[220px]">
            {next14Overlays.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ger-subtle)]">
                {pt.today.noBillsDue}
              </p>
            ) : (
              <div className="divide-y divide-[var(--ger-border)]">
                {next14Overlays.slice(0, 6).map((ov) => {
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
                  const daysAway = diffDaysISO(todayISO, ov.date);
                  const whenLabel =
                    daysAway === 0
                      ? isMn
                        ? 'Өнөөдөр'
                        : 'Today'
                      : daysAway === 1
                        ? isMn
                          ? 'Маргааш'
                          : 'Tomorrow'
                        : isMn
                          ? `${daysAway} өдөр`
                          : `in ${daysAway}d`;
                  return (
                    <div
                      key={ov.id}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--ger-ink)] truncate">{ov.title}</p>
                        <p className="font-mono tabular-nums text-[11px] text-[var(--ger-muted)]">
                          {whenLabel} · {ov.date}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            isIncome ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-ink-secondary)]'
                          }`}
                        >
                          {amt}
                        </span>
                        {ov.subscription ? (
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={() => onRecordSubscriptionPayment(ov.subscription!)}
                            className="rounded-lg border border-[var(--ger-border-strong)] bg-[var(--ger-accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--ger-accent)] hover:bg-[var(--ger-btn-bg)] hover:text-[var(--ger-btn-text)] transition-colors cursor-pointer"
                          >
                            {pt.today.recordNow}
                          </motion.button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.section>

        {/* 9. GOALS & DEBT SNAPSHOT (3 cols) */}
        <motion.section
          custom={8}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-3 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <Target className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
                {isMn ? 'Зорилго ба Зээл' : 'Goals & Debt'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('goals')}
              className="text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              aria-label="Open goals"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              {goals.length === 0 ? (
                <p className="text-xs text-[var(--ger-subtle)]">
                  {isMn ? 'Хадгаламжийн зорилго нэмээгүй байна.' : 'No savings goals yet.'}
                </p>
              ) : (
                goals.slice(0, 3).map((g) => {
                  const curVal = convertCurrency(
                    g.currentAmount,
                    g.currency ?? currency,
                    currency,
                    exchangeRates
                  );
                  const tgtVal = convertCurrency(
                    g.targetAmount,
                    g.currency ?? currency,
                    currency,
                    exchangeRates
                  );
                  const pct = tgtVal > 0 ? Math.min(100, Math.round((curVal / tgtVal) * 100)) : 0;
                  return (
                    <div key={g.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[var(--ger-ink)] truncate">{g.name}</span>
                        <span className="font-mono tabular-nums text-[11px] text-[var(--ger-muted)] shrink-0">
                          {pct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.75, ease: EASE_OUT }}
                          className="h-full rounded-full bg-[var(--ger-progress)]"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('loans')}
              className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs text-[var(--ger-muted)]">
                <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isMn ? 'Үлдэгдэл зээл' : 'Total Debt'}</span>
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ger-negative)] truncate">
                {formatCurrency(totalLoanBalance, currency)}
              </span>
            </button>
          </div>
        </motion.section>

        {/* 10. ACCOUNTS VAULT (4 cols) */}
        <motion.section
          custom={9}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-4 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <div className="flex items-center gap-2 min-w-0">
              <Landmark className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
                {isMn ? 'Данснууд' : 'Accounts Vault'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('accounts')}
              className="text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              aria-label="Open accounts"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 space-y-2.5 flex-1">
            {activeAccounts.length === 0 ? (
              <p className="text-xs text-[var(--ger-subtle)]">
                {isMn ? 'Данс нэмэгдээгүй байна.' : 'No active accounts.'}
              </p>
            ) : (
              activeAccounts.slice(0, 4).map((acc) => {
                const converted = convertCurrency(
                  acc.balance,
                  acc.currency ?? currency,
                  currency,
                  exchangeRates
                );
                const share =
                  positiveAccountSum > 0 && converted > 0
                    ? Math.round((converted / positiveAccountSum) * 100)
                    : 0;
                return (
                  <div key={acc.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--ger-ink)] truncate">
                        {acc.name}
                        <span className="text-[var(--ger-subtle)] font-normal">
                          {' · '}
                          {acc.currency ?? currency}
                        </span>
                      </span>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          converted >= 0
                            ? 'text-[var(--ger-ink)]'
                            : 'text-[var(--ger-negative)]'
                        }`}
                      >
                        {formatCurrency(acc.balance, acc.currency ?? currency)}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${share}%` }}
                        transition={{ duration: 0.7, ease: EASE_OUT }}
                        className="h-full rounded-full bg-[var(--ger-accent)]"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.section>

        {/* 11. RECENT LEDGER ACTIVITY (4 cols) */}
        <motion.section
          custom={10}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-3 xl:col-span-4 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
              {isMn ? 'Сүүлийн гүйлгээ' : 'Recent Activity'}
            </h2>
            <button
              type="button"
              onClick={() => navigate('transactions')}
              className="text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              aria-label="Open ledger"
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 flex-1">
            {recentTx.length === 0 ? (
              <p className="text-xs text-[var(--ger-subtle)]">
                {isMn ? 'Гүйлгээ бүртгэгдээгүй байна.' : 'No transactions recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[var(--ger-border)]">
                {recentTx.map((tx) => {
                  const txCur = getTransactionCurrency(tx, accCurMap, currency);
                  const isInc = tx.type === 'income';
                  const isTrf = tx.type === 'transfer';
                  const sub =
                    categoryNameMap.get(tx.categoryId) || accountNameMap.get(tx.accountId) || tx.date;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--ger-ink)] truncate">
                          {tx.merchant || sub}
                        </p>
                        <p className="text-[11px] text-[var(--ger-muted)] truncate">
                          {sub} · <span className="font-mono tabular-nums">{tx.date}</span>
                        </p>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums shrink-0 ${
                          isInc
                            ? 'text-[var(--ger-positive)]'
                            : isTrf
                              ? 'text-[var(--ger-muted)]'
                              : 'text-[var(--ger-negative)]'
                        }`}
                      >
                        {isInc ? '+' : isTrf ? '' : '-'}
                        {formatCurrency(tx.amount, txCur)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.section>

        {/* 12. PINNED DOCS & BUDGET PULSE (4 cols) */}
        <motion.section
          custom={11}
          initial="hidden"
          animate="visible"
          variants={TILE_VARIANTS}
          onMouseMove={handleSpotlightMove}
          className="bento-tile md:col-span-6 xl:col-span-4 rounded-3xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col justify-between overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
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
              <Plus className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
              <span>{pt.today.newDoc}</span>
            </button>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            {displayNotes.length === 0 ? (
              <p className="text-xs text-[var(--ger-subtle)]">{pt.today.pinnedDocsEmpty}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {displayNotes.map((note) => (
                  <motion.button
                    key={note.id}
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => onOpenNote(note.id)}
                    className="flex flex-col justify-between gap-1.5 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3 text-left hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      {note.pinned ? (
                        <Pin className="h-3 w-3 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-[var(--ger-ink)] truncate">
                      {note.title}
                    </p>
                  </motion.button>
                ))}
              </div>
            )}

            {budgetPulse ? (
              <button
                type="button"
                onClick={() => navigate('budgets')}
                className="w-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-left space-y-1.5 hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--ger-muted)]">
                    {isMn ? 'Сарын төсвийн ашиглалт' : 'Monthly Budget Usage'}
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      budgetPulse.over ? 'text-[var(--ger-negative)]' : 'text-[var(--ger-ink)]'
                    }`}
                  >
                    {budgetPulse.pct}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${budgetPulse.pct}%` }}
                    transition={{ duration: 0.8, ease: EASE_OUT }}
                    className={`h-full rounded-full ${
                      budgetPulse.over ? 'bg-[var(--ger-negative)]' : 'bg-[var(--ger-accent)]'
                    }`}
                  />
                </div>
              </button>
            ) : null}
          </div>
        </motion.section>
      </div>
    </MotionConfig>
  );
}
