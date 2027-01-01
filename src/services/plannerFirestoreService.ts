import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  CalendarCategory,
  EventRepeat,
  NoteBlock,
  NoteBlockType,
  NoteFolder,
  PlannerEvent,
  PlannerEventInput,
  PlannerHabit,
  PlannerHabitInput,
  PlannerNote,
  PlannerNoteInput,
  PlannerTask,
  PlannerTaskInput,
  TaskChecklistItem,
  TaskPriority,
  TaskStatus,
} from '../types/planner';
import { generateSafeId, handleFirestoreError, OperationType } from './firestoreService';

const VALID_CALENDARS = new Set<CalendarCategory>([
  'personal',
  'work',
  'focus',
  'health',
  'finance',
  'social',
]);
const VALID_REPEATS = new Set<EventRepeat>(['none', 'daily', 'weekly', 'monthly']);
const VALID_TASK_STATUS = new Set<TaskStatus>(['todo', 'in_progress', 'done']);
const VALID_TASK_PRIORITY = new Set<TaskPriority>(['low', 'medium', 'high', 'urgent']);
const VALID_NOTE_FOLDERS = new Set<NoteFolder>([
  'general',
  'projects',
  'meetings',
  'journal',
  'finance',
  'wiki',
]);
const VALID_BLOCK_TYPES = new Set<NoteBlockType>([
  'paragraph',
  'h1',
  'h2',
  'h3',
  'todo',
  'bullet',
  'numbered',
  'callout',
  'quote',
  'code',
  'divider',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function toMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  return undefined;
}

function sanitizeSafeId(val: string | undefined): string {
  const trimmed = (val ?? '').trim().slice(0, 128);
  return trimmed && SAFE_ID_RE.test(trimmed) ? trimmed : '';
}

function sanitizeOptionalDate(val: string | undefined): string {
  const trimmed = (val ?? '').trim();
  return ISO_DATE_RE.test(trimmed) ? trimmed : '';
}

function sanitizeTime(val: string | undefined): string {
  const trimmed = (val ?? '').trim();
  return TIME_RE.test(trimmed) ? trimmed : '';
}

function sanitizeTags(tags: string[] | undefined): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = String(raw ?? '').trim().slice(0, 32);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 8) break;
  }
  return out;
}

function sanitizeChecklist(items: TaskChecklistItem[] | undefined): TaskChecklistItem[] {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 20).map((item, idx) => ({
    id: sanitizeSafeId(item?.id) || `chk_${idx + 1}`,
    text: String(item?.text ?? '').trim().slice(0, 200),
    done: Boolean(item?.done),
  }));
}

function sanitizeBlocks(blocks: NoteBlock[] | undefined): NoteBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return [{ id: generateSafeId('blk'), type: 'paragraph', content: '', checked: false }];
  }
  return blocks.slice(0, 120).map((block, idx) => {
    const type: NoteBlockType = VALID_BLOCK_TYPES.has(block?.type) ? block.type : 'paragraph';
    return {
      id: sanitizeSafeId(block?.id) || `blk_${idx + 1}`,
      type,
      content: String(block?.content ?? '').slice(0, 4000),
      checked: Boolean(block?.checked),
    };
  });
}

function sanitizeCompletedDates(dates: string[] | undefined): string[] {
  if (!Array.isArray(dates)) return [];
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const d of dates) {
    const clean = String(d ?? '').trim();
    if (!ISO_DATE_RE.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    valid.push(clean);
  }
  valid.sort((a, b) => b.localeCompare(a));
  return valid.slice(0, 90);
}

export interface PlannerSnapshotHandlers {
  onEvents: (events: PlannerEvent[]) => void;
  onTasks: (tasks: PlannerTask[]) => void;
  onNotes: (notes: PlannerNote[]) => void;
  onHabits: (habits: PlannerHabit[]) => void;
  onError?: (err: Error) => void;
}

