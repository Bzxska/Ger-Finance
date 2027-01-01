import { LanguageCode } from '../types/finance';
import { CalendarCategory, EventRepeat, NoteBlockType, NoteFolder, TaskPriority, TaskStatus } from '../types/planner';

export interface PlannerTranslations {
  nav: {
    groupPlanner: string;
    groupFinance: string;
    groupWorkspace: string;
    today: string;
    calendar: string;
    tasks: string;
    notes: string;
    financeDashboard: string;
    mobileToday: string;
    mobileCalendar: string;
    mobileNotes: string;
    mobileTasks: string;
    commandSearch: string;
    newMenuTitle: string;
    newEvent: string;
    newTask: string;
    newNote: string;
    newTransaction: string;
  };
  today: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    subtitle: string;
    eventsToday: string;
    tasksDue: string;
    netWorth: string;
    upcomingBills: string;
    scheduleTitle: string;
    scheduleEmpty: string;
    addEvent: string;
    openCalendar: string;
    focusTasksTitle: string;
    focusTasksEmpty: string;
    addTaskPlaceholder: string;
    openTasks: string;
    dailyNoteTitle: string;
    dailyNotePlaceholder: string;
    openFullNote: string;
    savingNote: string;
    savedNote: string;
    financePulseTitle: string;
    openFinance: string;
    logTransaction: string;
    monthlyInflow: string;
    monthlyOutflow: string;
    activeGoals: string;
    billsDueSoon: string;
    noBillsDue: string;
    recordNow: string;
    pinnedDocsTitle: string;
    pinnedDocsEmpty: string;
    newDoc: string;
    allDay: string;
    habitsTitle: string;
    habitsEmpty: string;
    addHabitPlaceholder: string;
    streakLabel: string;
    quickCapturePlaceholder: string;
    quickCaptureHint: string;
    customizeLayout: string;
    resetLayout: string;
    doneCustomizing: string;
  };
  calendar: {
    title: string;
    subtitle: string;
    todayBtn: string;
    newEventBtn: string;
    exportIcs: string;
    viewMonth: string;
    viewWeek: string;
    viewDay: string;
    viewAgenda: string;
    myCalendars: string;
    financeOverlays: string;
    overlayBills: string;
    overlayIncome: string;
    overlayLoans: string;
    overlayTasks: string;
    allDay: string;
    noEventsDay: string;
    noUpcomingAgenda: string;
    clickSlotHint: string;
    modalCreateTitle: string;
    modalEditTitle: string;
    fieldTitle: string;
    fieldTitlePlaceholder: string;
    fieldDate: string;
    fieldAllDay: string;
    fieldStartTime: string;
    fieldEndTime: string;
    fieldCalendar: string;
    fieldRepeat: string;
    fieldLocation: string;
    fieldLocationPlaceholder: string;
    fieldLinkedNote: string;
    fieldNoLinkedNote: string;
    fieldNotes: string;
    fieldNotesPlaceholder: string;
    saveEvent: string;
    deleteEvent: string;
    markDone: string;
    openLinkedNote: string;
    billTag: string;
    incomeTag: string;
    loanTag: string;
    taskTag: string;
    categories: Record<CalendarCategory, string>;
    repeats: Record<EventRepeat, string>;
  };
  tasks: {
    title: string;
    subtitle: string;
    newTaskBtn: string;
    quickAddPlaceholder: string;
    viewBoard: string;
    viewTable: string;
    viewList: string;
    searchPlaceholder: string;
    allProjects: string;
    allPriorities: string;
    noProject: string;
    scheduleOnCalendar: string;
    scheduledToast: string;
    emptyColumn: string;
    emptyAll: string;
    status: Record<TaskStatus, string>;
    priority: Record<TaskPriority, string>;
    colTask: string;
    colStatus: string;
    colPriority: string;
    colProject: string;
    colDue: string;
    colSubtasks: string;
    drawerCreate: string;
    drawerEdit: string;
    fieldTitle: string;
    fieldDesc: string;
    fieldDescPlaceholder: string;
    fieldStatus: string;
    fieldPriority: string;
    fieldDueDate: string;
    fieldDueTime: string;
    fieldProject: string;
    fieldProjectPlaceholder: string;
    fieldTags: string;
    fieldTagsPlaceholder: string;
    fieldChecklist: string;
    addSubtaskPlaceholder: string;
    fieldLinkedNote: string;
    saveTask: string;
    deleteTask: string;
    groupOverdue: string;
    groupToday: string;
    groupUpcoming: string;
    groupNoDate: string;
    groupCompleted: string;
  };
  notes: {
    title: string;
    newPageBtn: string;
    searchPlaceholder: string;
    pinnedSection: string;
    allPages: string;
    templatesTitle: string;
    folders: Record<NoteFolder, string>;
    untitled: string;
    titlePlaceholder: string;
    addBlock: string;
    slashHint: string;
    pinPage: string;
    unpinPage: string;
    exportMarkdown: string;
    deletePage: string;
    linkedDateLabel: string;
    tagsPlaceholder: string;
    saving: string;
    saved: string;
    unsaved: string;
    wordsCount: (n: number) => string;
    emptyWorkspaceTitle: string;
    emptyWorkspaceHint: string;
    createBlankPage: string;
    blockTypes: Record<NoteBlockType, string>;
    blockPlaceholders: Record<NoteBlockType, string>;
    jumpToCalendar: string;
  };
  command: {
    placeholder: string;
    quickActions: string;
    pages: string;
    tasks: string;
    events: string;
    transactions: string;
    accounts: string;
    ventures: string;
    views: string;
    noResults: string;
    escHint: string;
    smartCaptureLabel: string;
  };
  toasts: {
    eventSaved: string;
    eventDeleted: string;
    taskSaved: string;
    taskDeleted: string;
    noteCreated: string;
    noteDeleted: string;
    habitSaved: string;
    habitDeleted: string;
    icsExported: string;
    mdExported: string;
    syncError: string;
  };
}

