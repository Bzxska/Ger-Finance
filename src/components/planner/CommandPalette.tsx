import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CheckSquare,
  FileText,
  LayoutDashboard,
  Plus,
  Search,
} from 'lucide-react';
import { LanguageCode, ViewTab } from '../../types/finance';
import { PlannerEvent, PlannerNote, PlannerTask } from '../../types/planner';
import { getTranslations } from '../../utils/i18n';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  events: PlannerEvent[];
  tasks: PlannerTask[];
  notes: PlannerNote[];
  onSelectTab: (tab: ViewTab) => void;
  onOpenNote: (noteId: string) => void;
  onEditEvent: (event: PlannerEvent) => void;
  onCreateEvent: () => void;
  onCreateTask: () => void;
  onCreateNote: () => void;
  onCreateTransaction: () => void;
}

export function CommandPalette({
  open,
  onClose,
  language,
  events,
  tasks,
  notes,
  onSelectTab,
  onOpenNote,
  onEditEvent,
  onCreateEvent,
  onCreateTask,
  onCreateNote,
  onCreateTransaction,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const pt = getPlannerTranslations(language);
  const t = getTranslations(language);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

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
        .filter((n) => !q || n.title.toLowerCase().includes(q) || n.tags.join(' ').toLowerCase().includes(q))
        .slice(0, 5),
    [notes, q]
  );

  const matchedTasks = useMemo(
    () =>
      tasks
        .filter((tk) => !q || tk.title.toLowerCase().includes(q) || tk.project.toLowerCase().includes(q))
        .slice(0, 5),
    [tasks, q]
  );

  const matchedEvents = useMemo(
    () =>
      events
        .filter((ev) => !q || ev.title.toLowerCase().includes(q) || ev.location.toLowerCase().includes(q))
        .slice(0, 4),
    [events, q]
  );

  if (!open) return null;

  const hasAny =
    matchedViews.length > 0 ||
    matchedNotes.length > 0 ||
    matchedTasks.length > 0 ||
    matchedEvents.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--ger-overlay)] backdrop-blur-xs pt-[12vh] px-4"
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
          <span className="font-mono text-[11px] text-[var(--ger-subtle)]">{pt.command.escHint}</span>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {/* Quick Create Actions */}
          {!q ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.quickActions}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: pt.nav.newEvent, icon: Calendar, action: onCreateEvent },
                  { label: pt.nav.newTask, icon: CheckSquare, action: onCreateTask },
                  { label: pt.nav.newNote, icon: FileText, action: onCreateNote },
                  { label: pt.nav.newTransaction, icon: ArrowLeftRight, action: onCreateTransaction },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        onClose();
                        item.action();
                      }}
                      className="flex items-center gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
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
              {matchedViews.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(v.id);
                    onClose();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                >
                  <LayoutDashboard className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
                  <span>{v.label}</span>
                </button>
              ))}
            </div>
          ) : null}

          {/* Docs */}
          {matchedNotes.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.pages}
              </p>
              {matchedNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onOpenNote(n.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FileText className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium">{n.title}</span>
                  </span>
                  <span className="text-[11px] text-[var(--ger-subtle)] shrink-0">
                    {pt.notes.folders[n.folder]}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {/* Tasks */}
          {matchedTasks.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.tasks}
              </p>
              {matchedTasks.map((tk) => (
                <button
                  key={tk.id}
                  type="button"
                  onClick={() => {
                    onSelectTab('tasks');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <CheckSquare className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium">{tk.title}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ger-subtle)] shrink-0">
                    {tk.dueDate || pt.tasks.status[tk.status]}
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {/* Events */}
          {matchedEvents.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2.5 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.command.events}
              </p>
              {matchedEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditEvent(ev);
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Calendar className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium">{ev.title}</span>
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ger-subtle)] shrink-0">
                    {ev.date} {ev.startTime}
                  </span>
                </button>
              ))}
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