export function subscribePlannerWorkspace(
  uid: string,
  handlers: PlannerSnapshotHandlers
): Unsubscribe {
  const eventsPath = `users/${uid}/plannerEvents`;
  const tasksPath = `users/${uid}/plannerTasks`;
  const notesPath = `users/${uid}/plannerNotes`;
  const habitsPath = `users/${uid}/plannerHabits`;

  const unsubEvents = onSnapshot(
    query(collection(db, 'users', uid, 'plannerEvents'), limit(300)),
    (snap) => {
      const items: PlannerEvent[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid ?? uid),
          title: String(data.title ?? ''),
          date: String(data.date ?? ''),
          endDate: String(data.endDate ?? ''),
          startTime: String(data.startTime ?? ''),
          endTime: String(data.endTime ?? ''),
          allDay: Boolean(data.allDay),
          calendar: VALID_CALENDARS.has(data.calendar) ? data.calendar : 'personal',
          repeat: VALID_REPEATS.has(data.repeat) ? data.repeat : 'none',
          location: String(data.location ?? ''),
          notes: String(data.notes ?? ''),
          linkedNoteId: String(data.linkedNoteId ?? ''),
          linkedTaskId: String(data.linkedTaskId ?? ''),
          completed: Boolean(data.completed),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
        return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      });
      handlers.onEvents(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, eventsPath);
      } catch (wrapped) {
        handlers.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubTasks = onSnapshot(
    query(collection(db, 'users', uid, 'plannerTasks'), limit(300)),
    (snap) => {
      const items: PlannerTask[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid ?? uid),
          title: String(data.title ?? ''),
          description: String(data.description ?? ''),
          status: VALID_TASK_STATUS.has(data.status) ? data.status : 'todo',
          priority: VALID_TASK_PRIORITY.has(data.priority) ? data.priority : 'medium',
          dueDate: String(data.dueDate ?? ''),
          dueTime: String(data.dueTime ?? ''),
          project: String(data.project ?? ''),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          checklist: Array.isArray(data.checklist)
            ? data.checklist.map((c: Record<string, unknown>, idx: number) => ({
                id: String(c?.id ?? `chk_${idx + 1}`),
                text: String(c?.text ?? ''),
                done: Boolean(c?.done),
              }))
            : [],
          linkedNoteId: String(data.linkedNoteId ?? ''),
          order: typeof data.order === 'number' ? data.order : 0,
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => (a.order - b.order) || ((b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)));
      handlers.onTasks(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, tasksPath);
      } catch (wrapped) {
        handlers.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubNotes = onSnapshot(
    query(collection(db, 'users', uid, 'plannerNotes'), limit(200)),
    (snap) => {
      const items: PlannerNote[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: String(data.uid ?? uid),
          title: String(data.title ?? 'Untitled'),
          icon: String(data.icon ?? 'file-text'),
          folder: VALID_NOTE_FOLDERS.has(data.folder) ? data.folder : 'general',
          parentId: String(data.parentId ?? ''),
          pinned: Boolean(data.pinned),
          archived: Boolean(data.archived),
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          linkedDate: String(data.linkedDate ?? ''),
          blocks: Array.isArray(data.blocks)
            ? data.blocks.map((b: Record<string, unknown>, idx: number) => ({
                id: String(b?.id ?? `blk_${idx + 1}`),
                type: VALID_BLOCK_TYPES.has(b?.type as NoteBlockType)
                  ? (b.type as NoteBlockType)
                  : 'paragraph',
                content: String(b?.content ?? ''),
                checked: Boolean(b?.checked),
              }))
            : [],
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0);
      });
      handlers.onNotes(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, notesPath);
      } catch (wrapped) {
        handlers.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  const unsubHabits = onSnapshot(
    query(collection(db, 'users', uid, 'plannerHabits'), limit(60)),
    (snap) => {
      const items: PlannerHabit[] = snap.docs.map((d) => {
        const data = d.data();
        const targetRaw = typeof data.targetDaysPerWeek === 'number' ? Math.round(data.targetDaysPerWeek) : 7;
        return {
          id: d.id,
          uid: String(data.uid ?? uid),
          title: String(data.title ?? ''),
          color: String(data.color ?? '#C8294A'),
          targetDaysPerWeek: Math.min(7, Math.max(1, targetRaw)),
          completedDates: sanitizeCompletedDates(Array.isArray(data.completedDates) ? data.completedDates.map(String) : []),
          archived: Boolean(data.archived),
          order: typeof data.order === 'number' ? data.order : 0,
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      items.sort((a, b) => (a.order - b.order) || ((a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)));
      handlers.onHabits(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, habitsPath);
      } catch (wrapped) {
        handlers.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  return () => {
    unsubEvents();
    unsubTasks();
    unsubNotes();
    unsubHabits();
  };
}

// --- Events CRUD ---

export async function savePlannerEvent(
  uid: string,
  input: PlannerEventInput,
  existingId?: string
): Promise<string> {
  const id = existingId && SAFE_ID_RE.test(existingId) ? existingId : generateSafeId('evt');
  const path = `users/${uid}/plannerEvents/${id}`;
  const cleanTitle = input.title.trim().slice(0, 120) || 'Untitled Event';
  const cleanDate = ISO_DATE_RE.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  const allDay = Boolean(input.allDay);

  const payload = {
    title: cleanTitle,
    date: cleanDate,
    endDate: sanitizeOptionalDate(input.endDate),
    startTime: allDay ? '' : sanitizeTime(input.startTime) || '09:00',
    endTime: allDay ? '' : sanitizeTime(input.endTime) || '10:00',
    allDay,
    calendar: VALID_CALENDARS.has(input.calendar) ? input.calendar : 'personal',
    repeat: VALID_REPEATS.has(input.repeat) ? input.repeat : 'none',
    location: (input.location ?? '').trim().slice(0, 120),
    notes: (input.notes ?? '').trim().slice(0, 1000),
    linkedNoteId: sanitizeSafeId(input.linkedNoteId),
    linkedTaskId: sanitizeSafeId(input.linkedTaskId),
    completed: Boolean(input.completed),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', uid, 'plannerEvents', id);
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePlannerEventCompleted(
  uid: string,
  eventId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/plannerEvents/${eventId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'plannerEvents', eventId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlannerEvent(uid: string, eventId: string): Promise<void> {
  const path = `users/${uid}/plannerEvents/${eventId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plannerEvents', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Tasks CRUD ---

export async function savePlannerTask(
  uid: string,
  input: PlannerTaskInput,
  existingId?: string
): Promise<string> {
  const id = existingId && SAFE_ID_RE.test(existingId) ? existingId : generateSafeId('tsk');
  const path = `users/${uid}/plannerTasks/${id}`;
  const cleanTitle = input.title.trim().slice(0, 160) || 'Untitled Task';

  const payload = {
    title: cleanTitle,
    description: (input.description ?? '').trim().slice(0, 1000),
    status: VALID_TASK_STATUS.has(input.status) ? input.status : 'todo',
    priority: VALID_TASK_PRIORITY.has(input.priority) ? input.priority : 'medium',
    dueDate: sanitizeOptionalDate(input.dueDate),
    dueTime: sanitizeTime(input.dueTime),
    project: (input.project ?? '').trim().slice(0, 60),
    tags: sanitizeTags(input.tags),
    checklist: sanitizeChecklist(input.checklist),
    linkedNoteId: sanitizeSafeId(input.linkedNoteId),
    order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : Date.now() % 100000000,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', uid, 'plannerTasks', id);
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updatePlannerTaskStatus(
  uid: string,
  taskId: string,
  status: TaskStatus
): Promise<void> {
  const path = `users/${uid}/plannerTasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'plannerTasks', taskId), {
      status: VALID_TASK_STATUS.has(status) ? status : 'todo',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePlannerTaskChecklist(
  uid: string,
  taskId: string,
  checklist: TaskChecklistItem[]
): Promise<void> {
  const path = `users/${uid}/plannerTasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'plannerTasks', taskId), {
      checklist: sanitizeChecklist(checklist),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlannerTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/plannerTasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plannerTasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Notes CRUD ---

export async function savePlannerNote(
  uid: string,
  input: PlannerNoteInput,
  existingId?: string
): Promise<string> {
  const id = existingId && SAFE_ID_RE.test(existingId) ? existingId : generateSafeId('not');
  const path = `users/${uid}/plannerNotes/${id}`;
  const cleanTitle = input.title.trim().slice(0, 140) || 'Untitled';

  const payload = {
    title: cleanTitle,
    icon: (input.icon ?? 'file-text').trim().slice(0, 24) || 'file-text',
    folder: VALID_NOTE_FOLDERS.has(input.folder) ? input.folder : 'general',
    parentId: sanitizeSafeId(input.parentId),
    pinned: Boolean(input.pinned),
    archived: Boolean(input.archived),
    tags: sanitizeTags(input.tags),
    linkedDate: sanitizeOptionalDate(input.linkedDate),
    blocks: sanitizeBlocks(input.blocks),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', uid, 'plannerNotes', id);
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePlannerNotePinned(
  uid: string,
  noteId: string,
  pinned: boolean
): Promise<void> {
  const path = `users/${uid}/plannerNotes/${noteId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'plannerNotes', noteId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlannerNote(uid: string, noteId: string): Promise<void> {
  const path = `users/${uid}/plannerNotes/${noteId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plannerNotes', noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Habits CRUD ---

export async function savePlannerHabit(
  uid: string,
  input: PlannerHabitInput,
  existingId?: string
): Promise<string> {
  const id = existingId && SAFE_ID_RE.test(existingId) ? existingId : generateSafeId('hab');
  const path = `users/${uid}/plannerHabits/${id}`;
  const cleanTitle = input.title.trim().slice(0, 80) || 'Daily Habit';
  const cleanColor = (input.color || '#C8294A').trim().slice(0, 24) || '#C8294A';
  const targetDaysPerWeek = Math.min(7, Math.max(1, Math.round(input.targetDaysPerWeek || 7)));

  const payload = {
    title: cleanTitle,
    color: cleanColor,
    targetDaysPerWeek,
    completedDates: sanitizeCompletedDates(input.completedDates),
    archived: Boolean(input.archived),
    order: typeof input.order === 'number' && Number.isFinite(input.order) ? input.order : Date.now() % 100000000,
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', uid, 'plannerHabits', id);
    if (existingId) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function togglePlannerHabitDate(
  uid: string,
  habitId: string,
  currentDates: string[],
  dateISO: string
): Promise<void> {
  if (!ISO_DATE_RE.test(dateISO)) return;
  const path = `users/${uid}/plannerHabits/${habitId}`;
  const exists = currentDates.includes(dateISO);
  const nextDates = sanitizeCompletedDates(
    exists ? currentDates.filter((d) => d !== dateISO) : [...currentDates, dateISO]
  );
  try {
    await updateDoc(doc(db, 'users', uid, 'plannerHabits', habitId), {
      completedDates: nextDates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlannerHabit(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/plannerHabits/${habitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plannerHabits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Full Backup Restore for Planner Collections ---

export async function restorePlannerCollections(
  uid: string,
  data: {
    plannerEvents?: Array<Omit<PlannerEvent, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
    plannerTasks?: Array<Omit<PlannerTask, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
    plannerNotes?: Array<Omit<PlannerNote, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
    plannerHabits?: Array<Omit<PlannerHabit, 'uid' | 'createdAtMs' | 'updatedAtMs'>>;
  }
): Promise<void> {
  const subcollections: Array<'plannerEvents' | 'plannerTasks' | 'plannerNotes' | 'plannerHabits'> = [
    'plannerEvents',
    'plannerTasks',
    'plannerNotes',
    'plannerHabits',
  ];

  const ops: Array<{ type: 'delete' | 'set'; ref: ReturnType<typeof doc>; payload?: Record<string, unknown> }> = [];

  for (const colName of subcollections) {
    if (!Array.isArray(data[colName])) continue;
    const snap = await getDocs(collection(db, 'users', uid, colName));
    snap.docs.forEach((d) => {
      ops.push({ type: 'delete', ref: d.ref });
    });
  }

  if (Array.isArray(data.plannerEvents)) {
    for (const ev of data.plannerEvents.slice(0, 300)) {
      const id = sanitizeSafeId(ev.id) || generateSafeId('evt');
      const allDay = Boolean(ev.allDay);
      ops.push({
        type: 'set',
        ref: doc(db, 'users', uid, 'plannerEvents', id),
        payload: {
          uid,
          title: String(ev.title ?? 'Untitled Event').trim().slice(0, 120) || 'Untitled Event',
          date: ISO_DATE_RE.test(ev.date) ? ev.date : new Date().toISOString().slice(0, 10),
          endDate: sanitizeOptionalDate(ev.endDate),
          startTime: allDay ? '' : sanitizeTime(ev.startTime) || '09:00',
          endTime: allDay ? '' : sanitizeTime(ev.endTime) || '10:00',
          allDay,
          calendar: VALID_CALENDARS.has(ev.calendar) ? ev.calendar : 'personal',
          repeat: VALID_REPEATS.has(ev.repeat) ? ev.repeat : 'none',
          location: String(ev.location ?? '').trim().slice(0, 120),
          notes: String(ev.notes ?? '').trim().slice(0, 1000),
          linkedNoteId: sanitizeSafeId(ev.linkedNoteId),
          linkedTaskId: sanitizeSafeId(ev.linkedTaskId),
          completed: Boolean(ev.completed),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  if (Array.isArray(data.plannerTasks)) {
    for (const t of data.plannerTasks.slice(0, 300)) {
      const id = sanitizeSafeId(t.id) || generateSafeId('tsk');
      ops.push({
        type: 'set',
        ref: doc(db, 'users', uid, 'plannerTasks', id),
        payload: {
          uid,
          title: String(t.title ?? 'Untitled Task').trim().slice(0, 160) || 'Untitled Task',
          description: String(t.description ?? '').trim().slice(0, 1000),
          status: VALID_TASK_STATUS.has(t.status) ? t.status : 'todo',
          priority: VALID_TASK_PRIORITY.has(t.priority) ? t.priority : 'medium',
          dueDate: sanitizeOptionalDate(t.dueDate),
          dueTime: sanitizeTime(t.dueTime),
          project: String(t.project ?? '').trim().slice(0, 60),
          tags: sanitizeTags(t.tags),
          checklist: sanitizeChecklist(t.checklist),
          linkedNoteId: sanitizeSafeId(t.linkedNoteId),
          order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  if (Array.isArray(data.plannerNotes)) {
    for (const n of data.plannerNotes.slice(0, 200)) {
      const id = sanitizeSafeId(n.id) || generateSafeId('not');
      ops.push({
        type: 'set',
        ref: doc(db, 'users', uid, 'plannerNotes', id),
        payload: {
          uid,
          title: String(n.title ?? 'Untitled').trim().slice(0, 140) || 'Untitled',
          icon: String(n.icon ?? 'file-text').trim().slice(0, 24) || 'file-text',
          folder: VALID_NOTE_FOLDERS.has(n.folder) ? n.folder : 'general',
          parentId: sanitizeSafeId(n.parentId),
          pinned: Boolean(n.pinned),
          archived: Boolean(n.archived),
          tags: sanitizeTags(n.tags),
          linkedDate: sanitizeOptionalDate(n.linkedDate),
          blocks: sanitizeBlocks(n.blocks),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  if (Array.isArray(data.plannerHabits)) {
    for (const h of data.plannerHabits.slice(0, 60)) {
      const id = sanitizeSafeId(h.id) || generateSafeId('hab');
      ops.push({
        type: 'set',
        ref: doc(db, 'users', uid, 'plannerHabits', id),
        payload: {
          uid,
          title: String(h.title ?? 'Daily Habit').trim().slice(0, 80) || 'Daily Habit',
          color: String(h.color ?? '#C8294A').trim().slice(0, 24) || '#C8294A',
          targetDaysPerWeek: Math.min(7, Math.max(1, Math.round(h.targetDaysPerWeek || 7))),
          completedDates: sanitizeCompletedDates(h.completedDates),
          archived: Boolean(h.archived),
          order: typeof h.order === 'number' && Number.isFinite(h.order) ? h.order : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      if (op.type === 'delete') {
        batch.delete(op.ref);
      } else if (op.payload) {
        batch.set(op.ref, op.payload);
      }
    }
    await batch.commit();
  }
}
