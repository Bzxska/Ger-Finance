import { Goal, Loan, Subscription } from '../types/finance';
import {
  CALENDAR_CATEGORY_MAP,
  PlannerEvent,
  PlannerNote,
  PlannerTask,
} from '../types/planner';
import { getNormalizedRecurringKind, parseISODateLocal } from './finance';

export function formatISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const d = parseISODateLocal(iso);
  d.setDate(d.getDate() + deltaDays);
  return formatISODate(d);
}

export function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  // Monday-first grid (ISO week)
  const firstWeekday = (firstOfMonth.getDay() + 6) % 7; // 0=Mon..6=Sun
  const start = new Date(year, monthIndex, 1 - firstWeekday);
  const dates: string[] = [];
  for (let i = 0; i < 42; i++) {
    const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    dates.push(formatISODate(cur));
  }
  return dates;
}

export function getWeekDatesFromISO(anchorISO: string): string[] {
  const d = parseISODateLocal(anchorISO);
  const weekday = (d.getDay() + 6) % 7; // 0=Mon..6=Sun
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - weekday);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    dates.push(formatISODate(cur));
  }
  return dates;
}

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return 9 * 60;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 9 * 60;
  return Math.max(0, Math.min(24 * 60, h * 60 + m));
}

export function minutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, totalMin));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface ExpandedCalendarEvent {
  instanceKey: string;
  event: PlannerEvent;
  date: string;
}

export function expandEventsInRange(
  events: PlannerEvent[],
  startISO: string,
  endISO: string
): ExpandedCalendarEvent[] {
  const results: ExpandedCalendarEvent[] = [];
  const startDate = parseISODateLocal(startISO);
  const endDate = parseISODateLocal(endISO);

  for (const ev of events) {
    if (!ev.date) continue;
    const evStart = parseISODateLocal(ev.date);
    if (evStart > endDate) continue;

    if (ev.repeat === 'none') {
      if (ev.date >= startISO && ev.date <= endISO) {
        results.push({ instanceKey: `${ev.id}_${ev.date}`, event: ev, date: ev.date });
      }
      continue;
    }

    if (ev.repeat === 'daily') {
      const cur = new Date(Math.max(evStart.getTime(), startDate.getTime()));
      let guard = 0;
      while (cur <= endDate && guard < 90) {
        const iso = formatISODate(cur);
        results.push({ instanceKey: `${ev.id}_${iso}`, event: ev, date: iso });
        cur.setDate(cur.getDate() + 1);
        guard++;
      }
      continue;
    }

    if (ev.repeat === 'weekly') {
      const targetDow = evStart.getDay();
      const cur = new Date(Math.max(evStart.getTime(), startDate.getTime()));
      const diff = (targetDow - cur.getDay() + 7) % 7;
      cur.setDate(cur.getDate() + diff);
      let guard = 0;
      while (cur <= endDate && guard < 20) {
        const iso = formatISODate(cur);
        results.push({ instanceKey: `${ev.id}_${iso}`, event: ev, date: iso });
        cur.setDate(cur.getDate() + 7);
        guard++;
      }
      continue;
    }

    if (ev.repeat === 'monthly') {
      const targetDay = evStart.getDate();
      let y = Math.max(evStart.getFullYear(), startDate.getFullYear());
      let m = y === startDate.getFullYear() ? startDate.getMonth() : 0;
      if (y === evStart.getFullYear() && m < evStart.getMonth()) {
        m = evStart.getMonth();
      }
      let guard = 0;
      while (guard < 16) {
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        const clampedDay = Math.min(targetDay, daysInMonth);
        const occurrence = new Date(y, m, clampedDay);
        if (occurrence > endDate) break;
        if (occurrence >= startDate && occurrence >= evStart) {
          const iso = formatISODate(occurrence);
          results.push({ instanceKey: `${ev.id}_${iso}`, event: ev, date: iso });
        }
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
        guard++;
      }
    }
  }

  results.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.event.allDay !== b.event.allDay) return a.event.allDay ? -1 : 1;
    return (a.event.startTime || '99:99').localeCompare(b.event.startTime || '99:99');
  });

  return results;
}

