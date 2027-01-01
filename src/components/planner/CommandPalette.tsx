import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  CheckSquare,
  CornerDownLeft,
  FileText,
  Landmark,
  LayoutDashboard,
  Plus,
  Search,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  Account,
  BusinessVenture,
  Category,
  CurrencyCode,
  LanguageCode,
  Transaction,
  ViewTab,
} from '../../types/finance';
import { PlannerEvent, PlannerNote, PlannerTask } from '../../types/planner';
import { formatCurrency } from '../../utils/finance';
import { getTranslations } from '../../utils/i18n';
import { parseNaturalQuickCapture, QuickCaptureResult } from '../../utils/naturalCapture';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  events: PlannerEvent[];
  tasks: PlannerTask[];
  notes: PlannerNote[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  ventures: BusinessVenture[];
  onSelectTab: (tab: ViewTab) => void;
  onOpenNote: (noteId: string) => void;
  onOpenTask: (taskId: string) => void;
  onEditEvent: (event: PlannerEvent) => void;
  onCreateEvent: () => void;
  onCreateTask: () => void;
  onCreateNote: () => void;
  onCreateTransaction: () => void;
  onQuickCapture: (result: QuickCaptureResult) => Promise<void> | void;
}

interface IndexedAction {
  key: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  language,
  currency,
  events,
  tasks,
  notes,
  accounts,
  categories,
  transactions,
  ventures,
  onSelectTab,
  onOpenNote,
  onOpenTask,
  onEditEvent,
  onCreateEvent,
  onCreateTask,
  onCreateNote,
  onCreateTransaction,
  onQuickCapture,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pt = getPlannerTranslations(language);
  const t = getTranslations(language);

