import { useCallback, useEffect, useState } from 'react';
import { LanguageCode, ToastItem } from '../types/finance';
import {
  NOTE_TEMPLATES,
  NoteBlock,
  PlannerEvent,
  PlannerEventInput,
  PlannerHabit,
  PlannerHabitInput,
  PlannerNote,
  PlannerNoteInput,
  PlannerTask,
  PlannerTaskInput,
  TaskChecklistItem,
  TaskStatus,
} from '../types/planner';
import { generateSafeId } from '../services/firestoreService';
import {
  deletePlannerEvent,
  deletePlannerHabit,
  deletePlannerNote,
  deletePlannerTask,
  restorePlannerCollections,
  savePlannerEvent,
  savePlannerHabit,
  savePlannerNote,
  savePlannerTask,
  subscribePlannerWorkspace,
  togglePlannerEventCompleted,
  togglePlannerHabitDate,
  togglePlannerNotePinned,
  updatePlannerTaskChecklist,
  updatePlannerTaskStatus,
} from '../services/plannerFirestoreService';
import { getTodayISO } from '../utils/finance';
import {
  exportEventsToICS,
  exportNoteToMarkdown,
  minutesToTime,
  timeToMinutes,
  triggerTextDownload,
} from '../utils/plannerHelpers';
import { getPlannerTranslations } from '../utils/plannerI18n';

interface UsePlannerWorkspaceOptions {
  authReady: boolean;
  uid: string | null;
  language: LanguageCode;
  pushToast: (type: ToastItem['type'], title: string, message?: string) => void;
}

