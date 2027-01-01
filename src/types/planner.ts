export type CalendarCategory = 'personal' | 'work' | 'focus' | 'health' | 'finance' | 'social';

export type EventRepeat = 'none' | 'daily' | 'weekly' | 'monthly';

export type CalendarDisplayMode = 'month' | 'week' | 'day' | 'agenda';

export interface CalendarCategoryMeta {
  id: CalendarCategory;
  labelEn: string;
  labelMn: string;
  color: string;
  softBg: string;
  border: string;
}

export const CALENDAR_CATEGORIES: CalendarCategoryMeta[] = [
  {
    id: 'personal',
    labelEn: 'Personal',
    labelMn: 'Хувийн',
    color: '#38BDF8',
    softBg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.38)',
  },
  {
    id: 'work',
    labelEn: 'Work',
    labelMn: 'Ажил',
    color: '#818CF8',
    softBg: 'rgba(129, 140, 248, 0.14)',
    border: 'rgba(129, 140, 248, 0.38)',
  },
  {
    id: 'focus',
    labelEn: 'Deep Work',
    labelMn: 'Төвлөрөл',
    color: '#A78BFA',
    softBg: 'rgba(167, 139, 250, 0.14)',
    border: 'rgba(167, 139, 250, 0.38)',
  },
  {
    id: 'health',
    labelEn: 'Health',
    labelMn: 'Эрүүл мэнд',
    color: '#34D399',
    softBg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.38)',
  },
  {
    id: 'finance',
    labelEn: 'Finance',
    labelMn: 'Санхүү',
    color: '#FBBF24',
    softBg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(251, 191, 36, 0.38)',
  },
  {
    id: 'social',
    labelEn: 'Social',
    labelMn: 'Уулзалт',
    color: '#FB7185',
    softBg: 'rgba(251, 113, 133, 0.14)',
    border: 'rgba(251, 113, 133, 0.38)',
  },
];

export const CALENDAR_CATEGORY_MAP: Record<CalendarCategory, CalendarCategoryMeta> =
  CALENDAR_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<CalendarCategory, CalendarCategoryMeta>
  );

