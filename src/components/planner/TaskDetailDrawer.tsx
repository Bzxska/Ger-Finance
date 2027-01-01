import { FormEvent, useEffect, useState } from 'react';
import { CalendarPlus, Check, Clock, FileText, Trash2, X } from 'lucide-react';
import { LanguageCode } from '../../types/finance';
import {
  PlannerNote,
  PlannerTask,
  PlannerTaskInput,
  TaskChecklistItem,
  TaskPriority,
  TaskStatus,
} from '../../types/planner';
import { generateSafeId } from '../../services/firestoreService';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface TaskDetailDrawerProps {
  open: boolean;
  editingTask: PlannerTask | null;
  initialStatus?: TaskStatus;
  initialProject?: string;
  notes: PlannerNote[];
  language: LanguageCode;
  onSaveTask: (input: PlannerTaskInput, existingId?: string) => Promise<string | null>;
  onUpdateTaskChecklist: (taskId: string, checklist: TaskChecklistItem[]) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onScheduleTaskOnCalendar?: (task: PlannerTask) => Promise<string | null>;
  onOpenNote?: (noteId: string) => void;
  onClose: () => void;
}

const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done'];

export function TaskDetailDrawer({
  open,
  editingTask,
  initialStatus = 'todo',
  initialProject = '',
  notes,
  language,
  onSaveTask,
  onUpdateTaskChecklist,
  onDeleteTask,
  onScheduleTaskOnCalendar,
  onOpenNote,
  onClose,
}: TaskDetailDrawerProps) {
  const pt = getPlannerTranslations(language);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [project, setProject] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [checklist, setChecklist] = useState<TaskChecklistItem[]>([]);
  const [newSubtaskText, setNewSubtaskText] = useState('');
  const [linkedNoteId, setLinkedNoteId] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setStatus(editingTask.status);
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime);
      setProject(editingTask.project);
      setTagsRaw(editingTask.tags.join(', '));
      setChecklist(editingTask.checklist);
      setNewSubtaskText('');
      setLinkedNoteId(editingTask.linkedNoteId);
    } else {
      setTitle('');
      setDescription('');
      setStatus(initialStatus);
      setPriority('medium');
      setDueDate('');
      setDueTime('');
      setProject(initialProject);
      setTagsRaw('');
      setChecklist([]);
      setNewSubtaskText('');
      setLinkedNoteId('');
    }
  }, [open, editingTask, initialStatus, initialProject]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const activeNotes = notes.filter((n) => !n.archived);

  const handleAddSubtask = () => {
    if (!newSubtaskText.trim() || checklist.length >= 20) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateSafeId('chk'), text: newSubtaskText.trim().slice(0, 200), done: false },
    ]);
    setNewSubtaskText('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const parsedTags = tagsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onSaveTask(
        {
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          dueDate,
          dueTime,
          project: project.trim(),
          tags: parsedTags,
          checklist,
          linkedNoteId,
          order: editingTask?.order,
        },
        editingTask?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[var(--ger-overlay)] backdrop-blur-xs"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={editingTask ? pt.tasks.drawerEdit : pt.tasks.drawerCreate}
    >
      <div
        className="w-full max-w-lg h-full border-l border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-6 py-4 gap-2">
          <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] truncate">
            {editingTask ? pt.tasks.drawerEdit : pt.tasks.drawerCreate}
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            {editingTask && onScheduleTaskOnCalendar ? (
              <button
                type="button"
                onClick={() => void onScheduleTaskOnCalendar(editingTask)}
                title={pt.tasks.scheduleOnCalendar}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
                <span className="hidden sm:inline">{pt.tasks.scheduleOnCalendar}</span>
              </button>
            ) : null}
            {editingTask?.linkedNoteId && onOpenNote ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNote(editingTask.linkedNoteId);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Doc</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.tasks.fieldTitle}
            </label>
            <input
              type="text"
              required
              maxLength={160}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-sm text-[var(--ger-ink)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {pt.tasks.fieldStatus}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)]"
              >
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {pt.tasks.status[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {pt.tasks.fieldPriority}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)]"
              >
                {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((pr) => (
                  <option key={pr} value={pr}>
                    {pt.tasks.priority[pr]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {pt.tasks.fieldDueDate}
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--ger-ink)]"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>{pt.tasks.fieldDueTime}</span>
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--ger-ink)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {pt.tasks.fieldProject}
              </label>
              <input
                type="text"
                maxLength={60}
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder={pt.tasks.fieldProjectPlaceholder}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {pt.tasks.fieldLinkedNote}
              </label>
              <select
                value={linkedNoteId}
                onChange={(e) => setLinkedNoteId(e.target.value)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)]"
              >
                <option value="">{pt.calendar.fieldNoLinkedNote}</option>
                {activeNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || pt.notes.untitled}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.tasks.fieldTags}
            </label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder={pt.tasks.fieldTagsPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
              {pt.tasks.fieldDesc}
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={pt.tasks.fieldDescPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] resize-none"
            />
          </div>

          {/* Subtasks Checklist */}
          <div className="space-y-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[var(--ger-ink-secondary)]">
                {pt.tasks.fieldChecklist}
              </label>
              <span className="font-mono text-[11px] tabular-nums text-[var(--ger-muted)]">
                {checklist.filter((c) => c.done).length}/{checklist.length}
              </span>
            </div>

            <div className="space-y-1.5">
              {checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={(e) => {
                      const next = checklist.map((c) =>
                        c.id === item.id ? { ...c, done: e.target.checked } : c
                      );
                      setChecklist(next);
                      if (editingTask) {
                        void onUpdateTaskChecklist(editingTask.id, next);
                      }
                    }}
                    className="h-4 w-4 rounded accent-[var(--ger-accent)]"
                  />
                  <span
                    className={`flex-1 text-xs text-[var(--ger-ink)] ${
                      item.done ? 'line-through opacity-55' : ''
                    }`}
                  >
                    {item.text}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setChecklist((prev) => prev.filter((c) => c.id !== item.id))
                    }
                    className="p-1 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                maxLength={200}
                value={newSubtaskText}
                onChange={(e) => setNewSubtaskText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
                placeholder={pt.tasks.addSubtaskPlaceholder}
                className="flex-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2.5 py-1.5 text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
              />
              <button
                type="button"
                onClick={handleAddSubtask}
                disabled={!newSubtaskText.trim()}
                className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--ger-border)] pt-4">
            {editingTask ? (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await onDeleteTask(editingTask.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ger-negative)]/30 px-3 py-2 text-xs font-medium text-[var(--ger-negative)] hover:bg-[var(--ger-negative)]/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.tasks.deleteTask}</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="rounded-xl border border-[var(--ger-border)] px-4 py-2 text-xs font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
              >
                {language === 'mn' ? 'Болих' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-50 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{pt.tasks.saveTask}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