export interface FinanceOverlayItem {
  id: string;
  kind: 'bill' | 'income' | 'loan' | 'goal' | 'task';
  date: string;
  title: string;
  amount?: number;
  currency?: string;
  color: string;
  subscription?: Subscription;
  loan?: Loan;
  task?: PlannerTask;
}

export function buildOverlaysInRange(params: {
  startISO: string;
  endISO: string;
  subscriptions: Subscription[];
  loans: Loan[];
  goals: Goal[];
  tasks: PlannerTask[];
  showBills: boolean;
  showIncome: boolean;
  showLoans: boolean;
  showTasks: boolean;
}): FinanceOverlayItem[] {
  const {
    startISO,
    endISO,
    subscriptions,
    loans,
    goals,
    tasks,
    showBills,
    showIncome,
    showLoans,
    showTasks,
  } = params;

  const out: FinanceOverlayItem[] = [];
  const startDate = parseISODateLocal(startISO);
  const endDate = parseISODateLocal(endISO);

  // Iterate months in range for monthly bills/income/loans
  const monthCursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
  const endMonthLimit = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  const months: Array<{ y: number; m: number; days: number }> = [];
  let mGuard = 0;
  while (monthCursor <= endMonthLimit && mGuard < 14) {
    const y = monthCursor.getFullYear();
    const m = monthCursor.getMonth();
    months.push({ y, m, days: new Date(y, m + 1, 0).getDate() });
    monthCursor.setMonth(monthCursor.getMonth() + 1);
    mGuard++;
  }

  for (const sub of subscriptions) {
    if (!sub.active) continue;
    const recKind = getNormalizedRecurringKind(sub);
    if (recKind === 'expense' && !showBills) continue;
    if (recKind === 'income' && !showIncome) continue;

    if (sub.frequency === 'weekly') {
      const targetIsoDow = sub.billingDayOfWeek ?? 1; // 1=Mon..7=Sun
      const targetJsDow = targetIsoDow === 7 ? 0 : targetIsoDow;
      const cur = new Date(startDate);
      const diff = (targetJsDow - cur.getDay() + 7) % 7;
      cur.setDate(cur.getDate() + diff);
      let guard = 0;
      while (cur <= endDate && guard < 12) {
        const iso = formatISODate(cur);
        out.push({
          id: `sub_${sub.id}_${iso}`,
          kind: recKind === 'income' ? 'income' : 'bill',
          date: iso,
          title: sub.name,
          amount: sub.amount,
          currency: sub.currency,
          color: recKind === 'income' ? '#34D399' : '#FBBF24',
          subscription: sub,
        });
        cur.setDate(cur.getDate() + 7);
        guard++;
      }
    } else {
      for (const mo of months) {
        const clamped = Math.min(Math.max(1, sub.billingDay || 1), mo.days);
        const iso = formatISODate(new Date(mo.y, mo.m, clamped));
        if (iso >= startISO && iso <= endISO) {
          out.push({
            id: `sub_${sub.id}_${iso}`,
            kind: recKind === 'income' ? 'income' : 'bill',
            date: iso,
            title: sub.name,
            amount: sub.amount,
            currency: sub.currency,
            color: recKind === 'income' ? '#34D399' : '#FBBF24',
            subscription: sub,
          });
        }
      }
    }
  }

  if (showLoans) {
    for (const loan of loans) {
      if (loan.remainingBalance <= 0) continue;
      for (const mo of months) {
        const clamped = Math.min(Math.max(1, loan.dueDay || 1), mo.days);
        const iso = formatISODate(new Date(mo.y, mo.m, clamped));
        if (iso >= startISO && iso <= endISO) {
          out.push({
            id: `loan_${loan.id}_${iso}`,
            kind: 'loan',
            date: iso,
            title: loan.name,
            amount: loan.monthlyPayment,
            currency: loan.currency,
            color: '#FB7185',
            loan,
          });
        }
      }
    }

    for (const goal of goals) {
      if (goal.targetDate && goal.targetDate >= startISO && goal.targetDate <= endISO) {
        out.push({
          id: `goal_${goal.id}_${goal.targetDate}`,
          kind: 'goal',
          date: goal.targetDate,
          title: goal.name,
          amount: goal.targetAmount,
          currency: goal.currency,
          color: '#38BDF8',
        });
      }
    }
  }

  if (showTasks) {
    for (const task of tasks) {
      if (task.dueDate && task.dueDate >= startISO && task.dueDate <= endISO) {
        out.push({
          id: `task_${task.id}`,
          kind: 'task',
          date: task.dueDate,
          title: task.title,
          color: task.status === 'done' ? '#64748B' : '#A78BFA',
          task,
        });
      }
    }
  }

  out.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return out;
}