const EN_PLANNER: PlannerTranslations = {
  nav: {
    groupPlanner: 'Planner',
    groupFinance: 'Finance',
    groupWorkspace: 'Workspace',
    today: 'Today',
    calendar: 'Calendar',
    tasks: 'Tasks & Projects',
    notes: 'Docs & Notes',
    financeDashboard: 'Finance Overview',
    mobileToday: 'Today',
    mobileCalendar: 'Calendar',
    mobileNotes: 'Docs',
    mobileTasks: 'Tasks',
    commandSearch: 'Search or jump...',
    newMenuTitle: 'Create New',
    newEvent: 'Calendar Event',
    newTask: 'Task',
    newNote: 'Document Page',
    newTransaction: 'Transaction',
  },
  today: {
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Good afternoon',
    greetingEvening: 'Good evening',
    subtitle: 'Your schedule, tasks, notes, and live cash flow in one place.',
    eventsToday: 'Events today',
    tasksDue: 'Open tasks',
    netWorth: 'Net worth',
    upcomingBills: 'Due in 7 days',
    scheduleTitle: "Today's Schedule",
    scheduleEmpty: 'Your day is open. Click below to time-block your priorities.',
    addEvent: 'Add Event',
    openCalendar: 'Open Calendar',
    focusTasksTitle: 'Priority Tasks',
    focusTasksEmpty: 'No open tasks yet. Add your top focus below.',
    addTaskPlaceholder: 'Add a task and press Enter...',
    openTasks: 'All Tasks',
    dailyNoteTitle: 'Daily Scratchpad',
    dailyNotePlaceholder: 'Capture thoughts, meeting notes, or daily intentions...',
    openFullNote: 'Open in Docs',
    savingNote: 'Saving...',
    savedNote: 'Saved',
    financePulseTitle: 'Finance Pulse',
    openFinance: 'Finance Overview',
    logTransaction: 'Log Transaction',
    monthlyInflow: 'Monthly inflow',
    monthlyOutflow: 'Monthly outflow',
    activeGoals: 'Savings goals',
    billsDueSoon: 'Upcoming Bills & Paydays',
    noBillsDue: 'No scheduled bills or loan payments in the next 7 days.',
    recordNow: 'Record',
    pinnedDocsTitle: 'Pinned Docs',
    pinnedDocsEmpty: 'Pin important Notion pages to access them here instantly.',
    newDoc: 'New Doc',
    allDay: 'All day',
    habitsTitle: 'Daily Habits',
    habitsEmpty: 'Add a daily ritual below to build streaks.',
    addHabitPlaceholder: 'Add habit (e.g. Read 20m, Workout)...',
    streakLabel: 'streak',
    quickCapturePlaceholder: 'Try "Coffee 8500 #food", "Dentist Fri 15:00", or "Call bank tomorrow"...',
    quickCaptureHint: 'Smart Capture',
    customizeLayout: 'Customize',
    resetLayout: 'Reset Default',
    doneCustomizing: 'Done',
  },
  calendar: {
    title: 'Calendar',
    subtitle: 'Time-blocking schedule synced with your tasks, notes, and recurring finances.',
    todayBtn: 'Today',
    newEventBtn: 'New Event',
    exportIcs: 'Export .ics',
    viewMonth: 'Month',
    viewWeek: 'Week',
    viewDay: 'Day',
    viewAgenda: 'Agenda',
    myCalendars: 'Calendars',
    financeOverlays: 'Overlays',
    overlayBills: 'Fixed Bills',
    overlayIncome: 'Recurring Income',
    overlayLoans: 'Loan Due Dates',
    overlayTasks: 'Tasks Due',
    allDay: 'All day',
    noEventsDay: 'No events scheduled for this day.',
    noUpcomingAgenda: 'No upcoming events or financial milestones in this window.',
    clickSlotHint: 'Click any day or time slot to schedule an event',
    modalCreateTitle: 'New Calendar Event',
    modalEditTitle: 'Edit Event',
    fieldTitle: 'Title',
    fieldTitlePlaceholder: 'Deep work sprint, Client sync, Dentist...',
    fieldDate: 'Date',
    fieldAllDay: 'All-day event',
    fieldStartTime: 'Start',
    fieldEndTime: 'End',
    fieldCalendar: 'Calendar',
    fieldRepeat: 'Repeat',
    fieldLocation: 'Location or Link',
    fieldLocationPlaceholder: 'Room, address, or meeting URL',
    fieldLinkedNote: 'Linked Doc',
    fieldNoLinkedNote: 'None',
    fieldNotes: 'Notes',
    fieldNotesPlaceholder: 'Agenda, context, or prep notes...',
    saveEvent: 'Save Event',
    deleteEvent: 'Delete',
    markDone: 'Mark complete',
    openLinkedNote: 'Open Doc',
    billTag: 'Bill',
    incomeTag: 'Income',
    loanTag: 'Loan',
    taskTag: 'Task',
    categories: {
      personal: 'Personal',
      work: 'Work',
      focus: 'Deep Work',
      health: 'Health',
      finance: 'Finance',
      social: 'Social',
    },
    repeats: {
      none: 'Does not repeat',
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
    },
  },
  tasks: {
    title: 'Tasks & Projects',
    subtitle: 'Organize deliverables in Kanban boards, tables, and schedules.',
    newTaskBtn: 'New Task',
    quickAddPlaceholder: 'Quick add task to To Do...',
    viewBoard: 'Board',
    viewTable: 'Table',
    viewList: 'List',
    searchPlaceholder: 'Search tasks or projects...',
    allProjects: 'All Projects',
    allPriorities: 'All Priorities',
    noProject: 'General',
    scheduleOnCalendar: 'Add to Calendar',
    scheduledToast: 'Time block added to Calendar',
    emptyColumn: 'No tasks here',
    emptyAll: 'Create your first task or project deliverable to start tracking progress.',
    status: {
      todo: 'To Do',
      in_progress: 'In Progress',
      done: 'Done',
    },
    priority: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
      urgent: 'Urgent',
    },
    colTask: 'Task',
    colStatus: 'Status',
    colPriority: 'Priority',
    colProject: 'Project',
    colDue: 'Due',
    colSubtasks: 'Checklist',
    drawerCreate: 'New Task',
    drawerEdit: 'Edit Task',
    fieldTitle: 'Task Title',
    fieldDesc: 'Description',
    fieldDescPlaceholder: 'Details, acceptance criteria, or links...',
    fieldStatus: 'Status',
    fieldPriority: 'Priority',
    fieldDueDate: 'Due Date',
    fieldDueTime: 'Time',
    fieldProject: 'Project',
    fieldProjectPlaceholder: 'e.g. Q1 Launch, Home, Personal',
    fieldTags: 'Tags (comma separated)',
    fieldTagsPlaceholder: 'design, urgent, review',
    fieldChecklist: 'Subtasks',
    addSubtaskPlaceholder: 'Add a checklist item...',
    fieldLinkedNote: 'Linked Doc',
    saveTask: 'Save Task',
    deleteTask: 'Delete Task',
    groupOverdue: 'Overdue',
    groupToday: 'Today',
    groupUpcoming: 'Upcoming',
    groupNoDate: 'No Due Date',
    groupCompleted: 'Completed',
  },
  notes: {
    title: 'Docs & Notes',
    newPageBtn: 'New Page',
    searchPlaceholder: 'Search pages...',
    pinnedSection: 'Pinned',
    allPages: 'Workspace Pages',
    templatesTitle: 'Templates',
    folders: {
      general: 'General',
      projects: 'Projects',
      meetings: 'Meetings',
      journal: 'Journal',
      finance: 'Finance',
      wiki: 'Wiki',
    },
    untitled: 'Untitled',
    titlePlaceholder: 'Untitled Page',
    addBlock: 'Add block',
    slashHint: 'Type / for block commands, Enter for new block',
    pinPage: 'Pin',
    unpinPage: 'Unpin',
    exportMarkdown: 'Export .md',
    deletePage: 'Delete',
    linkedDateLabel: 'Calendar date',
    tagsPlaceholder: 'Add tag...',
    saving: 'Saving...',
    saved: 'Saved',
    unsaved: 'Editing...',
    wordsCount: (n) => `${n} ${n === 1 ? 'word' : 'words'}`,
    emptyWorkspaceTitle: 'Your knowledge workspace is ready',
    emptyWorkspaceHint: 'Create a blank page or start from a structured template.',
    createBlankPage: 'Create Blank Page',
    blockTypes: {
      paragraph: 'Text',
      h1: 'Heading 1',
      h2: 'Heading 2',
      h3: 'Heading 3',
      todo: 'To-Do List',
      bullet: 'Bulleted List',
      numbered: 'Numbered List',
      callout: 'Callout',
      quote: 'Quote',
      code: 'Code',
      divider: 'Divider',
    },
    blockPlaceholders: {
      paragraph: "Write something, or type '/' for commands...",
      h1: 'Heading 1',
      h2: 'Heading 2',
      h3: 'Heading 3',
      todo: 'To-do item',
      bullet: 'List item',
      numbered: 'Numbered item',
      callout: 'Highlight an important takeaway or note...',
      quote: 'Write a quote or key principle...',
      code: 'Paste code, formula, or snippet...',
      divider: '',
    },
    jumpToCalendar: 'View in Calendar',
  },
  command: {
    placeholder: 'Search or type "Coffee 8500 #food", "Dentist Fri 15:00"...',
    quickActions: 'Quick Create',
    pages: 'Docs & Notes',
    tasks: 'Tasks',
    events: 'Calendar Events',
    transactions: 'Transactions',
    accounts: 'Accounts',
    ventures: 'Ventures',
    views: 'Views',
    noResults: 'No matching items found.',
    escHint: '↑↓ navigate · ↵ select · ESC close',
    smartCaptureLabel: 'Instant Capture',
  },
  toasts: {
    eventSaved: 'Calendar event saved',
    eventDeleted: 'Calendar event deleted',
    taskSaved: 'Task saved',
    taskDeleted: 'Task deleted',
    noteCreated: 'New page created',
    noteDeleted: 'Page deleted',
    habitSaved: 'Habit saved',
    habitDeleted: 'Habit deleted',
    icsExported: 'Calendar exported (.ics)',
    mdExported: 'Page exported (.md)',
    syncError: 'Could not sync planner change',
  },
};

