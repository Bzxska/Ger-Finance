import {
  Account,
  Category,
  CurrencyCode,
  LanguageCode,
  TransactionInput,
} from '../types/finance';
import {
  CalendarCategory,
  PlannerEventInput,
  PlannerTaskInput,
  TaskPriority,
} from '../types/planner';
import { formatCurrency, getTodayISO } from './finance';
import { minutesToTime, timeToMinutes } from './plannerHelpers';

export type QuickCaptureResult =
  | {
      kind: 'transaction';
      summary: string;
      input: TransactionInput;
      categoryLabel: string;
      amountDisplay: string;
    }
  | {
      kind: 'event';
      summary: string;
      input: PlannerEventInput;
      timeLabel: string;
    }
  | {
      kind: 'task';
      summary: string;
      input: PlannerTaskInput;
      metaLabel: string;
    };

function addDaysISO(baseISO: string, deltaDays: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

function nextWeekdayISO(baseISO: string, targetDow: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const curDow = dt.getDay(); // 0=Sun..6=Sat
  let diff = (targetDow - curDow + 7) % 7;
  if (diff === 0) diff = 7;
  return addDaysISO(baseISO, diff);
}

const WEEKDAY_PATTERNS: Array<{ re: RegExp; dow: number }> = [
  { re: /\b(sun|sunday)\b|(?:^|\s)(ням)(?=\s|$)/i, dow: 0 },
  { re: /\b(mon|monday)\b|(?:^|\s)(даваа|дав)(?=\s|$)/i, dow: 1 },
  { re: /\b(tue|tues|tuesday)\b|(?:^|\s)(мягмар|мяг)(?=\s|$)/i, dow: 2 },
  { re: /\b(wed|wednesday)\b|(?:^|\s)(лхагва|лха)(?=\s|$)/i, dow: 3 },
  { re: /\b(thu|thur|thurs|thursday)\b|(?:^|\s)(пүрэв|пүр)(?=\s|$)/i, dow: 4 },
  { re: /\b(fri|friday)\b|(?:^|\s)(баасан|баа)(?=\s|$)/i, dow: 5 },
  { re: /\b(sat|saturday)\b|(?:^|\s)(бямба|бям)(?=\s|$)/i, dow: 6 },
];

function extractDateToken(text: string, todayISO: string): { date: string | null; rest: string } {
  // 1) Explicit YYYY-MM-DD
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return { date: isoMatch[1], rest: text.replace(isoMatch[0], ' ').trim() };
  }

  // 2) Tomorrow / Маргааш
  const tmrMatch = text.match(/\b(tomorrow|tmr)\b|(?:^|\s)(маргааш)(?=\s|$)/i);
  if (tmrMatch) {
    return { date: addDaysISO(todayISO, 1), rest: text.replace(tmrMatch[0], ' ').trim() };
  }

  // 3) Today / Өнөөдөр
  const todayMatch = text.match(/\b(today)\b|(?:^|\s)(өнөөдөр)(?=\s|$)/i);
  if (todayMatch) {
    return { date: todayISO, rest: text.replace(todayMatch[0], ' ').trim() };
  }

  // 4) Weekdays
  for (const wp of WEEKDAY_PATTERNS) {
    const m = text.match(wp.re);
    if (m) {
      return { date: nextWeekdayISO(todayISO, wp.dow), rest: text.replace(m[0], ' ').trim() };
    }
  }

  return { date: null, rest: text };
}

