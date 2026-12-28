import { useEffect } from 'react';
import { ArrowLeftRight, Calendar, CheckSquare, FileText, X } from 'lucide-react';
import { LanguageCode } from '../../types/finance';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface QuickAddMenuProps {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onNewEvent: () => void;
  onNewTask: () => void;
  onNewNote: () => void;
  onNewTransaction: () => void;
}

export function QuickAddMenu({
  open,
  language,
  onClose,
  onNewEvent,
  onNewTask,
  onNewNote,
  onNewTransaction,
}: QuickAddMenuProps) {
  const pt = getPlannerTranslations(language);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const actions = [
    {
      label: pt.nav.newEvent,
      hint: pt.calendar.subtitle,
      icon: Calendar,
      onClick: onNewEvent,
    },
    {
      label: pt.nav.newTask,
      hint: pt.tasks.subtitle,
      icon: CheckSquare,
      onClick: onNewTask,
    },
    {
      label: pt.nav.newNote,
      hint: pt.notes.slashHint,
      icon: FileText,
      onClick: onNewNote,
    },
    {
      label: pt.nav.newTransaction,
      hint: pt.today.financePulseTitle,
      icon: ArrowLeftRight,
      onClick: onNewTransaction,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ger-overlay)] backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={pt.nav.newMenuTitle}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
          <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
            {pt.nav.newMenuTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onClose();
                  item.onClick();
                }}
                className="flex flex-col items-start gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-4 text-left hover:border-[var(--ger-border-strong)] hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-accent)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--ger-ink)]">{item.label}</p>
                  <p className="text-[11px] text-[var(--ger-muted)] line-clamp-2 mt-0.5">
                    {item.hint}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