export interface PlannerEvent {
  id: string;
  uid: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD or ''
  startTime: string; // HH:MM or ''
  endTime: string; // HH:MM or ''
  allDay: boolean;
  calendar: CalendarCategory;
  repeat: EventRepeat;
  location: string;
  notes: string;
  linkedNoteId: string;
  linkedTaskId: string;
  completed: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface PlannerEventInput {
  title: string;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  calendar: CalendarCategory;
  repeat: EventRepeat;
  location: string;
  notes: string;
  linkedNoteId: string;
  linkedTaskId: string;
  completed: boolean;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PlannerTask {
  id: string;
  uid: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD or ''
  dueTime: string; // HH:MM or ''
  project: string;
  tags: string[];
  checklist: TaskChecklistItem[];
  linkedNoteId: string;
  order: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface PlannerTaskInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  dueTime: string;
  project: string;
  tags: string[];
  checklist: TaskChecklistItem[];
  linkedNoteId: string;
  order?: number;
}

export type NoteBlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'todo'
  | 'bullet'
  | 'numbered'
  | 'callout'
  | 'quote'
  | 'code'
  | 'divider';

export type NoteFolder = 'general' | 'projects' | 'meetings' | 'journal' | 'finance' | 'wiki';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  content: string;
  checked?: boolean;
}

export interface PlannerNote {
  id: string;
  uid: string;
  title: string;
  icon: string;
  folder: NoteFolder;
  parentId: string;
  pinned: boolean;
  archived: boolean;
  tags: string[];
  linkedDate: string; // YYYY-MM-DD or ''
  blocks: NoteBlock[];
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface PlannerNoteInput {
  title: string;
  icon: string;
  folder: NoteFolder;
  parentId: string;
  pinned: boolean;
  archived: boolean;
  tags: string[];
  linkedDate: string;
  blocks: NoteBlock[];
}

export interface PlannerHabit {
  id: string;
  uid: string;
  title: string;
  color: string;
  targetDaysPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD (bounded <= 90)
  archived: boolean;
  order: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface PlannerHabitInput {
  title: string;
  color: string;
  targetDaysPerWeek: number;
  completedDates?: string[];
  archived?: boolean;
  order?: number;
}

export interface NoteTemplate {
  id: string;
  titleEn: string;
  titleMn: string;
  folder: NoteFolder;
  icon: string;
  tags: string[];
  blocksEn: Omit<NoteBlock, 'id'>[];
  blocksMn: Omit<NoteBlock, 'id'>[];
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: 'meeting',
    titleEn: 'Meeting Notes',
    titleMn: 'Уулзалтын тэмдэглэл',
    folder: 'meetings',
    icon: 'users',
    tags: ['meeting'],
    blocksEn: [
      { type: 'callout', content: 'Attendees & Context — capture key decisions and owners below.' },
      { type: 'h2', content: 'Agenda' },
      { type: 'bullet', content: 'Review current milestones and blockers' },
      { type: 'bullet', content: 'Budget & timeline alignment' },
      { type: 'h2', content: 'Discussion Notes' },
      { type: 'paragraph', content: '' },
      { type: 'h2', content: 'Action Items' },
      { type: 'todo', content: 'Send summary and next deadlines', checked: false },
      { type: 'todo', content: 'Schedule follow-up on Calendar', checked: false },
    ],
    blocksMn: [
      { type: 'callout', content: 'Оролцогчид ба гол шийдвэрүүдийг доор тэмдэглэнэ үү.' },
      { type: 'h2', content: 'Хэлэлцэх асуудал' },
      { type: 'bullet', content: 'Одоогийн явц болон тулгамдаж буй зүйлс' },
      { type: 'bullet', content: 'Төсөв ба хугацааны төлөвлөлт' },
      { type: 'h2', content: 'Тэмдэглэл' },
      { type: 'paragraph', content: '' },
      { type: 'h2', content: 'Хийх ажлууд' },
      { type: 'todo', content: 'Дүгнэлт болон дараагийн алхмуудыг илгээх', checked: false },
      { type: 'todo', content: 'Дараагийн уулзалтыг Хуанли дээр товлох', checked: false },
    ],
  },
  {
    id: 'weekly_review',
    titleEn: 'Weekly Review',
    titleMn: 'Долоо хоногийн дүгнэлт',
    folder: 'journal',
    icon: 'compass',
    tags: ['weekly', 'review'],
    blocksEn: [
      { type: 'h2', content: 'Top Wins This Week' },
      { type: 'bullet', content: '' },
      { type: 'h2', content: 'Financial Check-In' },
      { type: 'todo', content: 'Verify account balances & categorize recent transactions', checked: false },
      { type: 'todo', content: 'Review upcoming subscriptions & recurring bills', checked: false },
      { type: 'h2', content: 'Priorities for Next Week' },
      { type: 'numbered', content: '' },
      { type: 'numbered', content: '' },
      { type: 'quote', content: 'Small consistent systems beat bursts of intensity.' },
    ],
    blocksMn: [
      { type: 'h2', content: 'Энэ долоо хоногийн ололт' },
      { type: 'bullet', content: '' },
      { type: 'h2', content: 'Санхүүгийн шалгалт' },
      { type: 'todo', content: 'Дансны үлдэгдэл болон гүйлгээнүүдээ нягтлах', checked: false },
      { type: 'todo', content: 'Ойртож буй тогтмол төлбөрүүдийг шалгах', checked: false },
      { type: 'h2', content: 'Ирэх долоо хоногийн чухал зорилтууд' },
      { type: 'numbered', content: '' },
      { type: 'numbered', content: '' },
      { type: 'quote', content: 'Тогтвортой жижиг алхмууд том үр дүн авчирдаг.' },
    ],
  },
  {
    id: 'project_spec',
    titleEn: 'Project Brief',
    titleMn: 'Төслийн төлөвлөгөө',
    folder: 'projects',
    icon: 'layers',
    tags: ['project'],
    blocksEn: [
      { type: 'callout', content: 'Objective: Define the target outcome, timeline, and budget cap.' },
      { type: 'h2', content: 'Scope & Deliverables' },
      { type: 'todo', content: 'Milestone 1 — Discovery & architecture', checked: false },
      { type: 'todo', content: 'Milestone 2 — Execution & review', checked: false },
      { type: 'h2', content: 'Resources & Budget' },
      { type: 'paragraph', content: '' },
      { type: 'h2', content: 'Open Questions' },
      { type: 'bullet', content: '' },
    ],
    blocksMn: [
      { type: 'callout', content: 'Зорилго: Хүрэх үр дүн, хугацаа болон төсвийн хязгаараа тодорхойлох.' },
      { type: 'h2', content: 'Үе шат ба үр дүн' },
      { type: 'todo', content: '1-р шат — Судалгаа ба төлөвлөлт', checked: false },
      { type: 'todo', content: '2-р шат — Гүйцэтгэл ба шалгалт', checked: false },
      { type: 'h2', content: 'Нөөц ба төсөв' },
      { type: 'paragraph', content: '' },
      { type: 'h2', content: 'Нээлттэй асуултууд' },
      { type: 'bullet', content: '' },
    ],
  },
  {
    id: 'budget_plan',
    titleEn: 'Monthly Finance Plan',
    titleMn: 'Сарын санхүүгийн төлөвлөгөө',
    folder: 'finance',
    icon: 'wallet',
    tags: ['finance', 'plan'],
    blocksEn: [
      { type: 'h2', content: 'Income Expectations' },
      { type: 'bullet', content: 'Primary salary & recurring inflows' },
      { type: 'h2', content: 'Fixed Commitments' },
      { type: 'todo', content: 'Housing, utilities & subscriptions covered', checked: false },
      { type: 'todo', content: 'Loan payments & savings goal transfer scheduled', checked: false },
      { type: 'h2', content: 'Notes & Adjustments' },
      { type: 'paragraph', content: '' },
    ],
    blocksMn: [
      { type: 'h2', content: 'Хүлээгдэж буй орлого' },
      { type: 'bullet', content: 'Үндсэн цалин болон тогтмол орлогууд' },
      { type: 'h2', content: 'Заавал төлөх зардлууд' },
      { type: 'todo', content: 'Байр, хэрэглээ, захиалгуудаа баталгаажуулах', checked: false },
      { type: 'todo', content: 'Зээл болон хуримтлалын шилжүүлгээ хийх', checked: false },
      { type: 'h2', content: 'Тэмдэглэл ба өөрчлөлт' },
      { type: 'paragraph', content: '' },
    ],
  },
];