function extractTimeToken(text: string): { startTime: string | null; durationMins: number; rest: string } {
  let rest = text;
  let startTime: string | null = null;
  let durationMins = 60;

  // Duration e.g. 30m, 45m, 1h, 2h, 1.5h
  const durMatch = rest.match(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|цаг|мин)\b/i);
  if (durMatch) {
    const num = Number(durMatch[1]);
    const unit = durMatch[2].toLowerCase();
    if (Number.isFinite(num) && num > 0) {
      durationMins =
        unit.startsWith('h') || unit === 'цаг'
          ? Math.min(480, Math.max(15, Math.round(num * 60)))
          : Math.min(480, Math.max(15, Math.round(num)));
      rest = rest.replace(durMatch[0], ' ').trim();
    }
  }

  // 24h HH:MM (e.g. 15:00, 9:30)
  const hhmm = rest.match(/(?:^|\s)(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s|$)/i);
  if (hhmm) {
    const h = String(Number(hhmm[1])).padStart(2, '0');
    const m = hhmm[2];
    startTime = `${h}:${m}`;
    rest = rest.replace(hhmm[0], ' ').trim();
    return { startTime, durationMins, rest };
  }

  // 12h (e.g. 3pm, 10:30am, 2 pm)
  const ampm = rest.match(/(?:^|\s)(?:at\s+)?(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)(?=\s|$)/i);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = ampm[2] ?? '00';
    const mer = ampm[3].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    startTime = `${String(h).padStart(2, '0')}:${m}`;
    rest = rest.replace(ampm[0], ' ').trim();
    return { startTime, durationMins, rest };
  }

  return { startTime: null, durationMins, rest };
}

