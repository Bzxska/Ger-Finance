import { FormEvent, useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { LanguageCode } from '../../types/finance';
import {
  CALENDAR_CATEGORIES,
  CalendarCategory,
  EventRepeat,
  PlannerEvent,
  PlannerEventInput,
  PlannerNote,
} from '../../types/planner';
import { getTodayISO } from '../../utils/finance';
import { minutesToTime, timeToMinutes } from '../../utils/plannerHelpers';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface EventModalProps {
  open: boolean;
  editingEvent: PlannerEvent | null;
  prefill?: Partial<PlannerEventInput> | null;
  notes: PlannerNote[];
  language: LanguageCode;
  saving: boolean;
  onSave: (input: PlannerEventInput, existingId?: string) => Promise<void>;
  onDelete?: (eventId: string) => Promise<void>;
  onOpenNote?: (noteId: string) => void;
  onClose: () => void;
}

export function EventModal({
  open,
  editingEvent,
  prefill,
  notes,
  language,
  saving,
  onSave,
  onDelete,
  onOpenNote,
  onClose,
}: EventModalProps) {
  const pt = getPlannerTranslations(language);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [calendar, setCalendar] = useState<CalendarCategory>('personal');
  const [repeat, setRepeat] = useState<EventRepeat>('none');
  const [location, setLocation] = useState('');
  const [linkedNoteId, setLinkedNoteId] = useState('');
  const [notesText, setNotesText] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setDate(editingEvent.date || getTodayISO());
      setAllDay(editingEvent.allDay);
      setStartTime(editingEvent.startTime || '09:00');
      setEndTime(editingEvent.endTime || '10:00');
      setCalendar(editingEvent.calendar);
      setRepeat(editingEvent.repeat);
      setLocation(editingEvent.location);
      setLinkedNoteId(editingEvent.linkedNoteId);
      setNotesText(editingEvent.notes);
      setCompleted(editingEvent.completed);
    } else {
      setTitle(prefill?.title ?? '');
      setDate(prefill?.date ?? getTodayISO());
      setAllDay(prefill?.allDay ?? false);
      const start = prefill?.startTime || '09:00';
      setStartTime(start);
      setEndTime(prefill?.endTime || minutesToTime(timeToMinutes(start) + 60));
      setCalendar(prefill?.calendar ?? 'personal');
      setRepeat(prefill?.repeat ?? 'none');
      setLocation(prefill?.location ?? '');
      setLinkedNoteId(prefill?.linkedNoteId ?? '');
      setNotesText(prefill?.notes ?? '');
      setCompleted(false);
    }
  }, [open, editingEvent, prefill]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const applyDuration = (minutes: number) => {
    const startMin = timeToMinutes(startTime || '09:00');
    setEndTime(minutesToTime(startMin + minutes));
    setAllDay(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    await onSave(
      {
        title: title.trim(),
        date,
        endDate: '',
        startTime: allDay ? '' : startTime,
        endTime: allDay ? '' : endTime,
        allDay,
        calendar,
        repeat,
        location: location.trim(),
        notes: notesText.trim(),
        linkedNoteId,
        linkedTaskId: editingEvent?.linkedTaskId ?? prefill?.linkedTaskId ?? '',
        completed,
      },
      editingEvent?.id
    );
  };

  const activeNotes = notes.filter((n) => !n.archived);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ger-overlay)] backdrop-blur-xs p-4"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={editingEvent ? pt.calendar.modalEditTitle : pt.calendar.modalCreateTitle}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-6 py-4">
          <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
            {editingEvent ? pt.calendar.modalEditTitle : pt.calendar.modalCreateTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.calendar.fieldTitle}
            </label>
            <input
              type="text"
              required
              maxLength={120}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pt.calendar.fieldTitlePlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-border-strong)]"
            />
          </div>

          {/* Calendar Lane Picker */}
          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.calendar.fieldCalendar}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {CALENDAR_CATEGORIES.map((cat) => {
                const selected = calendar === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCalendar(cat.id)}
                    style={
                      selected
                        ? { backgroundColor: cat.softBg, borderColor: cat.border }
                        : undefined
                    }
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'text-[var(--ger-ink)]'
                        : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{pt.calendar.categories[cat.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Time Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.fieldDate}</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--ger-ink)]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.fieldRepeat}</span>
              </label>
              <select
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as EventRepeat)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)]"
              >
                {(['none', 'daily', 'weekly', 'monthly'] as EventRepeat[]).map((rep) => (
                  <option key={rep} value={rep}>
                    {pt.calendar.repeats[rep]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* All-day + Start/End Time */}
          <div className="space-y-2.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ger-ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--ger-border-strong)] accent-[var(--ger-accent)]"
                />
                <span>{pt.calendar.fieldAllDay}</span>
              </label>

              {!allDay && (
                <div className="flex items-center gap-1">
                  {[30, 60, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => applyDuration(mins)}
                      className="rounded-md border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2 py-1 text-[11px] font-mono tabular-nums text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                    >
                      {mins < 60 ? `${mins}m` : `${mins / 60}h`}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!allDay && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="flex items-center gap-1 text-[11px] text-[var(--ger-muted)] mb-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{pt.calendar.fieldStartTime}</span>
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStartTime(val);
                      if (val && endTime && timeToMinutes(val) >= timeToMinutes(endTime)) {
                        setEndTime(minutesToTime(timeToMinutes(val) + 60));
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--ger-ink)]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-[11px] text-[var(--ger-muted)] mb-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{pt.calendar.fieldEndTime}</span>
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-1.5 text-sm font-mono tabular-nums text-[var(--ger-ink)]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Location & Linked Doc */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.fieldLocation}</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={pt.calendar.fieldLocationPlaceholder}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.fieldLinkedNote}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={linkedNoteId}
                  onChange={(e) => setLinkedNoteId(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)]"
                >
                  <option value="">{pt.calendar.fieldNoLinkedNote}</option>
                  {activeNotes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title || pt.notes.untitled}
                    </option>
                  ))}
                </select>
                {linkedNoteId && onOpenNote ? (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenNote(linkedNoteId);
                      onClose();
                    }}
                    title={pt.calendar.openLinkedNote}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                  >
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.calendar.fieldNotes}
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder={pt.calendar.fieldNotesPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] resize-none"
            />
          </div>

          {/* Completed checkbox on edit */}
          {editingEvent ? (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ger-ink-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--ger-border-strong)] accent-[var(--ger-accent)]"
              />
              <span>{pt.calendar.markDone}</span>
            </label>
          ) : null}

          {/* Footer actions */}
          <div className="flex items-center justify-between gap-3 border-t border-[var(--ger-border)] pt-4">
            {editingEvent && onDelete ? (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await onDelete(editingEvent.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-negative)]/30 px-3 py-2 text-xs font-medium text-[var(--ger-negative)] hover:bg-[var(--ger-negative)]/10 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.deleteEvent}</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-[var(--ger-border)] px-4 py-2 text-xs font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.calendar.saveEvent}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
