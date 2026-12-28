import { FormEvent, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Kanban,
  ListChecks,
  Plus,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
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
import { getTodayISO } from '../../utils/finance';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface TasksViewProps {
  tasks: PlannerTask[];
  notes: PlannerNote[];
  language: LanguageCode;
  onSaveTask: (input: PlannerTaskInput, existingId?: string) => Promise<string | null>;
  onQuickAddTask: (title: string, dueDate?: string) => Promise<string | null>;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
  onUpdateTaskChecklist: (taskId: string, checklist: TaskChecklistItem[]) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onScheduleTaskOnCalendar: (task: PlannerTask) => Promise<string | null>;
  onOpenNote: (noteId: string) => void;
}

type TasksDisplayMode = 'board' | 'table' | 'list';

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: '#94A3B8',
  medium: '#38BDF8',
  high: '#FBBF24',
  urgent: '#FB7185',
};

const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'done'];

export function TasksView({
  tasks,
  notes,
  language,
  onSaveTask,
  onQuickAddTask,
  onUpdateTaskStatus,
  onUpdateTaskChecklist,
  onDeleteTask,
  onScheduleTaskOnCalendar,
  onOpenNote,
}: TasksViewProps) {
  const pt = getPlannerTranslations(language);
  const todayISO = getTodayISO();

  const [displayMode, setDisplayMode] = useState<TasksDisplayMode>('board');
  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [quickTitle, setQuickTitle] = useState('');
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PlannerTask | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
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

  const openCreateDrawer = (initialStatus: TaskStatus = 'todo') => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setStatus(initialStatus);
    setPriority('medium');
    setDueDate('');
    setDueTime('');
    setProject(projectFilter !== 'all' ? projectFilter : '');
    setTagsRaw('');
    setChecklist([]);
    setNewSubtaskText('');
    setLinkedNoteId('');
    setDrawerOpen(true);
  };

  const openEditDrawer = (task: PlannerTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setDueTime(task.dueTime);
    setProject(task.project);
    setTagsRaw(task.tags.join(', '));
    setChecklist(task.checklist);
    setNewSubtaskText('');
    setLinkedNoteId(task.linkedNoteId);
    setDrawerOpen(true);
  };

  const projects = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.project.trim()) set.add(t.project.trim());
    }
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (projectFilter !== 'all' && (t.project.trim() || '') !== projectFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.project} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, search, projectFilter, priorityFilter]);

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const text = quickTitle.trim();
    setQuickTitle('');
    await onQuickAddTask(text);
  };

  const handleDrawerSubmit = async (e: FormEvent) => {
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
      setDrawerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubtask = () => {
    if (!newSubtaskText.trim() || checklist.length >= 20) return;
    setChecklist((prev) => [
      ...prev,
      { id: generateSafeId('chk'), text: newSubtaskText.trim().slice(0, 200), done: false },
    ]);
    setNewSubtaskText('');
  };

  const toggleTaskDoneInline = (task: PlannerTask) => {
    const next: TaskStatus = task.status === 'done' ? 'todo' : 'done';
    onUpdateTaskStatus(task.id, next);
  };

  const listGroups = useMemo(() => {
    const overdue: PlannerTask[] = [];
    const today: PlannerTask[] = [];
    const upcoming: PlannerTask[] = [];
    const noDate: PlannerTask[] = [];
    const completed: PlannerTask[] = [];

    for (const t of filteredTasks) {
      if (t.status === 'done') {
        completed.push(t);
      } else if (!t.dueDate) {
        noDate.push(t);
      } else if (t.dueDate < todayISO) {
        overdue.push(t);
      } else if (t.dueDate === todayISO) {
        today.push(t);
      } else {
        upcoming.push(t);
      }
    }

    return [
      { key: 'overdue', label: pt.tasks.groupOverdue, items: overdue, accent: 'var(--ger-negative)' },
      { key: 'today', label: pt.tasks.groupToday, items: today, accent: 'var(--ger-accent)' },
      { key: 'upcoming', label: pt.tasks.groupUpcoming, items: upcoming, accent: 'var(--ger-ink)' },
      { key: 'nodate', label: pt.tasks.groupNoDate, items: noDate, accent: 'var(--ger-muted)' },
      { key: 'done', label: pt.tasks.groupCompleted, items: completed, accent: 'var(--ger-positive)' },
    ].filter((g) => g.items.length > 0);
  }, [filteredTasks, todayISO, pt.tasks]);

  const activeNotes = notes.filter((n) => !n.archived);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ger-ink)]">
            {pt.tasks.title}
          </h1>
          <p className="text-sm text-[var(--ger-muted)]">{pt.tasks.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Tasks view switcher"
            className="flex items-center gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
          >
            {(
              [
                { id: 'board', label: pt.tasks.viewBoard, icon: Kanban },
                { id: 'table', label: pt.tasks.viewTable, icon: Table2 },
                { id: 'list', label: pt.tasks.viewList, icon: ListChecks },
              ] as const
            ).map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setDisplayMode(v.id)}
                  aria-pressed={displayMode === v.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    displayMode === v.id
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => openCreateDrawer('todo')}
            style={{ boxShadow: 'var(--ger-btn-shadow)' }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{pt.tasks.newTaskBtn}</span>
          </button>
        </div>
      </div>

      {/* Quick-add & Filters Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-3.5">
        <form onSubmit={handleQuickSubmit} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={160}
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder={pt.tasks.quickAddPlaceholder}
            className="flex-1 min-w-0 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-segment-active)] px-3.5 py-2 text-xs font-semibold text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none sm:w-48">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ger-subtle)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pt.tasks.searchPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] pl-8 pr-3 py-2 text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label={pt.tasks.colProject}
            className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)]"
          >
            <option value="all">{pt.tasks.allProjects}</option>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label={pt.tasks.colPriority}
            className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)]"
          >
            <option value="all">{pt.tasks.allPriorities}</option>
            {(['urgent', 'high', 'medium', 'low'] as TaskPriority[]).map((pr) => (
              <option key={pr} value={pr}>
                {pt.tasks.priority[pr]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content Views */}
      {tasks.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-12 text-center space-y-3">
          <p className="text-sm text-[var(--ger-muted)]">{pt.tasks.emptyAll}</p>
          <button
            type="button"
            onClick={() => openCreateDrawer('todo')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{pt.tasks.newTaskBtn}</span>
          </button>
        </div>
      ) : displayMode === 'board' ? (
        /* Kanban Board */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          {STATUS_ORDER.map((colStatus) => {
            const colTasks = filteredTasks.filter((t) => t.status === colStatus);
            const isOver = dragOverCol === colStatus;
            return (
              <div
                key={colStatus}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(colStatus);
                }}
                onDragLeave={() => setDragOverCol((prev) => (prev === colStatus ? null : prev))}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  const droppedId = e.dataTransfer.getData('text/plain') || draggingTaskId;
                  if (droppedId) {
                    onUpdateTaskStatus(droppedId, colStatus);
                  }
                  setDraggingTaskId(null);
                }}
                className={`rounded-2xl border p-3.5 space-y-3 min-h-[320px] transition-colors ${
                  isOver
                    ? 'border-[var(--ger-accent)] bg-[var(--ger-accent-soft)]'
                    : 'border-[var(--ger-border)] bg-[var(--ger-surface)]'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-[var(--ger-ink)]">
                      {pt.tasks.status[colStatus]}
                    </h2>
                    <span className="font-mono text-xs tabular-nums text-[var(--ger-muted)]">
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateDrawer(colStatus)}
                    aria-label={pt.tasks.newTaskBtn}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {colTasks.length === 0 ? (
                  <p className="px-1 py-8 text-center text-xs text-[var(--ger-subtle)]">
                    {pt.tasks.emptyColumn}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {colTasks.map((task) => {
                      const doneCount = task.checklist.filter((c) => c.done).length;
                      const isOverdue = Boolean(
                        task.dueDate && task.dueDate < todayISO && task.status !== 'done'
                      );
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingTaskId(task.id);
                            e.dataTransfer.setData('text/plain', task.id);
                          }}
                          onDragEnd={() => {
                            setDraggingTaskId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => openEditDrawer(task)}
                          className="group rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3.5 space-y-2 hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleTaskDoneInline(task);
                                }}
                                aria-label="Toggle task status"
                                className="mt-0.5 shrink-0 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                              >
                                {task.status === 'done' ? (
                                  <CheckCircle2 className="h-4 w-4 text-[var(--ger-positive)]" />
                                ) : (
                                  <Circle className="h-4 w-4" />
                                )}
                              </button>
                              <p
                                className={`text-sm font-medium text-[var(--ger-ink)] leading-snug ${
                                  task.status === 'done' ? 'line-through opacity-60' : ''
                                }`}
                              >
                                {task.title}
                              </p>
                            </div>
                          </div>

                          {/* Clean unboxed metadata row */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ger-muted)] pl-6">
                            <span
                              className="font-medium"
                              style={{ color: PRIORITY_COLORS[task.priority] }}
                            >
                              {pt.tasks.priority[task.priority]}
                            </span>
                            {task.project ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[120px]">{task.project}</span>
                              </>
                            ) : null}
                            {task.dueDate ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-mono tabular-nums ${
                                    isOverdue ? 'text-[var(--ger-negative)] font-medium' : ''
                                  }`}
                                >
                                  {task.dueDate}
                                  {task.dueTime ? ` ${task.dueTime}` : ''}
                                </span>
                              </>
                            ) : null}
                            {task.checklist.length > 0 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {doneCount}/{task.checklist.length}
                                </span>
                              </>
                            ) : null}
                          </div>

                          {/* Quick actions on hover */}
                          <div className="flex items-center justify-between gap-2 pl-6 pt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onScheduleTaskOnCalendar(task);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{pt.tasks.scheduleOnCalendar}</span>
                            </button>

                            {task.linkedNoteId ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenNote(task.linkedNoteId);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                              >
                                <FileText className="h-3 w-3" aria-hidden="true" />
                                <span>Doc</span>
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : displayMode === 'table' ? (
        /* Notion Database Table View */
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-muted)]">
                <th className="px-4 py-3">{pt.tasks.colTask}</th>
                <th className="px-3 py-3 w-36">{pt.tasks.colStatus}</th>
                <th className="px-3 py-3 w-28">{pt.tasks.colPriority}</th>
                <th className="px-3 py-3 w-36">{pt.tasks.colProject}</th>
                <th className="px-3 py-3 w-32">{pt.tasks.colDue}</th>
                <th className="px-3 py-3 w-24 text-right">{pt.tasks.colSubtasks}</th>
                <th className="px-3 py-3 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ger-border)] text-sm">
              {filteredTasks.map((task) => {
                const doneCount = task.checklist.filter((c) => c.done).length;
                const isOverdue = Boolean(
                  task.dueDate && task.dueDate < todayISO && task.status !== 'done'
                );
                return (
                  <tr
                    key={task.id}
                    onClick={() => openEditDrawer(task)}
                    className="hover:bg-[var(--ger-hover)]/60 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTaskDoneInline(task);
                          }}
                          className="shrink-0 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                        >
                          {task.status === 'done' ? (
                            <CheckCircle2 className="h-4 w-4 text-[var(--ger-positive)]" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <span
                          className={`font-medium text-[var(--ger-ink)] truncate ${
                            task.status === 'done' ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={task.status}
                        onChange={(e) =>
                          onUpdateTaskStatus(task.id, e.target.value as TaskStatus)
                        }
                        className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2 py-1 text-xs text-[var(--ger-ink)]"
                      >
                        {STATUS_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {pt.tasks.status[st]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-xs font-medium">
                      <span style={{ color: PRIORITY_COLORS[task.priority] }}>
                        {pt.tasks.priority[task.priority]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-[var(--ger-muted)] truncate">
                      {task.project || pt.tasks.noProject}
                    </td>
                    <td
                      className={`px-3 py-2.5 font-mono text-xs tabular-nums ${
                        isOverdue ? 'text-[var(--ger-negative)] font-medium' : 'text-[var(--ger-muted)]'
                      }`}
                    >
                      {task.dueDate || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--ger-muted)]">
                      {task.checklist.length > 0 ? `${doneCount}/${task.checklist.length}` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onScheduleTaskOnCalendar(task)}
                        title={pt.tasks.scheduleOnCalendar}
                        className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Grouped List View */
        <div className="space-y-4">
          {listGroups.map((group) => (
            <section
              key={group.key}
              className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2.5">
                <h2 className="text-xs font-semibold" style={{ color: group.accent }}>
                  {group.label}
                </h2>
                <span className="font-mono text-xs tabular-nums text-[var(--ger-muted)]">
                  {group.items.length}
                </span>
              </div>
              <div className="divide-y divide-[var(--ger-border)]">
                {group.items.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => openEditDrawer(task)}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--ger-hover)]/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTaskDoneInline(task);
                        }}
                        className="shrink-0 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                      >
                        {task.status === 'done' ? (
                          <CheckCircle2 className="h-4 w-4 text-[var(--ger-positive)]" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium text-[var(--ger-ink)] truncate ${
                            task.status === 'done' ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[var(--ger-muted)]">
                          <span style={{ color: PRIORITY_COLORS[task.priority] }}>
                            {pt.tasks.priority[task.priority]}
                          </span>
                          <span>·</span>
                          <span>{pt.tasks.status[task.status]}</span>
                          {task.project ? (
                            <>
                              <span>·</span>
                              <span>{task.project}</span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {task.dueDate ? (
                        <span className="font-mono text-xs tabular-nums text-[var(--ger-muted)]">
                          {task.dueDate}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onScheduleTaskOnCalendar(task);
                        }}
                        title={pt.tasks.scheduleOnCalendar}
                        className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Task Detail / Edit Modal Drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[var(--ger-overlay)] backdrop-blur-xs"
          onClick={() => !saving && setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingTask ? pt.tasks.drawerEdit : pt.tasks.drawerCreate}
        >
          <div
            className="w-full max-w-lg h-full border-l border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-6 py-4">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                {editingTask ? pt.tasks.drawerEdit : pt.tasks.drawerCreate}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                disabled={saving}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleDrawerSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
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
                            onUpdateTaskChecklist(editingTask.id, next);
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
                      setDrawerOpen(false);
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
                    onClick={() => setDrawerOpen(false)}
                    disabled={saving}
                    className="rounded-xl border border-[var(--ger-border)] px-4 py-2 text-xs font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] cursor-pointer"
                  >
                    Cancel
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
      ) : null}
    </div>
  );
}