export function exportEventsToICS(events: PlannerEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ger Planner//Calendar Export//EN',
    'CALSCALE:GREGORIAN',
  ];

  const escapeICS = (text: string) =>
    text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

  for (const ev of events) {
    const compactDate = ev.date.replace(/-/g, '');
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@ger-planner`);
    lines.push(`SUMMARY:${escapeICS(ev.title)}`);
    if (ev.allDay || !ev.startTime) {
      lines.push(`DTSTART;VALUE=DATE:${compactDate}`);
    } else {
      const startCompact = ev.startTime.replace(':', '') + '00';
      const endCompact = (ev.endTime || ev.startTime).replace(':', '') + '00';
      lines.push(`DTSTART:${compactDate}T${startCompact}`);
      lines.push(`DTEND:${compactDate}T${endCompact}`);
    }
    if (ev.repeat === 'daily') lines.push('RRULE:FREQ=DAILY');
    if (ev.repeat === 'weekly') lines.push('RRULE:FREQ=WEEKLY');
    if (ev.repeat === 'monthly') lines.push('RRULE:FREQ=MONTHLY');
    if (ev.location) lines.push(`LOCATION:${escapeICS(ev.location)}`);
    if (ev.notes) lines.push(`DESCRIPTION:${escapeICS(ev.notes)}`);
    lines.push(`CATEGORIES:${CALENDAR_CATEGORY_MAP[ev.calendar]?.labelEn ?? 'Personal'}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportNoteToMarkdown(note: PlannerNote): string {
  const lines: string[] = [`# ${note.title || 'Untitled'}`];
  if (note.linkedDate || note.tags.length > 0) {
    const meta: string[] = [];
    if (note.linkedDate) meta.push(`Date: ${note.linkedDate}`);
    if (note.tags.length > 0) meta.push(`Tags: ${note.tags.join(', ')}`);
    lines.push(`> ${meta.join(' · ')}`);
  }
  lines.push('');

  let numberedIndex = 1;
  for (const block of note.blocks) {
    if (block.type !== 'numbered') numberedIndex = 1;
    switch (block.type) {
      case 'h1':
        lines.push(`# ${block.content}`);
        break;
      case 'h2':
        lines.push(`## ${block.content}`);
        break;
      case 'h3':
        lines.push(`### ${block.content}`);
        break;
      case 'todo':
        lines.push(`- [${block.checked ? 'x' : ' '}] ${block.content}`);
        break;
      case 'bullet':
        lines.push(`- ${block.content}`);
        break;
      case 'numbered':
        lines.push(`${numberedIndex}. ${block.content}`);
        numberedIndex += 1;
        break;
      case 'callout':
        lines.push(`> **Note:** ${block.content}`);
        break;
      case 'quote':
        lines.push(`> ${block.content}`);
        break;
      case 'code':
        lines.push('```');
        lines.push(block.content);
        lines.push('```');
        break;
      case 'divider':
        lines.push('---');
        break;
      default:
        lines.push(block.content);
        break;
    }
  }
  return lines.join('\n');
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