export function usePlannerWorkspace({
  authReady,
  uid,
  language,
  pushToast,
}: UsePlannerWorkspaceOptions) {
  const [events, setEvents] = useState<PlannerEvent[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [notes, setNotes] = useState<PlannerNote[]>([]);
  const [habits, setHabits] = useState<PlannerHabit[]>([]);
  const [loadingPlanner, setLoadingPlanner] = useState(false);

  const pt = getPlannerTranslations(language);

  useEffect(() => {
    if (!authReady || !uid) {
      setEvents([]);
      setTasks([]);
      setNotes([]);
      setHabits([]);
      setLoadingPlanner(false);
      return;
    }

    setLoadingPlanner(true);
    let gotEvents = false;
    let gotTasks = false;
    let gotNotes = false;
    let gotHabits = false;
    const maybeReady = () => {
      if (gotEvents && gotTasks && gotNotes && gotHabits) {
        setLoadingPlanner(false);
      }
    };

    const unsub = subscribePlannerWorkspace(uid, {
      onEvents: (list) => {
        setEvents(list);
        gotEvents = true;
        maybeReady();
      },
      onTasks: (list) => {
        setTasks(list);
        gotTasks = true;
        maybeReady();
      },
      onNotes: (list) => {
        setNotes(list);
        gotNotes = true;
        maybeReady();
      },
      onHabits: (list) => {
        setHabits(list);
        gotHabits = true;
        maybeReady();
      },
      onError: () => {
        setLoadingPlanner(false);
        pushToast('error', pt.toasts.syncError);
      },
    });

    return () => unsub();
  }, [authReady, uid, pushToast, pt.toasts.syncError]);

  const handleSaveEvent = useCallback(
    async (input: PlannerEventInput, existingId?: string): Promise<string | null> => {
      if (!uid) return null;
      try {
        const id = await savePlannerEvent(uid, input, existingId);
        pushToast('success', pt.toasts.eventSaved);
        return id;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return null;
      }
    },
    [uid, pushToast, pt.toasts.eventSaved, pt.toasts.syncError]
  );

  const handleToggleEventCompleted = useCallback(
    async (eventId: string, completed: boolean) => {
      if (!uid) return;
      try {
        await togglePlannerEventCompleted(uid, eventId, completed);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleDeleteEvent = useCallback(
    async (eventId: string) => {
      if (!uid) return;
      try {
        await deletePlannerEvent(uid, eventId);
        pushToast('info', pt.toasts.eventDeleted);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.eventDeleted, pt.toasts.syncError]
  );

  const handleSaveTask = useCallback(
    async (input: PlannerTaskInput, existingId?: string): Promise<string | null> => {
      if (!uid) return null;
      try {
        const id = await savePlannerTask(uid, input, existingId);
        pushToast('success', pt.toasts.taskSaved);
        return id;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return null;
      }
    },
    [uid, pushToast, pt.toasts.taskSaved, pt.toasts.syncError]
  );

  const handleQuickAddTask = useCallback(
    async (title: string, dueDate = ''): Promise<string | null> => {
      if (!uid || !title.trim()) return null;
      return handleSaveTask({
        title: title.trim(),
        description: '',
        status: 'todo',
        priority: 'medium',
        dueDate,
        dueTime: '',
        project: '',
        tags: [],
        checklist: [],
        linkedNoteId: '',
      });
    },
    [uid, handleSaveTask]
  );

  const handleUpdateTaskStatus = useCallback(
    async (taskId: string, status: TaskStatus) => {
      if (!uid) return;
      try {
        await updatePlannerTaskStatus(uid, taskId, status);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleUpdateTaskChecklist = useCallback(
    async (taskId: string, checklist: TaskChecklistItem[]) => {
      if (!uid) return;
      try {
        await updatePlannerTaskChecklist(uid, taskId, checklist);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleDeleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      try {
        await deletePlannerTask(uid, taskId);
        pushToast('info', pt.toasts.taskDeleted);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.taskDeleted, pt.toasts.syncError]
  );

  const handleScheduleTaskOnCalendar = useCallback(
    async (task: PlannerTask): Promise<string | null> => {
      if (!uid) return null;
      const targetDate = task.dueDate || getTodayISO();
      const startTime = task.dueTime || '10:00';
      const endTime = minutesToTime(timeToMinutes(startTime) + 60);
      try {
        const id = await savePlannerEvent(uid, {
          title: task.title,
          date: targetDate,
          endDate: '',
          startTime,
          endTime,
          allDay: false,
          calendar: 'focus',
          repeat: 'none',
          location: task.project || '',
          notes: task.description || '',
          linkedNoteId: task.linkedNoteId || '',
          linkedTaskId: task.id,
          completed: task.status === 'done',
        });
        pushToast('success', pt.tasks.scheduledToast);
        return id;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return null;
      }
    },
    [uid, pushToast, pt.tasks.scheduledToast, pt.toasts.syncError]
  );

  const handleCreateNote = useCallback(
    async (partial?: Partial<PlannerNoteInput>, templateId?: string): Promise<string | null> => {
      if (!uid) return null;
      const tpl = templateId ? NOTE_TEMPLATES.find((t) => t.id === templateId) : undefined;
      const tplBlocks: NoteBlock[] | undefined = tpl
        ? (language === 'mn' ? tpl.blocksMn : tpl.blocksEn).map((b) => ({
            id: generateSafeId('blk'),
            type: b.type,
            content: b.content,
            checked: Boolean(b.checked),
          }))
        : undefined;

      const input: PlannerNoteInput = {
        title:
          partial?.title ??
          (tpl ? (language === 'mn' ? tpl.titleMn : tpl.titleEn) : pt.notes.untitled),
        icon: partial?.icon ?? tpl?.icon ?? 'file-text',
        folder: partial?.folder ?? tpl?.folder ?? 'general',
        parentId: partial?.parentId ?? '',
        pinned: partial?.pinned ?? false,
        archived: partial?.archived ?? false,
        tags: partial?.tags ?? tpl?.tags ?? [],
        linkedDate: partial?.linkedDate ?? '',
        blocks: partial?.blocks ??
          tplBlocks ?? [{ id: generateSafeId('blk'), type: 'paragraph', content: '', checked: false }],
      };

      try {
        const id = await savePlannerNote(uid, input);
        pushToast('success', pt.toasts.noteCreated);
        return id;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return null;
      }
    },
    [uid, language, pushToast, pt.notes.untitled, pt.toasts.noteCreated, pt.toasts.syncError]
  );

  const handleSaveNote = useCallback(
    async (noteId: string, input: PlannerNoteInput): Promise<boolean> => {
      if (!uid) return false;
      try {
        await savePlannerNote(uid, input, noteId);
        return true;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return false;
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleToggleNotePinned = useCallback(
    async (noteId: string, pinned: boolean) => {
      if (!uid) return;
      try {
        await togglePlannerNotePinned(uid, noteId, pinned);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleDeleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      try {
        await deletePlannerNote(uid, noteId);
        pushToast('info', pt.toasts.noteDeleted);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.noteDeleted, pt.toasts.syncError]
  );

  const handleExportICS = useCallback(() => {
    const ics = exportEventsToICS(events);
    triggerTextDownload(`ger-calendar-${getTodayISO()}.ics`, ics, 'text/calendar;charset=utf-8');
    pushToast('success', pt.toasts.icsExported);
  }, [events, pushToast, pt.toasts.icsExported]);

  const handleExportNoteMarkdown = useCallback(
    (note: PlannerNote) => {
      const md = exportNoteToMarkdown(note);
      const slug = (note.title || 'untitled')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      triggerTextDownload(`${slug || 'note'}.md`, md, 'text/markdown;charset=utf-8');
      pushToast('success', pt.toasts.mdExported);
    },
    [pushToast, pt.toasts.mdExported]
  );

  const handleSaveHabit = useCallback(
    async (input: PlannerHabitInput, existingId?: string): Promise<string | null> => {
      if (!uid) return null;
      try {
        const id = await savePlannerHabit(uid, input, existingId);
        pushToast('success', pt.toasts.habitSaved);
        return id;
      } catch {
        pushToast('error', pt.toasts.syncError);
        return null;
      }
    },
    [uid, pushToast, pt.toasts.habitSaved, pt.toasts.syncError]
  );

  const handleToggleHabitDate = useCallback(
    async (habit: PlannerHabit, dateISO: string) => {
      if (!uid) return;
      try {
        await togglePlannerHabitDate(uid, habit.id, habit.completedDates, dateISO);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.syncError]
  );

  const handleDeleteHabit = useCallback(
    async (habitId: string) => {
      if (!uid) return;
      try {
        await deletePlannerHabit(uid, habitId);
        pushToast('info', pt.toasts.habitDeleted);
      } catch {
        pushToast('error', pt.toasts.syncError);
      }
    },
    [uid, pushToast, pt.toasts.habitDeleted, pt.toasts.syncError]
  );

  const handleRestorePlannerData = useCallback(
    async (data: {
      plannerEvents?: Array<Omit<PlannerEvent, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
      plannerTasks?: Array<Omit<PlannerTask, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
      plannerNotes?: Array<Omit<PlannerNote, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
      plannerHabits?: Array<Omit<PlannerHabit, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
    }) => {
      if (!uid) return;
      await restorePlannerCollections(uid, data);
    },
    [uid]
  );

  return {
    events,
    tasks,
    notes,
    habits,
    loadingPlanner,
    handleSaveEvent,
    handleToggleEventCompleted,
    handleDeleteEvent,
    handleSaveTask,
    handleQuickAddTask,
    handleUpdateTaskStatus,
    handleUpdateTaskChecklist,
    handleDeleteTask,
    handleScheduleTaskOnCalendar,
    handleCreateNote,
    handleSaveNote,
    handleToggleNotePinned,
    handleDeleteNote,
    handleSaveHabit,
    handleToggleHabitDate,
    handleDeleteHabit,
    handleRestorePlannerData,
    handleExportICS,
    handleExportNoteMarkdown,
  };
}