function extractHashtags(text: string): { tags: string[]; rest: string } {
  const tags: string[] = [];
  const rest = text
    .replace(/#([a-zA-Z0-9_\u0400-\u04FF-]{1,28})/g, (_, tag: string) => {
      tags.push(tag.toLowerCase());
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { tags, rest };
}

function parseNumericAmount(raw: string): number | null {
  const cleaned = raw.replace(/,/g, '').trim().toLowerCase();
  const km = cleaned.match(/^(\d+(?:\.\d+)?)(k|m)?$/);
  if (!km) return null;
  let val = Number(km[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (km[2] === 'k') val *= 1000;
  if (km[2] === 'm') val *= 1000000;
  return Math.round(val * 100) / 100;
}

function matchCategory(
  hintTags: string[],
  merchantText: string,
  txType: 'income' | 'expense',
  categories: Category[]
): Category | undefined {
  const pool = categories.filter((c) => c.type === txType);
  if (pool.length === 0) return categories[0];

  const hay = [...hintTags, merchantText.toLowerCase()].join(' ');

  // Direct match against user category names or IDs
  for (const tag of hintTags) {
    const direct = pool.find(
      (c) =>
        c.name.toLowerCase().includes(tag) ||
        c.id.toLowerCase().includes(tag)
    );
    if (direct) return direct;
  }

  const keywordMap: Array<{ re: RegExp; ids: string[] }> = [
    { re: /(food|coffee|cafe|lunch|dinner|breakfast|grocery|groceries|кофе|хоол|хүнс|цай)/i, ids: ['cat_food'] },
    { re: /(uber|taxi|bus|gas|fuel|transport|parking|такси|унаа|шатахуун|бензин)/i, ids: ['cat_transport'] },
    { re: /(rent|housing|home|байр|түрээс)/i, ids: ['cat_housing'] },
    { re: /(bill|utility|utilities|internet|phone|electric|тог|ус|интернэт|утас)/i, ids: ['cat_utilities'] },
    { re: /(shop|shopping|clothes|amazon|store|дэлгүүр|хувцас|худалдаа)/i, ids: ['cat_shopping'] },
    { re: /(gym|health|doctor|pharmacy|dentist|эм|эмнэлэг|фитнес|эрүүл)/i, ids: ['cat_healthcare'] },
    { re: /(movie|netflix|spotify|cinema|game|кино|зугаа)/i, ids: ['cat_entertainment'] },
    { re: /(salary|payroll|paycheck|wage|цалин|бонус)/i, ids: ['cat_salary'] },
    { re: /(freelance|client|invoice|project|гэрээ|орлого|бизнес)/i, ids: ['cat_freelance'] },
    { re: /(dividend|invest|interest|хүү|хувьцаа)/i, ids: ['cat_investments'] },
  ];

  for (const rule of keywordMap) {
    if (rule.re.test(hay)) {
      const hit = pool.find((c) => rule.ids.includes(c.id));
      if (hit) return hit;
    }
  }

  return pool[0];
}

function resolveCalendarCategory(tags: string[], title: string): CalendarCategory {
  const hay = [...tags, title.toLowerCase()].join(' ');
  if (/(work|meeting|sync|client|standup|review|ажил|уулзалт)/i.test(hay)) return 'work';
  if (/(focus|deep|study|code|write|төвлөр|судалгаа)/i.test(hay)) return 'focus';
  if (/(gym|doctor|dentist|run|workout|health|эмч|эмнэлэг|дасгал|фитнес)/i.test(hay)) return 'health';
  if (/(bank|tax|pay|budget|invoice|finance|банк|татвар|төлбөр|санхүү)/i.test(hay)) return 'finance';
  if (/(dinner|lunch|coffee|party|friend|social|найз|оройн хоол)/i.test(hay)) return 'social';
  return 'personal';
}

export function parseNaturalQuickCapture(
  rawInput: string,
  context: {
    accounts: Account[];
    categories: Category[];
    defaultCurrency: CurrencyCode;
    language: LanguageCode;
  }
): QuickCaptureResult | null {
  const trimmed = rawInput.trim();
  if (trimmed.length < 2) return null;

  const todayISO = getTodayISO();
  const activeAccounts = context.accounts.filter((a) => !a.archived);
  const defaultAccount = activeAccounts[0];

  // Explicit task prefix: "todo: ..." / "task: ..." / "ажил: ..."
  const explicitTaskPrefix = trimmed.match(/^(?:todo|task|ажил|даалгавар)\s*:\s*(.+)$/i);
  if (explicitTaskPrefix) {
    return buildTaskResult(explicitTaskPrefix[1], todayISO, context.language);
  }

  // Extract tags first so they don't confuse amount/time tokens
  const { tags, rest: withoutTags } = extractHashtags(trimmed);

  // 1) Check for Calendar Event (has explicit time like 15:00 or 3pm)
  const { startTime, durationMins, rest: afterTime } = extractTimeToken(withoutTags);
  if (startTime) {
    const { date, rest: titleRaw } = extractDateToken(afterTime, todayISO);
    const eventDate = date ?? todayISO;
    const endTime = minutesToTime(Math.min(23 * 60 + 55, timeToMinutes(startTime) + durationMins));
    const title = titleRaw.replace(/\s+/g, ' ').trim() || (context.language === 'mn' ? 'Шинэ хуваарь' : 'Scheduled Event');
    const calendar = resolveCalendarCategory(tags, title);

    return {
      kind: 'event',
      summary: `${title} · ${eventDate} ${startTime}–${endTime}`,
      timeLabel: `${eventDate === todayISO ? (context.language === 'mn' ? 'Өнөөдөр' : 'Today') : eventDate} · ${startTime}–${endTime}`,
      input: {
        title: title.slice(0, 120),
        date: eventDate,
        endDate: '',
        startTime,
        endTime,
        allDay: false,
        calendar,
        repeat: 'none',
        location: '',
        notes: '',
        linkedNoteId: '',
        linkedTaskId: '',
        completed: false,
      },
    };
  }

  // 2) Check for Transaction (contains a monetary amount, e.g. "Coffee 8500 #food", "+250000 salary", "$18.50 Uber")
  if (defaultAccount) {
    // Look for currency-prefixed or standalone positive number token (not a year like 2026-01-01)
    const { date: txDateMaybe, rest: withoutDate } = extractDateToken(withoutTags, todayISO);
    const amountRegex = /(?:^|\s)([+-])?\s*([$₮€¥])?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(k|m)?\s*(USD|MNT|EUR|CNY|₮|\$|€|¥)?(?=\s|$)/i;
    const amtMatch = withoutDate.match(amountRegex);

    if (amtMatch) {
      const sign = amtMatch[1] ?? '';
      const prefixSym = amtMatch[2] ?? '';
      const numPart = amtMatch[3] ?? '';
      const kmSuffix = amtMatch[4] ?? '';
      const suffixCur = (amtMatch[5] ?? '').toUpperCase();
      const parsedAmount = parseNumericAmount(`${numPart}${kmSuffix}`);

      if (parsedAmount && parsedAmount > 0) {
        const merchantCandidate = withoutDate
          .replace(amtMatch[0], ' ')
          .replace(/^(income|earned|received|salary|expense|spent|paid|орлого|зарлага)\s+/i, '')
          .replace(/\s+/g, ' ')
          .trim();

        const isIncome =
          sign === '+' ||
          /\b(income|salary|payroll|freelance|bonus|earned|received|deposit)\b|(?:^|\s)(орлого|цалин|бонус)(?=\s|$)/i.test(
            `${withoutDate} ${tags.join(' ')}`
          );

        const txType: 'income' | 'expense' = isIncome ? 'income' : 'expense';

        let detectedCur: CurrencyCode | undefined;
        if (prefixSym === '$' || suffixCur === '$' || suffixCur === 'USD') detectedCur = 'USD';
        else if (prefixSym === '₮' || suffixCur === '₮' || suffixCur === 'MNT') detectedCur = 'MNT';
        else if (prefixSym === '€' || suffixCur === '€' || suffixCur === 'EUR') detectedCur = 'EUR';
        else if (prefixSym === '¥' || suffixCur === '¥' || suffixCur === 'CNY') detectedCur = 'CNY';

        // Pick best matching account by currency if detected
        const matchedAccount =
          (detectedCur
            ? activeAccounts.find((a) => (a.currency ?? context.defaultCurrency) === detectedCur)
            : undefined) ?? defaultAccount;
        const finalCurrency: CurrencyCode =
          detectedCur ?? matchedAccount.currency ?? context.defaultCurrency;

        const matchedCat = matchCategory(tags, merchantCandidate, txType, context.categories);
        const merchant =
          merchantCandidate ||
          (tags[0] ? tags[0].charAt(0).toUpperCase() + tags[0].slice(1) : matchedCat?.name ?? (txType === 'income' ? 'Income' : 'Expense'));

        const amountDisplay = `${txType === 'income' ? '+' : '-'}${formatCurrency(parsedAmount, finalCurrency)}`;
        const categoryLabel = matchedCat?.name ?? (txType === 'income' ? 'Income' : 'Expense');

        return {
          kind: 'transaction',
          summary: `${merchant} · ${amountDisplay}`,
          amountDisplay,
          categoryLabel,
          input: {
            type: txType,
            amount: parsedAmount,
            currency: finalCurrency,
            categoryId: matchedCat?.id ?? (txType === 'income' ? 'cat_salary' : 'cat_food'),
            accountId: matchedAccount.id,
            toAccountId: '',
            date: txDateMaybe ?? todayISO,
            merchant: merchant.slice(0, 100),
            notes: tags.length > 0 ? `#${tags.join(' #')}` : '',
          },
        };
      }
    }
  }

  // 3) Fallback -> Task
  return buildTaskResult(trimmed, todayISO, context.language);
}

function buildTaskResult(raw: string, todayISO: string, language: LanguageCode): QuickCaptureResult {
  const { tags, rest: withoutTags } = extractHashtags(raw);
  let work = withoutTags;
  let priority: TaskPriority = 'medium';

  if (/(?:^|\s)(!urgent|!!!)(?=\s|$)/i.test(work)) {
    priority = 'urgent';
    work = work.replace(/(?:^|\s)(!urgent|!!!)(?=\s|$)/gi, ' ').trim();
  } else if (/(?:^|\s)(!high|!!)(?=\s|$)/i.test(work)) {
    priority = 'high';
    work = work.replace(/(?:^|\s)(!high|!!)(?=\s|$)/gi, ' ').trim();
  } else if (/(?:^|\s)(!low)(?=\s|$)/i.test(work)) {
    priority = 'low';
    work = work.replace(/(?:^|\s)(!low)(?=\s|$)/gi, ' ').trim();
  }

  const { date: dueDate, rest: titleClean } = extractDateToken(work, todayISO);
  const title = titleClean.replace(/\s+/g, ' ').trim() || raw.trim();
  const metaParts: string[] = [];
  if (dueDate) metaParts.push(dueDate === todayISO ? (language === 'mn' ? 'Өнөөдөр' : 'Today') : dueDate);
  if (priority !== 'medium') metaParts.push(priority.toUpperCase());
  if (tags.length > 0) metaParts.push(`#${tags[0]}`);

  return {
    kind: 'task',
    summary: title,
    metaLabel: metaParts.join(' · ') || (language === 'mn' ? 'Хийх ажил' : 'To Do'),
    input: {
      title: title.slice(0, 160),
      description: '',
      status: 'todo',
      priority,
      dueDate: dueDate ?? '',
      dueTime: '',
      project: tags[0] ?? '',
      tags: tags.slice(0, 8),
      checklist: [],
      linkedNoteId: '',
    },
  };
}