const MN_PLANNER: PlannerTranslations = {
  nav: {
    groupPlanner: 'Төлөвлөгч',
    groupFinance: 'Санхүү',
    groupWorkspace: 'Ажлын талбар',
    today: 'Өнөөдөр',
    calendar: 'Хуанли',
    tasks: 'Ажил ба Төсөл',
    notes: 'Тэмдэглэл',
    financeDashboard: 'Санхүүгийн тойм',
    mobileToday: 'Өнөөдөр',
    mobileCalendar: 'Хуанли',
    mobileNotes: 'Тэмдэглэл',
    mobileTasks: 'Ажлууд',
    commandSearch: 'Хайх эсвэл шилжих...',
    newMenuTitle: 'Шинээр үүсгэх',
    newEvent: 'Хуанлийн үйл явдал',
    newTask: 'Даалгавар',
    newNote: 'Тэмдэглэлийн хуудас',
    newTransaction: 'Гүйлгээ бүртгэх',
  },
  today: {
    greetingMorning: 'Өглөөний мэнд',
    greetingAfternoon: 'Өдрийн мэнд',
    greetingEvening: 'Оройн мэнд',
    subtitle: 'Өдрийн хуваарь, ажлууд, тэмдэглэл болон санхүүгээ нэг дороос удирдаарай.',
    eventsToday: 'Өнөөдрийн хуваарь',
    tasksDue: 'Нээлттэй ажил',
    netWorth: 'Нийт хөрөнгө',
    upcomingBills: '7 хоногт төлөх',
    scheduleTitle: 'Өнөөдрийн хуваарь',
    scheduleEmpty: 'Өнөөдрийн хуваарь чөлөөтэй байна. Доорх товчоор цагаа төлөвлөөрэй.',
    addEvent: 'Цаг нэмэх',
    openCalendar: 'Хуанли нээх',
    focusTasksTitle: 'Чухал ажлууд',
    focusTasksEmpty: 'Нээлттэй ажил алга. Доор бичээд Enter дарна уу.',
    addTaskPlaceholder: 'Шинэ ажил нэмээд Enter дарна уу...',
    openTasks: 'Бүх ажил',
    dailyNoteTitle: 'Өдрийн тэмдэглэл',
    dailyNotePlaceholder: 'Бодол санаа, уулзалтын тэмдэглэл, өдрийн зорилгоо бичээрэй...',
    openFullNote: 'Бүрэн нээх',
    savingNote: 'Хадгалж байна...',
    savedNote: 'Хадгалагдлаа',
    financePulseTitle: 'Санхүүгийн тойм',
    openFinance: 'Санхүү рүү орох',
    logTransaction: 'Гүйлгээ нэмэх',
    monthlyInflow: 'Сарын орлого',
    monthlyOutflow: 'Сарын зарлага',
    activeGoals: 'Хуримтлалын зорилго',
    billsDueSoon: 'Ойртож буй төлбөр ба орлого',
    noBillsDue: 'Ойрын 7 хоногт товлогдсон төлбөр алга.',
    recordNow: 'Бүртгэх',
    pinnedDocsTitle: 'Онцолсон хуудсууд',
    pinnedDocsEmpty: 'Чухал тэмдэглэлүүдээ онцолж энд хурдан нээж байгаарай.',
    newDoc: 'Шинэ хуудас',
    allDay: 'Бүтэн өдөр',
    habitsTitle: 'Өдрийн зуршил',
    habitsEmpty: 'Тогтмол хийх зуршлаа доор нэмээд цувралаа бүрдүүлээрэй.',
    addHabitPlaceholder: 'Шинэ зуршил нэмэх (ж.нь: Ном унших, Дасгал)...',
    streakLabel: 'хоног',
    quickCapturePlaceholder: 'Ж.нь: "Кофе 8500 #хоол", "Шүдний эмч Баасан 15:00", "Маргааш залга"...',
    quickCaptureHint: 'Ухаалаг бичилт',
    customizeLayout: 'Зохион байгуулах',
    resetLayout: 'Анхны байрлал',
    doneCustomizing: 'Дуусах',
  },
  calendar: {
    title: 'Хуанли',
    subtitle: 'Цагийн хуваарь, даалгавар, тэмдэглэл болон санхүүгийн товлосон өдрүүд.',
    todayBtn: 'Өнөөдөр',
    newEventBtn: 'Шинэ хуваарь',
    exportIcs: '.ics татах',
    viewMonth: 'Сар',
    viewWeek: '7 хоног',
    viewDay: 'Өдөр',
    viewAgenda: 'Жагсаалт',
    myCalendars: 'Хуанлиуд',
    financeOverlays: 'Санхүү ба Ажил',
    overlayBills: 'Тогтмол зардал',
    overlayIncome: 'Тогтмол орлого',
    overlayLoans: 'Зээлийн өдөр',
    overlayTasks: 'Ажлын хугацаа',
    allDay: 'Бүтэн өдөр',
    noEventsDay: 'Энэ өдөр товлогдсон үйл явдал алга.',
    noUpcomingAgenda: 'Энэ хугацаанд товлогдсон үйл явдал алга.',
    clickSlotHint: 'Аль ч өдөр эсвэл цаг дээр дарж шинэ хуваарь үүсгэнэ үү',
    modalCreateTitle: 'Шинэ үйл явдал',
    modalEditTitle: 'Үйл явдал засах',
    fieldTitle: 'Гарчиг',
    fieldTitlePlaceholder: 'Уулзалт, Төвлөрөх цаг, Бэлтгэл...',
    fieldDate: 'Огноо',
    fieldAllDay: 'Бүтэн өдрийн үйл явдал',
    fieldStartTime: 'Эхлэх',
    fieldEndTime: 'Дуусах',
    fieldCalendar: 'Төрөл',
    fieldRepeat: 'Давтамж',
    fieldLocation: 'Байршил эсвэл линк',
    fieldLocationPlaceholder: 'Хаяг эсвэл уулзалтын линк',
    fieldLinkedNote: 'Холбосон тэмдэглэл',
    fieldNoLinkedNote: 'Холбоогүй',
    fieldNotes: 'Тайлбар',
    fieldNotesPlaceholder: 'Хэлэлцэх зүйлс, тэмдэглэл...',
    saveEvent: 'Хадгалах',
    deleteEvent: 'Устгах',
    markDone: 'Дууссан болгох',
    openLinkedNote: 'Тэмдэглэл нээх',
    billTag: 'Төлбөр',
    incomeTag: 'Орлого',
    loanTag: 'Зээл',
    taskTag: 'Ажил',
    categories: {
      personal: 'Хувийн',
      work: 'Ажил',
      focus: 'Төвлөрөл',
      health: 'Эрүүл мэнд',
      finance: 'Санхүү',
      social: 'Уулзалт',
    },
    repeats: {
      none: 'Давтагдахгүй',
      daily: 'Өдөр бүр',
      weekly: '7 хоног бүр',
      monthly: 'Сар бүр',
    },
  },
  tasks: {
    title: 'Ажил ба Төсөл',
    subtitle: 'Канбан самбар, хүснэгт болон жагсаалтаар ажлуудаа удирдаарай.',
    newTaskBtn: 'Шинэ ажил',
    quickAddPlaceholder: 'Шинэ ажил хурдан нэмэх...',
    viewBoard: 'Самбар',
    viewTable: 'Хүснэгт',
    viewList: 'Жагсаалт',
    searchPlaceholder: 'Ажил эсвэл төсөл хайх...',
    allProjects: 'Бүх төсөл',
    allPriorities: 'Бүх зэрэглэл',
    noProject: 'Ерөнхий',
    scheduleOnCalendar: 'Хуанлид оруулах',
    scheduledToast: 'Хуанли дээр цаг товлогдлоо',
    emptyColumn: 'Ажил алга',
    emptyAll: 'Эхний ажлаа үүсгээд явцаа хянаж эхлээрэй.',
    status: {
      todo: 'Хийх',
      in_progress: 'Хийгдэж буй',
      done: 'Дууссан',
    },
    priority: {
      low: 'Бага',
      medium: 'Дунд',
      high: 'Өндөр',
      urgent: 'Яаралтай',
    },
    colTask: 'Ажил',
    colStatus: 'Төлөв',
    colPriority: 'Зэрэглэл',
    colProject: 'Төсөл',
    colDue: 'Хугацаа',
    colSubtasks: 'Дэд ажлууд',
    drawerCreate: 'Шинэ ажил',
    drawerEdit: 'Ажил засах',
    fieldTitle: 'Ажлын нэр',
    fieldDesc: 'Тайлбар',
    fieldDescPlaceholder: 'Дэлгэрэнгүй тайлбар, шаардлага...',
    fieldStatus: 'Төлөв',
    fieldPriority: 'Зэрэглэл',
    fieldDueDate: 'Дуусах огноо',
    fieldDueTime: 'Цаг',
    fieldProject: 'Төсөл',
    fieldProjectPlaceholder: 'ж.нь: Бизнес, Хувийн, Гэр',
    fieldTags: 'Шошго (таслалаар)',
    fieldTagsPlaceholder: 'дизайн, яаралтай',
    fieldChecklist: 'Дэд жагсаалт',
    addSubtaskPlaceholder: 'Дэд ажил нэмэх...',
    fieldLinkedNote: 'Холбосон тэмдэглэл',
    saveTask: 'Хадгалах',
    deleteTask: 'Устгах',
    groupOverdue: 'Хугацаа хэтэрсэн',
    groupToday: 'Өнөөдөр',
    groupUpcoming: 'Удахгүй',
    groupNoDate: 'Хугацаагүй',
    groupCompleted: 'Дууссан',
  },
  notes: {
    title: 'Тэмдэглэл ба Баримт',
    newPageBtn: 'Шинэ хуудас',
    searchPlaceholder: 'Хуудас хайх...',
    pinnedSection: 'Онцолсон',
    allPages: 'Бүх хуудас',
    templatesTitle: 'Загварууд',
    folders: {
      general: 'Ерөнхий',
      projects: 'Төсөл',
      meetings: 'Уулзалт',
      journal: 'Өдрийн тэмдэглэл',
      finance: 'Санхүү',
      wiki: 'Мэдлэг',
    },
    untitled: 'Нэргүй хуудас',
    titlePlaceholder: 'Хуудасны гарчиг',
    addBlock: 'Блок нэмэх',
    slashHint: 'Блок солихдоо / бичнэ үү, шинэ мөрөнд Enter',
    pinPage: 'Онцлох',
    unpinPage: 'Онцлохоос хасах',
    exportMarkdown: '.md татах',
    deletePage: 'Устгах',
    linkedDateLabel: 'Холбосон огноо',
    tagsPlaceholder: 'Шошго нэмэх...',
    saving: 'Хадгалж байна...',
    saved: 'Хадгалагдлаа',
    unsaved: 'Бичиж байна...',
    wordsCount: (n) => `${n} үг`,
    emptyWorkspaceTitle: 'Тэмдэглэлийн талбар бэлэн боллоо',
    emptyWorkspaceHint: 'Шинэ хоосон хуудас эсвэл бэлэн загвараас эхлээрэй.',
    createBlankPage: 'Шинэ хуудас үүсгэх',
    blockTypes: {
      paragraph: 'Текст',
      h1: 'Гарчиг 1',
      h2: 'Гарчиг 2',
      h3: 'Гарчиг 3',
      todo: 'Шалгах жагсаалт',
      bullet: 'Цэгтэй жагсаалт',
      numbered: 'Дугаартай жагсаалт',
      callout: 'Онцлох хэсэг',
      quote: 'Ишлэл',
      code: 'Код',
      divider: 'Тусгаарлагч',
    },
    blockPlaceholders: {
      paragraph: "Бичих эсвэл '/' дарж блок сонгоно уу...",
      h1: 'Том гарчиг',
      h2: 'Дунд гарчиг',
      h3: 'Жижиг гарчиг',
      todo: 'Хийх зүйл',
      bullet: 'Жагсаалтын мөр',
      numbered: 'Дугаартай мөр',
      callout: 'Чухал санаа эсвэл анхаарах зүйл...',
      quote: 'Ишлэл эсвэл зарчим...',
      code: 'Код эсвэл томьёо...',
      divider: '',
    },
    jumpToCalendar: 'Хуанли дээр харах',
  },
  command: {
    placeholder: 'Хайх эсвэл "Кофе 8500 #хоол", "Уулзалт 15:00" гэж бичнэ үү...',
    quickActions: 'Шуурхай үйлдэл',
    pages: 'Тэмдэглэлүүд',
    tasks: 'Ажлууд',
    events: 'Хуваарь',
    transactions: 'Гүйлгээнүүд',
    accounts: 'Дансууд',
    ventures: 'Бизнес төслүүд',
    views: 'Цэснүүд',
    noResults: 'Тохирох илэрц олдсонгүй.',
    escHint: '↑↓ сонгох · ↵ нээх · ESC хаах',
    smartCaptureLabel: 'Шууд бүртгэх',
  },
  toasts: {
    eventSaved: 'Хуваарь хадгалагдлаа',
    eventDeleted: 'Хуваарь устгагдлаа',
    taskSaved: 'Ажил хадгалагдлаа',
    taskDeleted: 'Ажил устгагдлаа',
    noteCreated: 'Шинэ хуудас үүслээ',
    noteDeleted: 'Хуудас устгагдлаа',
    habitSaved: 'Зуршил хадгалагдлаа',
    habitDeleted: 'Зуршил устгагдлаа',
    icsExported: 'Хуанли (.ics) татагдлаа',
    mdExported: 'Тэмдэглэл (.md) татагдлаа',
    syncError: 'Төлөвлөгчийн өөрчлөлтийг хадгалж чадсангүй',
  },
};

export function getPlannerTranslations(language: LanguageCode): PlannerTranslations {
  return language === 'mn' ? MN_PLANNER : EN_PLANNER;
}