  const q = query.trim().toLowerCase();

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) map.set(c.id, c.name);
    return map;
  }, [categories]);

  const smartCapture = useMemo(() => {
    if (query.trim().length < 2) return null;
    return parseNaturalQuickCapture(query, {
      accounts,
      categories,
      defaultCurrency: currency,
      language,
    });
  }, [query, accounts, categories, currency, language]);

  const viewItems: Array<{ id: ViewTab; label: string }> = useMemo(
    () => [
      { id: 'today', label: pt.nav.today },
      { id: 'calendar', label: pt.nav.calendar },
      { id: 'tasks', label: pt.nav.tasks },
      { id: 'notes', label: pt.nav.notes },
      { id: 'dashboard', label: pt.nav.financeDashboard },
      { id: 'transactions', label: t.nav.transactions },
      { id: 'budgets', label: t.nav.budgets },
      { id: 'subscriptions', label: t.nav.subscriptions },
      { id: 'recurring_income', label: t.nav.recurringIncome },
      { id: 'goals', label: t.nav.goals },
      { id: 'loans', label: t.nav.loans },
      { id: 'business', label: t.nav.business },
      { id: 'accounts', label: t.nav.accounts },
    ],
    [pt.nav, t.nav]
  );

  const matchedViews = useMemo(
    () => (q ? viewItems.filter((v) => v.label.toLowerCase().includes(q)) : viewItems.slice(0, 6)),
    [viewItems, q]
  );

  const matchedNotes = useMemo(
    () =>
      notes
        .filter((n) => !n.archived)
        .filter(
          (n) =>
            !q ||
            n.title.toLowerCase().includes(q) ||
            n.tags.join(' ').toLowerCase().includes(q)
        )
        .slice(0, 5),
    [notes, q]
  );

  const matchedTasks = useMemo(
    () =>
      tasks
        .filter(
          (tk) =>
            !q ||
            tk.title.toLowerCase().includes(q) ||
            tk.project.toLowerCase().includes(q) ||
            tk.tags.join(' ').toLowerCase().includes(q)
        )
        .slice(0, 5),
    [tasks, q]
  );

  const matchedEvents = useMemo(
    () =>
      events
        .filter(
          (ev) =>
            !q ||
            ev.title.toLowerCase().includes(q) ||
            ev.location.toLowerCase().includes(q)
        )
        .slice(0, 4),
    [events, q]
  );

  const matchedTransactions = useMemo(() => {
    if (!q) return [];
    return transactions
      .filter((tx) => {
        const catName = categoryNameMap.get(tx.categoryId) ?? '';
        return (
          tx.merchant.toLowerCase().includes(q) ||
          tx.notes.toLowerCase().includes(q) ||
          catName.toLowerCase().includes(q) ||
          String(tx.amount).includes(q)
        );
      })
      .slice(0, 5);
  }, [transactions, categoryNameMap, q]);

  const matchedAccounts = useMemo(() => {
    if (!q) return [];
    return accounts
      .filter((a) => !a.archived)
      .filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.customBankName ?? '').toLowerCase().includes(q) ||
          (a.bankName ?? '').toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [accounts, q]);

  const matchedVentures = useMemo(() => {
    if (!q) return [];
    return ventures
      .filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [ventures, q]);

  const quickActions = useMemo(
    () =>
      !q
        ? [
            { id: 'qa-event', label: pt.nav.newEvent, icon: Calendar, action: onCreateEvent },
            { id: 'qa-task', label: pt.nav.newTask, icon: CheckSquare, action: onCreateTask },
            { id: 'qa-note', label: pt.nav.newNote, icon: FileText, action: onCreateNote },
            {
              id: 'qa-tx',
              label: pt.nav.newTransaction,
              icon: ArrowLeftRight,
              action: onCreateTransaction,
            },
          ]
        : [],
    [q, pt.nav, onCreateEvent, onCreateTask, onCreateNote, onCreateTransaction]
  );

  // Build flat index table for ↑/↓/Enter keyboard navigation
  const { flatActions, indexByKey } = useMemo(() => {
    const actions: IndexedAction[] = [];
    const map = new Map<string, number>();

    const push = (key: string, run: () => void) => {
      map.set(key, actions.length);
      actions.push({ key, run });
    };

    if (smartCapture) {
      push('smart-capture', () => {
        const payload = smartCapture;
        onClose();
        void onQuickCapture(payload);
      });
    }

    for (const qa of quickActions) {
      push(qa.id, () => {
        onClose();
        qa.action();
      });
    }

    for (const v of matchedViews) {
      push(`view-${v.id}`, () => {
        onSelectTab(v.id);
        onClose();
      });
    }

    for (const n of matchedNotes) {
      push(`note-${n.id}`, () => {
        onOpenNote(n.id);
        onClose();
      });
    }

    for (const tk of matchedTasks) {
      push(`task-${tk.id}`, () => {
        onClose();
        onOpenTask(tk.id);
      });
    }

    for (const ev of matchedEvents) {
      push(`event-${ev.id}`, () => {
        onClose();
        onEditEvent(ev);
      });
    }

    for (const tx of matchedTransactions) {
      push(`tx-${tx.id}`, () => {
        onSelectTab('transactions');
        onClose();
      });
    }

    for (const acc of matchedAccounts) {
      push(`acc-${acc.id}`, () => {
        onSelectTab('accounts');
        onClose();
      });
    }

    for (const ven of matchedVentures) {
      push(`ven-${ven.id}`, () => {
        onSelectTab('business');
        onClose();
      });
    }

    return { flatActions: actions, indexByKey: map };
  }, [
    smartCapture,
    quickActions,
    matchedViews,
    matchedNotes,
    matchedTasks,
    matchedEvents,
    matchedTransactions,
    matchedAccounts,
    matchedVentures,
    onClose,
    onQuickCapture,
    onSelectTab,
    onOpenNote,
    onOpenTask,
    onEditEvent,
  ]);

  // Reset state when opening/closing or when query changes
  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Clamp activeIndex if flatActions shrinks
  useEffect(() => {
    if (flatActions.length > 0 && activeIndex >= flatActions.length) {
      setActiveIndex(flatActions.length - 1);
    }
  }, [flatActions.length, activeIndex]);

  // Keyboard listener for ArrowUp, ArrowDown, Enter, Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (flatActions.length === 0) return;
        setActiveIndex((prev) => (prev + 1) % flatActions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (flatActions.length === 0) return;
        setActiveIndex((prev) => (prev - 1 + flatActions.length) % flatActions.length);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        if (flatActions.length === 0) return;
        e.preventDefault();
        const chosen = flatActions[activeIndex] ?? flatActions[0];
        chosen?.run();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, flatActions, activeIndex]);

  // Keep active row scrolled into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-palette-index="${activeIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const hasAny = flatActions.length > 0;

  const rowClass = (idx: number) =>
    `w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
      activeIndex === idx
        ? 'bg-[var(--ger-accent-soft)] text-[var(--ger-ink)]'
        : 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--ger-overlay)] backdrop-blur-xs pt-[10vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[var(--ger-border)] px-4 py-3.5">
          <Search className="h-4 w-4 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pt.command.placeholder}
            className="flex-1 bg-transparent text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:outline-none"
          />
          <span className="hidden sm:inline font-mono text-[10px] text-[var(--ger-subtle)] shrink-0">
            {pt.command.escHint}
          </span>
        </div>

        <div ref={listRef} className="max-h-[62vh] overflow-y-auto p-3 space-y-4">
          {/* Natural-Language Instant Capture */}
          {smartCapture ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-accent)] flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>{pt.command.smartCaptureLabel}</span>
              </p>
              {(() => {
                const idx = indexByKey.get('smart-capture') ?? 0;
                const isSelected = activeIndex === idx;
                const kindLabel =
                  smartCapture.kind === 'transaction'
                    ? pt.nav.newTransaction
                    : smartCapture.kind === 'event'
                      ? pt.nav.newEvent
                      : pt.nav.newTask;
                const metaText =
                  smartCapture.kind === 'transaction'
                    ? `${smartCapture.categoryLabel} · ${smartCapture.amountDisplay}`
                    : smartCapture.kind === 'event'
                      ? smartCapture.timeLabel
                      : smartCapture.metaLabel;
                return (
                  <button
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--ger-accent)] bg-[var(--ger-accent-soft)] text-[var(--ger-ink)]'
                        : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink)] hover:border-[var(--ger-accent)]/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--ger-accent)] text-[var(--ger-accent-fg)]">
                        {smartCapture.kind === 'transaction' ? (
                          <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : smartCapture.kind === 'event' ? (
                          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--ger-ink)] truncate">
                          {smartCapture.summary}
                        </p>
                        <p className="text-[11px] text-[var(--ger-muted)] truncate tabular-nums">
                          {kindLabel} · {metaText}
                        </p>
                      </div>
                    </div>
                    <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--ger-accent)] shrink-0">
                      <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </button>
                );
              })()}
            </div>
          ) : null}

          {/* Quick Create Actions */}
          {quickActions.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.quickActions}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {quickActions.map((item) => {
                  const Icon = item.icon;
                  const idx = indexByKey.get(item.id) ?? -1;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-palette-index={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => flatActions[idx]?.run()}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                        activeIndex === idx
                          ? 'border-[var(--ger-accent)] bg-[var(--ger-accent-soft)] text-[var(--ger-ink)]'
                          : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink)] hover:bg-[var(--ger-hover)]'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
                      <Icon className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Views */}
          {matchedViews.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.views}
              </p>
              {matchedViews.map((v) => {
                const idx = indexByKey.get(`view-${v.id}`) ?? -1;
                return (
                  <button
                    key={v.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2.5 font-medium truncate">
                      <LayoutDashboard className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate">{v.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Docs */}
          {matchedNotes.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.pages}
              </p>
              {matchedNotes.map((n) => {
                const idx = indexByKey.get(`note-${n.id}`) ?? -1;
                return (
                  <button
                    key={n.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{n.title}</span>
                    </span>
                    <span className="text-[11px] text-[var(--ger-subtle)] shrink-0">
                      {pt.notes.folders[n.folder]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Tasks (opens inline detail drawer directly) */}
          {matchedTasks.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.tasks}
              </p>
              {matchedTasks.map((tk) => {
                const idx = indexByKey.get(`task-${tk.id}`) ?? -1;
                return (
                  <button
                    key={tk.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <CheckSquare className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{tk.title}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ger-subtle)] shrink-0 tabular-nums">
                      {tk.dueDate || pt.tasks.status[tk.status]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Events */}
          {matchedEvents.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.events}
              </p>
              {matchedEvents.map((ev) => {
                const idx = indexByKey.get(`event-${ev.id}`) ?? -1;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Calendar className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{ev.title}</span>
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ger-subtle)] shrink-0 tabular-nums">
                      {ev.date} {ev.startTime}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Transactions */}
          {matchedTransactions.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.transactions}
              </p>
              {matchedTransactions.map((tx) => {
                const idx = indexByKey.get(`tx-${tx.id}`) ?? -1;
                const txCur = tx.currency ?? currency;
                const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{tx.merchant}</span>
                      <span className="text-[11px] text-[var(--ger-subtle)] truncate hidden sm:inline">
                        {tx.date}
                      </span>
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                        tx.type === 'income'
                          ? 'text-[var(--ger-positive)]'
                          : tx.type === 'expense'
                            ? 'text-[var(--ger-ink)]'
                            : 'text-[var(--ger-muted)]'
                      }`}
                    >
                      {sign}
                      {formatCurrency(tx.amount, txCur)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Accounts */}
          {matchedAccounts.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.accounts}
              </p>
              {matchedAccounts.map((acc) => {
                const idx = indexByKey.get(`acc-${acc.id}`) ?? -1;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Landmark className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{acc.name}</span>
                      {acc.customBankName || (acc.bankName && acc.bankName !== 'none') ? (
                        <span className="text-[11px] text-[var(--ger-subtle)] truncate capitalize">
                          {acc.customBankName || acc.bankName}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ger-ink-secondary)] shrink-0 tabular-nums">
                      {formatCurrency(acc.balance, acc.currency ?? currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Ventures */}
          {matchedVentures.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.ventures}
              </p>
              {matchedVentures.map((ven) => {
                const idx = indexByKey.get(`ven-${ven.id}`) ?? -1;
                return (
                  <button
                    key={ven.id}
                    type="button"
                    data-palette-index={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => flatActions[idx]?.run()}
                    className={rowClass(idx)}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Briefcase className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                      <span className="truncate font-medium">{ven.name}</span>
                    </span>
                    <span className="text-[11px] text-[var(--ger-subtle)] shrink-0">
                      {ven.status}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {!hasAny ? (
            <p className="py-6 text-center text-xs text-[var(--ger-muted)]">
              {pt.command.noResults}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
