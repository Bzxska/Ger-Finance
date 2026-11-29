import {
  Account,
  Budget,
  Category,
  CURRENCIES,
  CurrencyCode,
  DEFAULT_USD_EXCHANGE_RATES,
  DashboardPeriodMode,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  PeriodMode,
  RecurringFrequency,
  RecurringGroup,
  RecurringKind,
  Subscription,
  Transaction,
  TransactionFilters,
  TransactionInput,
} from '../types/finance';
import { localizeBankName, localizeCategoryName } from './i18n';

export function maskAccountNumber(accountNumber?: string): string {
  const trimmed = (accountNumber ?? '').trim();
  if (!trimmed) return '';
  const compact = trimmed.replace(/\s+/g, '');
  if (compact.length <= 4) {
    return `•••• ${compact}`;
  }
  return `•••• ${compact.slice(-4)}`;
}

export function isCountedExpenseTransaction(
  tx: Pick<Transaction, 'type' | 'toAccountId' | 'categoryId'>
): boolean {
  if (tx.type === 'expense') return true;
  if (tx.type === 'transfer' && !tx.toAccountId && tx.categoryId !== 'transfer') {
    return true;
  }
  return false;
}

export function getCurrencyMeta(currency: CurrencyCode) {
  return CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
}

export function resolveExchangeRates(
  rates?: Partial<ExchangeRatesMap> | null
): ExchangeRatesMap {
  const safeNum = (val: unknown, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : fallback;
  return {
    USD: 1,
    MNT: safeNum(rates?.MNT, DEFAULT_USD_EXCHANGE_RATES.MNT),
    EUR: safeNum(rates?.EUR, DEFAULT_USD_EXCHANGE_RATES.EUR),
    CNY: safeNum(rates?.CNY, DEFAULT_USD_EXCHANGE_RATES.CNY),
  };
}

export function convertCurrency(
  amount: number,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  rates?: Partial<ExchangeRatesMap> | null
): number {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (fromCurrency === toCurrency || safeAmount === 0) return safeAmount;
  const resolved = resolveExchangeRates(rates);
  const fromRate = resolved[fromCurrency] || 1;
  const toRate = resolved[toCurrency] || 1;
  const inUsd = safeAmount / fromRate;
  return inUsd * toRate;
}

export function buildAccountCurrencyMap(
  accounts: Array<Pick<Account, 'id' | 'currency'>>,
  fallbackCurrency: CurrencyCode = 'USD'
): Record<string, CurrencyCode> {
  const map: Record<string, CurrencyCode> = {};
  for (const acc of accounts) {
    map[acc.id] = acc.currency ?? fallbackCurrency;
  }
  return map;
}

export function getTransactionCurrency(
  tx: Pick<Transaction, 'currency' | 'accountId'>,
  accountCurrencyMap?: Record<string, CurrencyCode>,
  fallbackCurrency: CurrencyCode = 'USD'
): CurrencyCode {
  return tx.currency ?? accountCurrencyMap?.[tx.accountId] ?? fallbackCurrency;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'USD',
  options?: { showSign?: boolean; decimalsOverride?: number }
): string {
  const meta = getCurrencyMeta(currency);
  const decimals = options?.decimalsOverride ?? meta.decimals;
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isNegative = safeAmount < 0;
  const absVal = Math.abs(safeAmount);
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);

  const prefix = isNegative ? '-' : options?.showSign && safeAmount > 0 ? '+' : '';
  return `${prefix}${meta.symbol}${formattedNumber}`;
}

export function formatNumber(value: number, maxDecimals = 2): string {
  const safeVal = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(safeVal);
}

export function stripNumberFormatting(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  return String(raw).replace(/,/g, '').trim();
}

export function parseFormattedNumber(raw: string | number | null | undefined): number {
  const stripped = stripNumberFormatting(raw);
  if (!stripped || stripped === '-' || stripped === '.') return NaN;
  return Number(stripped);
}

export function formatNumberInput(
  raw: string | number | null | undefined,
  options?: { allowNegative?: boolean; maxDecimals?: number }
): string {
  if (raw === null || raw === undefined || raw === '') return '';
  const str = String(raw).replace(/,/g, '');
  const allowNegative = Boolean(options?.allowNegative);
  const maxDecimals = options?.maxDecimals ?? 4;
  const allowDecimals = maxDecimals > 0;

  const isNeg = allowNegative && str.trimStart().startsWith('-');
  const cleaned = str.replace(allowDecimals ? /[^0-9.]/g : /[^0-9]/g, '');

  if (!cleaned) {
    return isNeg ? '-' : '';
  }

  const parts = cleaned.split('.');
  let intPart = parts[0] ?? '';
  if (intPart.length > 1) {
    intPart = intPart.replace(/^0+/, '') || '0';
  }
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  if (allowDecimals && parts.length > 1) {
    const decPart = parts.slice(1).join('').slice(0, maxDecimals);
    return `${isNeg ? '-' : ''}${formattedInt || '0'}.${decPart}`;
  }

  return `${isNeg ? '-' : ''}${formattedInt}`;
}

export function formatCompactTick(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(val));
}


export function getTodayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isLeapYear(year: number): boolean {
  if (!Number.isFinite(year)) return false;
  const y = Math.trunc(year);
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function getDaysInYearMonth(year: number, monthOneBased: number): number {
  const safeYear = Number.isFinite(year) && year >= 1000 && year <= 9999 ? Math.trunc(year) : new Date().getFullYear();
  const safeMonth = Number.isFinite(monthOneBased)
    ? Math.max(1, Math.min(12, Math.trunc(monthOneBased)))
    : 1;
  return new Date(safeYear, safeMonth, 0).getDate();
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = (monthKey ?? '').split('-');
  return getDaysInYearMonth(Number(yStr), Number(mStr));
}

export function clampDayToMonth(year: number, monthIndexZeroBased: number, billingDay: number): number {
  const daysInMonth = getDaysInYearMonth(year, monthIndexZeroBased + 1);
  return Math.max(1, Math.min(daysInMonth, Math.trunc(billingDay || 1)));
}

export function normalizeISODateToMonthDays(isoDate: string): string {
  const trimmed = (isoDate ?? '').trim();
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (!m) return trimmed;
  const year = Number(m[1]);
  const month = Math.max(1, Math.min(12, Number(m[2])));
  const maxDay = getDaysInYearMonth(year, month);
  const day = Math.max(1, Math.min(maxDay, Number(m[3])));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isValidCalendarISODate(isoDate: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate ?? '').trim());
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = getDaysInYearMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function diffCalendarDays(fromISO: string, toISO: string): number {
  const fNorm = normalizeISODateToMonthDays(fromISO);
  const tNorm = normalizeISODateToMonthDays(toISO);
  const fParts = fNorm.split('-').map(Number);
  const tParts = tNorm.split('-').map(Number);
  if (fParts.length !== 3 || tParts.length !== 3) return 0;
  const fromUtc = Date.UTC(fParts[0], fParts[1] - 1, fParts[2]);
  const toUtc = Date.UTC(tParts[0], tParts[1] - 1, tParts[2]);
  return Math.round((toUtc - fromUtc) / 86400000);
}

export interface DateDaysLeftInfo {
  normalizedDateISO: string;
  daysLeft: number;
  daysInTargetMonth: number;
  targetYear: number;
  targetMonth: number;
  targetDay: number;
  wasClamped: boolean;
  isToday: boolean;
  isPast: boolean;
}

export function computeDateDaysLeft(
  targetDateISO: string,
  now: Date = new Date()
): DateDaysLeftInfo | null {
  const trimmed = (targetDateISO ?? '').trim();
  if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) return null;
  const normalizedDateISO = normalizeISODateToMonthDays(trimmed);
  const [y, m, d] = normalizedDateISO.split('-').map(Number);
  const todayISO = getTodayISO(now);
  const daysLeft = diffCalendarDays(todayISO, normalizedDateISO);
  const daysInTargetMonth = getDaysInYearMonth(y, m);
  return {
    normalizedDateISO,
    daysLeft,
    daysInTargetMonth,
    targetYear: y,
    targetMonth: m,
    targetDay: d,
    wasClamped: normalizedDateISO !== trimmed,
    isToday: daysLeft === 0,
    isPast: daysLeft < 0,
  };
}

export function clampPaydayDay(paydayDay?: number): number {
  const n = Math.trunc(paydayDay ?? 1);
  if (!Number.isFinite(n) || n < 1 || n > 31) return 1;
  return n;
}

export function getMonthKey(date: Date | string): string {
  if (typeof date === 'string') {
    return date.slice(0, 7);
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getCycleMonthKey(date: Date | string = new Date(), paydayDay = 1): string {
  const pd = clampPaydayDay(paydayDay);
  const d = typeof date === 'string' ? parseISODateLocal(date) : date;
  const baseKey = getMonthKey(d);
  if (pd <= 1) return baseKey;
  const effectivePd = clampDayToMonth(d.getFullYear(), d.getMonth(), pd);
  if (d.getDate() >= effectivePd) {
    return baseKey;
  }
  return shiftMonthKey(baseKey, -1);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr) - 1;
  const d = new Date(year, month + deltaMonths, 1);
  return getMonthKey(d);
}

export function formatMonthLabel(
  monthKey: string,
  short = false,
  language: LanguageCode = 'en',
  paydayDay = 1
): string {
  const pd = clampPaydayDay(paydayDay);
  if (pd > 1) {
    const { startISO, endISO } = getPeriodDateRange('monthly', monthKey, `${monthKey}-01`, pd);
    const start = parseISODateLocal(startISO);
    const end = parseISODateLocal(endISO);
    if (language === 'mn') {
      const s = `${String(start.getMonth() + 1).padStart(2, '0')}.${String(start.getDate()).padStart(2, '0')}`;
      const e = `${String(end.getMonth() + 1).padStart(2, '0')}.${String(end.getDate()).padStart(2, '0')}`;
      return short ? `${s}–${e}` : `${start.getFullYear()}.${s} – ${e}`;
    }
    const sFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(start);
    const eFmt = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      ...(short ? {} : { year: 'numeric' }),
    }).format(end);
    return `${sFmt} – ${eFmt}`;
  }

  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const monthNum = Number(mStr);
  if (language === 'mn') {
    return short ? `${monthNum}-р сар '${String(year).slice(-2)}` : `${year} оны ${monthNum}-р сар`;
  }
  const d = new Date(year, monthNum - 1, 1);
  return new Intl.DateTimeFormat('en-US', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  }).format(d);
}

export function formatDisplayDate(
  isoDate: string,
  language: LanguageCode = 'en'
): string {
  const normalized = normalizeISODateToMonthDays(isoDate);
  const parts = normalized.split('-');
  if (parts.length !== 3) return isoDate;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const dNum = Number(parts[2]);
  if (language === 'mn') {
    return `${y}.${String(m).padStart(2, '0')}.${String(dNum).padStart(2, '0')}`;
  }
  const d = new Date(y, m - 1, dNum);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function parseISODateLocal(isoDate: string): Date {
  const normalized = normalizeISODateToMonthDays(isoDate);
  const [yStr, mStr, dStr] = normalized.split('-');
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  const d = Number(dStr);
  return new Date(y, m, d);
}

export function getIsoWeekday(date: Date): number {
  const jsDay = date.getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
}

export function getWeekStartISO(referenceDate: Date | string = new Date()): string {
  const d =
    typeof referenceDate === 'string'
      ? parseISODateLocal(referenceDate)
      : new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const isoDay = getIsoWeekday(d); // 1..7
  d.setDate(d.getDate() - (isoDay - 1));
  return getTodayISO(d);
}

export function shiftWeekStartISO(weekStartISO: string, deltaWeeks: number): string {
  const d = parseISODateLocal(weekStartISO);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return getTodayISO(d);
}

export function getWeekEndISO(weekStartISO: string): string {
  const d = parseISODateLocal(weekStartISO);
  d.setDate(d.getDate() + 6);
  return getTodayISO(d);
}

export function formatWeekRangeLabel(
  weekStartISO: string,
  language: LanguageCode = 'en'
): string {
  const start = parseISODateLocal(weekStartISO);
  const end = parseISODateLocal(getWeekEndISO(weekStartISO));
  if (language === 'mn') {
    const sStr = `${start.getFullYear()}.${String(start.getMonth() + 1).padStart(2, '0')}.${String(start.getDate()).padStart(2, '0')}`;
    const eStr = `${String(end.getMonth() + 1).padStart(2, '0')}.${String(end.getDate()).padStart(2, '0')}`;
    return `${sStr} – ${eStr}`;
  }
  const sFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(start);
  const eFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(end);
  return `${sFmt} – ${eFmt}`;
}

export function formatWeekShortLabel(
  weekStartISO: string,
  language: LanguageCode = 'en'
): string {
  const start = parseISODateLocal(weekStartISO);
  if (language === 'mn') {
    return `${String(start.getMonth() + 1).padStart(2, '0')}.${String(start.getDate()).padStart(2, '0')}`;
  }
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(start);
}

export function formatYearLabel(
  monthKey: string,
  language: LanguageCode = 'en'
): string {
  const year = /^\d{4}/.test(monthKey) ? monthKey.slice(0, 4) : String(new Date().getFullYear());
  return language === 'mn' ? `${year} он` : year;
}

export function getPeriodDateRange(
  periodMode: DashboardPeriodMode,
  monthKey: string,
  weekStartISO: string,
  paydayDay = 1
): { startISO: string; endISO: string } {
  if (periodMode === 'all') {
    return {
      startISO: '0000-01-01',
      endISO: '9999-12-31',
    };
  }
  if (periodMode === 'yearly') {
    const yearStr = /^\d{4}/.test(monthKey) ? monthKey.slice(0, 4) : String(new Date().getFullYear());
    return {
      startISO: `${yearStr}-01-01`,
      endISO: `${yearStr}-12-31`,
    };
  }
  if (periodMode === 'weekly') {
    return {
      startISO: weekStartISO,
      endISO: getWeekEndISO(weekStartISO),
    };
  }
  const pd = clampPaydayDay(paydayDay);
  const curMonthDays = getDaysInMonth(monthKey);
  if (pd <= 1) {
    return {
      startISO: `${monthKey}-01`,
      endISO: `${monthKey}-${String(curMonthDays).padStart(2, '0')}`,
    };
  }
  const startDay = Math.min(pd, curMonthDays);
  const startISO = `${monthKey}-${String(startDay).padStart(2, '0')}`;
  const nextMonthKey = shiftMonthKey(monthKey, 1);
  const nextMonthDays = getDaysInMonth(nextMonthKey);
  const nextCycleStartDay = Math.min(pd, nextMonthDays);
  const nextCycleStartDate = parseISODateLocal(
    `${nextMonthKey}-${String(nextCycleStartDay).padStart(2, '0')}`
  );
  nextCycleStartDate.setDate(nextCycleStartDate.getDate() - 1);
  return {
    startISO,
    endISO: getTodayISO(nextCycleStartDate),
  };
}

export interface PeriodDaysInfo {
  startISO: string;
  endISO: string;
  totalDays: number;
  daysLeft: number;
  spendableDaysRemaining: number;
  daysElapsed: number;
  isCurrentPeriod: boolean;
  isPastPeriod: boolean;
  isFuturePeriod: boolean;
  isLeapYear?: boolean;
}

export function computePeriodDaysInfo(
  periodMode: DashboardPeriodMode,
  monthKey: string,
  weekStartISO: string,
  paydayDay = 1,
  now: Date = new Date()
): PeriodDaysInfo {
  const range = getPeriodDateRange(periodMode, monthKey, weekStartISO, paydayDay);
  if (periodMode === 'all') {
    return {
      startISO: range.startISO,
      endISO: range.endISO,
      totalDays: 0,
      daysLeft: 0,
      spendableDaysRemaining: 0,
      daysElapsed: 0,
      isCurrentPeriod: true,
      isPastPeriod: false,
      isFuturePeriod: false,
    };
  }
  const todayISO = getTodayISO(now);
  const totalDays = Math.max(1, diffCalendarDays(range.startISO, range.endISO) + 1);
  const isPastPeriod = todayISO > range.endISO;
  const isFuturePeriod = todayISO < range.startISO;
  const isCurrentPeriod = !isPastPeriod && !isFuturePeriod;

  let daysLeft = 0;
  let spendableDaysRemaining = 0;
  let daysElapsed = 0;

  if (isCurrentPeriod) {
    // Exact days remaining after today (e.g. Nov 14 in a 30-day Nov -> 30 - 14 = 16 days left)
    daysLeft = Math.max(0, diffCalendarDays(todayISO, range.endISO));
    spendableDaysRemaining = daysLeft + 1;
    daysElapsed = totalDays - daysLeft;
  } else if (isFuturePeriod) {
    daysLeft = totalDays;
    spendableDaysRemaining = totalDays;
    daysElapsed = 0;
  } else {
    daysLeft = 0;
    spendableDaysRemaining = 0;
    daysElapsed = totalDays;
  }

  const yearNum = Number(monthKey.slice(0, 4)) || now.getFullYear();

  return {
    startISO: range.startISO,
    endISO: range.endISO,
    totalDays,
    daysLeft,
    spendableDaysRemaining,
    daysElapsed,
    isCurrentPeriod,
    isPastPeriod,
    isFuturePeriod,
    isLeapYear: isLeapYear(yearNum),
  };
}

function addDelta(deltas: Record<string, number>, accountId: string, delta: number) {
  if (!accountId || delta === 0) return;
  const next = (deltas[accountId] ?? 0) + delta;
  deltas[accountId] = Math.round(next * 10000) / 10000;
}

export function computeTransactionBalanceDeltas(
  nextTx: Pick<TransactionInput, 'type' | 'amount' | 'accountId' | 'toAccountId' | 'currency'>,
  existingTx?: Pick<Transaction, 'type' | 'amount' | 'accountId' | 'toAccountId' | 'currency'> | null,
  accountCurrencyMap?: Record<string, CurrencyCode>,
  exchangeRates?: Partial<ExchangeRatesMap> | null,
  fallbackCurrency: CurrencyCode = 'USD'
): Record<string, number> {
  const deltas: Record<string, number> = {};

  const resolveDeltaForAccount = (
    amount: number,
    txCurrency: CurrencyCode | undefined,
    targetAccountId: string,
    sourceAccountId: string
  ): number => {
    const srcCur = txCurrency ?? accountCurrencyMap?.[sourceAccountId] ?? fallbackCurrency;
    const dstCur = accountCurrencyMap?.[targetAccountId] ?? srcCur;
    if (srcCur === dstCur) return amount;
    return convertCurrency(amount, srcCur, dstCur, exchangeRates);
  };

  if (existingTx) {
    const oldSrcAmt = resolveDeltaForAccount(
      existingTx.amount,
      existingTx.currency,
      existingTx.accountId,
      existingTx.accountId
    );
    if (existingTx.type === 'expense') {
      addDelta(deltas, existingTx.accountId, oldSrcAmt);
    } else if (existingTx.type === 'income') {
      addDelta(deltas, existingTx.accountId, -oldSrcAmt);
    } else if (existingTx.type === 'transfer') {
      addDelta(deltas, existingTx.accountId, oldSrcAmt);
      if (existingTx.toAccountId) {
        const oldDestAmt = resolveDeltaForAccount(
          existingTx.amount,
          existingTx.currency,
          existingTx.toAccountId,
          existingTx.accountId
        );
        addDelta(deltas, existingTx.toAccountId, -oldDestAmt);
      }
    }
  }

  const newSrcAmt = resolveDeltaForAccount(
    nextTx.amount,
    nextTx.currency,
    nextTx.accountId,
    nextTx.accountId
  );
  if (nextTx.type === 'expense') {
    addDelta(deltas, nextTx.accountId, -newSrcAmt);
  } else if (nextTx.type === 'income') {
    addDelta(deltas, nextTx.accountId, newSrcAmt);
  } else if (nextTx.type === 'transfer') {
    addDelta(deltas, nextTx.accountId, -newSrcAmt);
    if (nextTx.toAccountId) {
      const newDestAmt = resolveDeltaForAccount(
        nextTx.amount,
        nextTx.currency,
        nextTx.toAccountId,
        nextTx.accountId
      );
      addDelta(deltas, nextTx.toAccountId, newDestAmt);
    }
  }

  return deltas;
}

export function computeDeleteBalanceDeltas(
  existingTx: Pick<Transaction, 'type' | 'amount' | 'accountId' | 'toAccountId' | 'currency'>,
  accountCurrencyMap?: Record<string, CurrencyCode>,
  exchangeRates?: Partial<ExchangeRatesMap> | null,
  fallbackCurrency: CurrencyCode = 'USD'
): Record<string, number> {
  const deltas: Record<string, number> = {};
  const srcCur = existingTx.currency ?? accountCurrencyMap?.[existingTx.accountId] ?? fallbackCurrency;
  const srcAccountCur = accountCurrencyMap?.[existingTx.accountId] ?? srcCur;
  const srcAmt =
    srcCur === srcAccountCur
      ? existingTx.amount
      : convertCurrency(existingTx.amount, srcCur, srcAccountCur, exchangeRates);

  if (existingTx.type === 'expense') {
    addDelta(deltas, existingTx.accountId, srcAmt);
  } else if (existingTx.type === 'income') {
    addDelta(deltas, existingTx.accountId, -srcAmt);
  } else if (existingTx.type === 'transfer') {
    addDelta(deltas, existingTx.accountId, srcAmt);
    if (existingTx.toAccountId) {
      const dstCur = accountCurrencyMap?.[existingTx.toAccountId] ?? srcCur;
      const dstAmt =
        srcCur === dstCur
          ? existingTx.amount
          : convertCurrency(existingTx.amount, srcCur, dstCur, exchangeRates);
      addDelta(deltas, existingTx.toAccountId, -dstAmt);
    }
  }
  return deltas;
}

export interface DashboardMetrics {
  netWorth: number;
  totalAssets: number;
  totalDebt: number;
  earmarkedGoals: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyNetCashFlow: number;
  prevMonthIncome: number;
  prevMonthExpenses: number;
  prevMonthNetCashFlow: number;
  incomeDeltaPct: number | null;
  expensesDeltaPct: number | null;
  netCashFlowDeltaPct: number | null;
}

function calcPctDelta(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function computeDashboardMetrics(
  accounts: Account[],
  transactions: Transaction[],
  monthKey: string,
  periodMode: DashboardPeriodMode = 'monthly',
  weekStartISO?: string,
  options?: {
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    paydayDay?: number;
    loans?: Array<Pick<Loan, 'remainingBalance' | 'currency'>>;
    goals?: Array<{ currentAmount: number; currency?: CurrencyCode }>;
  }
): DashboardMetrics {
  const displayCurrency = options?.displayCurrency ?? 'USD';
  const rates = options?.exchangeRates;
  const paydayDay = clampPaydayDay(options?.paydayDay);
  const accountCurrencies = buildAccountCurrencyMap(accounts, displayCurrency);

  const totalAssets = accounts.reduce(
    (sum, acc) =>
      sum + convertCurrency(acc.balance, acc.currency ?? displayCurrency, displayCurrency, rates),
    0
  );

  const totalDebt = (options?.loans ?? []).reduce(
    (sum, loan) =>
      sum +
      convertCurrency(
        Math.max(0, loan.remainingBalance),
        loan.currency ?? displayCurrency,
        displayCurrency,
        rates
      ),
    0
  );

  const earmarkedGoals = (options?.goals ?? []).reduce(
    (sum, goal) =>
      sum +
      convertCurrency(
        Math.max(0, goal.currentAmount),
        goal.currency ?? displayCurrency,
        displayCurrency,
        rates
      ),
    0
  );

  const netWorth = totalAssets - totalDebt;

  const resolvedWeekStart = weekStartISO ?? getWeekStartISO(`${monthKey}-01`);

  const curRange = getPeriodDateRange(periodMode, monthKey, resolvedWeekStart, paydayDay);
  const prevRange =
    periodMode === 'all'
      ? null
      : periodMode === 'weekly'
        ? getPeriodDateRange('weekly', monthKey, shiftWeekStartISO(resolvedWeekStart, -1), paydayDay)
        : periodMode === 'yearly'
          ? getPeriodDateRange('yearly', shiftMonthKey(monthKey, -12), resolvedWeekStart, paydayDay)
          : getPeriodDateRange('monthly', shiftMonthKey(monthKey, -1), resolvedWeekStart, paydayDay);

  let monthlyIncome = 0;
  let monthlyExpenses = 0;
  let prevMonthIncome = 0;
  let prevMonthExpenses = 0;

  for (const tx of transactions) {
    const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
    const convertedAmount = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);

    if (tx.date >= curRange.startISO && tx.date <= curRange.endISO) {
      if (tx.type === 'income') monthlyIncome += convertedAmount;
      else if (isCountedExpenseTransaction(tx)) monthlyExpenses += convertedAmount;
    } else if (prevRange && tx.date >= prevRange.startISO && tx.date <= prevRange.endISO) {
      if (tx.type === 'income') prevMonthIncome += convertedAmount;
      else if (isCountedExpenseTransaction(tx)) prevMonthExpenses += convertedAmount;
    }
  }

  const monthlyNetCashFlow = monthlyIncome - monthlyExpenses;
  const prevMonthNetCashFlow = prevMonthIncome - prevMonthExpenses;

  return {
    netWorth,
    totalAssets,
    totalDebt,
    earmarkedGoals,
    monthlyIncome,
    monthlyExpenses,
    monthlyNetCashFlow,
    prevMonthIncome,
    prevMonthExpenses,
    prevMonthNetCashFlow,
    incomeDeltaPct: periodMode === 'all' ? null : calcPctDelta(monthlyIncome, prevMonthIncome),
    expensesDeltaPct: periodMode === 'all' ? null : calcPctDelta(monthlyExpenses, prevMonthExpenses),
    netCashFlowDeltaPct:
      periodMode === 'all' ? null : calcPctDelta(monthlyNetCashFlow, prevMonthNetCashFlow),
  };
}

export interface MonthlySeriesPoint {
  monthKey: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export function computeMonthlySeries(
  transactions: Transaction[],
  referenceMonthKey: string,
  periodsCount = 6,
  language: LanguageCode = 'en',
  periodMode: DashboardPeriodMode = 'monthly',
  referenceWeekStartISO?: string,
  options?: {
    accounts?: Account[];
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    paydayDay?: number;
  }
): MonthlySeriesPoint[] {
  const displayCurrency = options?.displayCurrency ?? 'USD';
  const rates = options?.exchangeRates;
  const paydayDay = clampPaydayDay(options?.paydayDay);
  const accountCurrencies = options?.accounts
    ? buildAccountCurrencyMap(options.accounts, displayCurrency)
    : undefined;

  if (periodMode === 'yearly') {
    const yearNum = Number(referenceMonthKey.slice(0, 4)) || new Date().getFullYear();
    const buckets = Array.from({ length: 12 }, (_, idx) => {
      const mNum = idx + 1;
      const mStr = String(mNum).padStart(2, '0');
      const mKey = `${yearNum}-${mStr}`;
      const totalDays = getDaysInMonth(mKey);
      const label =
        language === 'mn'
          ? `${mNum}-р сар`
          : new Intl.DateTimeFormat('en-US', { month: 'short' }).format(
              new Date(yearNum, idx, 1)
            );
      return {
        monthKey: mKey,
        label,
        startISO: `${mKey}-01`,
        endISO: `${mKey}-${String(totalDays).padStart(2, '0')}`,
        income: 0,
        expenses: 0,
      };
    });

    for (const tx of transactions) {
      const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
      const amt = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
      for (const bucket of buckets) {
        if (tx.date >= bucket.startISO && tx.date <= bucket.endISO) {
          if (tx.type === 'income') bucket.income += amt;
          else if (isCountedExpenseTransaction(tx)) bucket.expenses += amt;
          break;
        }
      }
    }

    return buckets.map((b) => ({
      monthKey: b.monthKey,
      label: b.label,
      income: b.income,
      expenses: b.expenses,
      net: b.income - b.expenses,
    }));
  }

  if (periodMode === 'all') {
    const refYear = Number(referenceMonthKey.slice(0, 4)) || new Date().getFullYear();
    const txYears: number[] = [];
    for (const tx of transactions) {
      const y = Number(tx.date.slice(0, 4));
      if (Number.isFinite(y) && y >= 1970 && y <= 2100) {
        txYears.push(y);
      }
    }
    const minYear = txYears.length > 0 ? Math.min(...txYears, refYear - 3) : refYear - 4;
    const maxYear = txYears.length > 0 ? Math.max(...txYears, refYear) : refYear;

    const buckets: Array<{
      yearStr: string;
      label: string;
      startISO: string;
      endISO: string;
      income: number;
      expenses: number;
    }> = [];
    for (let yr = minYear; yr <= maxYear; yr++) {
      const yearStr = String(yr);
      buckets.push({
        yearStr,
        label: language === 'mn' ? `${yearStr} он` : yearStr,
        startISO: `${yearStr}-01-01`,
        endISO: `${yearStr}-12-31`,
        income: 0,
        expenses: 0,
      });
    }

    for (const tx of transactions) {
      const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
      const amt = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
      for (const bucket of buckets) {
        if (tx.date >= bucket.startISO && tx.date <= bucket.endISO) {
          if (tx.type === 'income') bucket.income += amt;
          else if (isCountedExpenseTransaction(tx)) bucket.expenses += amt;
          break;
        }
      }
    }

    return buckets.map((b) => ({
      monthKey: b.yearStr,
      label: b.label,
      income: b.income,
      expenses: b.expenses,
      net: b.income - b.expenses,
    }));
  }

  if (periodMode === 'weekly') {
    const baseWeek = referenceWeekStartISO ?? getWeekStartISO(`${referenceMonthKey}-01`);
    const weekStarts: string[] = [];
    for (let i = periodsCount - 1; i >= 0; i--) {
      weekStarts.push(shiftWeekStartISO(baseWeek, -i));
    }

    const buckets = weekStarts.map((ws) => ({
      startISO: ws,
      endISO: getWeekEndISO(ws),
      income: 0,
      expenses: 0,
    }));

    for (const tx of transactions) {
      const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
      const amt = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
      for (const bucket of buckets) {
        if (tx.date >= bucket.startISO && tx.date <= bucket.endISO) {
          if (tx.type === 'income') bucket.income += amt;
          else if (isCountedExpenseTransaction(tx)) bucket.expenses += amt;
          break;
        }
      }
    }

    return buckets.map((b) => ({
      monthKey: b.startISO,
      label: formatWeekShortLabel(b.startISO, language),
      income: b.income,
      expenses: b.expenses,
      net: b.income - b.expenses,
    }));
  }

  const keys: string[] = [];
  for (let i = periodsCount - 1; i >= 0; i--) {
    keys.push(shiftMonthKey(referenceMonthKey, -i));
  }

  const buckets = keys.map((k) => {
    const range = getPeriodDateRange('monthly', k, `${k}-01`, paydayDay);
    return {
      monthKey: k,
      startISO: range.startISO,
      endISO: range.endISO,
      income: 0,
      expenses: 0,
    };
  });

  for (const tx of transactions) {
    const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
    const amt = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
    for (const bucket of buckets) {
      if (tx.date >= bucket.startISO && tx.date <= bucket.endISO) {
        if (tx.type === 'income') bucket.income += amt;
        else if (isCountedExpenseTransaction(tx)) bucket.expenses += amt;
        break;
      }
    }
  }

  return buckets.map((b) => ({
    monthKey: b.monthKey,
    label: formatMonthLabel(b.monthKey, true, language, paydayDay),
    income: b.income,
    expenses: b.expenses,
    net: b.income - b.expenses,
  }));
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  amount: number;
  sharePct: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string,
  language: LanguageCode = 'en',
  periodMode: DashboardPeriodMode = 'monthly',
  weekStartISO?: string,
  options?: {
    accounts?: Account[];
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    paydayDay?: number;
  }
): CategoryBreakdownItem[] {
  const displayCurrency = options?.displayCurrency ?? 'USD';
  const rates = options?.exchangeRates;
  const paydayDay = clampPaydayDay(options?.paydayDay);
  const accountCurrencies = options?.accounts
    ? buildAccountCurrencyMap(options.accounts, displayCurrency)
    : undefined;

  const totals = new Map<string, number>();
  let totalSpent = 0;
  const range = getPeriodDateRange(
    periodMode,
    monthKey,
    weekStartISO ?? getWeekStartISO(`${monthKey}-01`),
    paydayDay
  );

  for (const tx of transactions) {
    if (!isCountedExpenseTransaction(tx)) continue;
    if (tx.date < range.startISO || tx.date > range.endISO) continue;
    const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
    const convertedAmount = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
    totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + convertedAmount);
    totalSpent += convertedAmount;
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const items: CategoryBreakdownItem[] = [];

  for (const [categoryId, amount] of totals.entries()) {
    const cat = categoryMap.get(categoryId);
    items.push({
      categoryId,
      name: cat ? localizeCategoryName(cat, language) : language === 'mn' ? 'Ангилалгүй' : 'Uncategorized',
      color: cat?.color ?? '#94A3B8',
      amount,
      sharePct: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
    });
  }

  return items.sort((a, b) => b.amount - a.amount);
}

export function isFixedExpenseTransaction(
  tx: Transaction,
  subscriptions: Subscription[] = [],
  loans: Loan[] = []
): boolean {
  if (tx.loanId) return true;
  if (tx.recurringId) {
    const matched = subscriptions.find((s) => s.id === tx.recurringId);
    if (!matched || getNormalizedRecurringKind(matched) === 'expense') return true;
  }
  if (tx.categoryId === 'cat_housing' || tx.categoryId === 'cat_utilities') return true;
  const merchantLower = tx.merchant.trim().toLowerCase();
  if (!merchantLower) return false;
  if (
    subscriptions.some(
      (s) =>
        s.active &&
        getNormalizedRecurringKind(s) === 'expense' &&
        s.name.trim().toLowerCase() === merchantLower
    )
  ) {
    return true;
  }
  if (loans.some((l) => l.name.trim().toLowerCase() === merchantLower)) {
    return true;
  }
  return false;
}

export interface FixedVsDiscretionaryBreakdown {
  fixedAmount: number;
  discretionaryAmount: number;
  totalExpenses: number;
  fixedSharePct: number;
  discretionarySharePct: number;
  fixedCount: number;
  discretionaryCount: number;
}

export function computeFixedVsDiscretionaryBreakdown(
  transactions: Transaction[],
  subscriptions: Subscription[],
  loans: Loan[],
  monthKey: string,
  periodMode: DashboardPeriodMode = 'monthly',
  weekStartISO?: string,
  options?: {
    accounts?: Account[];
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    paydayDay?: number;
  }
): FixedVsDiscretionaryBreakdown {
  const displayCurrency = options?.displayCurrency ?? 'USD';
  const rates = options?.exchangeRates;
  const paydayDay = clampPaydayDay(options?.paydayDay);
  const accountCurrencies = options?.accounts
    ? buildAccountCurrencyMap(options.accounts, displayCurrency)
    : undefined;
  const range = getPeriodDateRange(
    periodMode,
    monthKey,
    weekStartISO ?? getWeekStartISO(`${monthKey}-01`),
    paydayDay
  );

  let fixedAmount = 0;
  let discretionaryAmount = 0;
  let fixedCount = 0;
  let discretionaryCount = 0;

  for (const tx of transactions) {
    if (!isCountedExpenseTransaction(tx)) continue;
    if (tx.date < range.startISO || tx.date > range.endISO) continue;
    const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
    const amt = convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
    if (isFixedExpenseTransaction(tx, subscriptions, loans)) {
      fixedAmount += amt;
      fixedCount += 1;
    } else {
      discretionaryAmount += amt;
      discretionaryCount += 1;
    }
  }

  // Include active subscriptions/recurring items not yet paid in this period
  const effectiveWeekStart = weekStartISO ?? getWeekStartISO(`${monthKey}-01`);
  const subPeriodMode: PeriodMode = periodMode === 'weekly' ? 'weekly' : 'monthly';
  for (const sub of subscriptions) {
    if (!sub.active) continue;
    if (getNormalizedRecurringKind(sub) === 'income') continue;
    const paid = isRecurringPaidInPeriod(
      sub,
      transactions,
      subPeriodMode,
      monthKey,
      effectiveWeekStart,
      paydayDay
    );
    if (!paid) {
      const subAmt = getProratedRecurringAmount(sub, subPeriodMode, {
        accountCurrencyMap: accountCurrencies,
        displayCurrency,
        exchangeRates: rates,
        monthKey,
      });
      if (subAmt > 0) {
        fixedAmount += subAmt;
        fixedCount += 1;
      }
    }
  }

  const totalExpenses = fixedAmount + discretionaryAmount;
  const fixedSharePct = totalExpenses > 0 ? (fixedAmount / totalExpenses) * 100 : 0;
  const discretionarySharePct = totalExpenses > 0 ? 100 - fixedSharePct : 0;

  return {
    fixedAmount,
    discretionaryAmount,
    totalExpenses,
    fixedSharePct,
    discretionarySharePct,
    fixedCount,
    discretionaryCount,
  };
}

export interface BudgetStatus {
  budget: Budget;
  category: Category | undefined;
  targetLimit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  severity: 'normal' | 'warning' | 'exceeded';
  dailySafeToSpend: number;
  daysRemaining: number;
  spendableDaysRemaining: number;
  totalDaysInPeriod: number;
  isPeriodClosed: boolean;
}

export function computeBudgetStatus(
  budget: Budget,
  categories: Category[],
  transactions: Transaction[],
  monthKey: string,
  now: Date = new Date(),
  periodMode: PeriodMode = 'monthly',
  weekStartISO?: string,
  options?: {
    accounts?: Account[];
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    paydayDay?: number;
  }
): BudgetStatus {
  const displayCurrency = options?.displayCurrency ?? 'USD';
  const rates = options?.exchangeRates;
  const paydayDay = clampPaydayDay(options?.paydayDay);
  const accountCurrencies = options?.accounts
    ? buildAccountCurrencyMap(options.accounts, displayCurrency)
    : undefined;

  const category = categories.find((c) => c.id === budget.categoryId);
  const resolvedWeekStart = weekStartISO ?? getWeekStartISO(`${monthKey}-01`);
  const periodInfo = computePeriodDaysInfo(periodMode, monthKey, resolvedWeekStart, paydayDay, now);

  let spent = 0;
  for (const tx of transactions) {
    if (
      isCountedExpenseTransaction(tx) &&
      tx.categoryId === budget.categoryId &&
      tx.date >= periodInfo.startISO &&
      tx.date <= periodInfo.endISO
    ) {
      const txCurrency = getTransactionCurrency(tx, accountCurrencies, displayCurrency);
      spent += convertCurrency(tx.amount, txCurrency, displayCurrency, rates);
    }
  }

  // Adjust weekly budget target to the exact number of days in the selected month & year
  const monthDaysCount = getDaysInMonth(monthKey);
  const weeksInSelectedMonth = monthDaysCount / 7;
  const targetLimit =
    periodMode === 'weekly'
      ? Math.round((budget.limit / weeksInSelectedMonth) * 100) / 100
      : budget.limit;
  const remaining = targetLimit - spent;
  const percentUsed = targetLimit > 0 ? (spent / targetLimit) * 100 : 0;
  const severity: 'normal' | 'warning' | 'exceeded' =
    percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'normal';

  const daysRemaining = periodInfo.daysLeft;
  const spendableDaysRemaining = periodInfo.spendableDaysRemaining;
  const dailySafeToSpend =
    remaining > 0 && spendableDaysRemaining > 0 ? remaining / spendableDaysRemaining : 0;

  return {
    budget,
    category,
    targetLimit,
    spent,
    remaining,
    percentUsed,
    severity,
    dailySafeToSpend,
    daysRemaining,
    spendableDaysRemaining,
    totalDaysInPeriod: periodInfo.totalDays,
    isPeriodClosed: periodInfo.isPastPeriod,
  };
}

export function getNormalizedRecurringKind(
  sub: Pick<Subscription, 'kind' | 'group'>
): RecurringKind {
  if (sub.kind === 'income' || sub.group === 'income') return 'income';
  return 'expense';
}

export function getNormalizedRecurringGroup(
  sub: Pick<Subscription, 'group' | 'kind'>
): RecurringGroup {
  if (sub.kind === 'income' || sub.group === 'income') return 'income';
  if (sub.group === 'housing_utilities' || sub.group === 'memberships' || sub.group === 'subscriptions') {
    return sub.group;
  }
  return 'subscriptions';
}

export function getNormalizedRecurringFrequency(
  sub: Pick<Subscription, 'frequency'>
): RecurringFrequency {
  return sub.frequency === 'weekly' ? 'weekly' : 'monthly';
}

export function getNormalizedWeekday(sub: Pick<Subscription, 'billingDayOfWeek'>): number {
  const d = Number(sub.billingDayOfWeek ?? 1);
  if (!Number.isInteger(d) || d < 1 || d > 7) return 1;
  return d;
}

export function getNormalizedTotalMonths(
  sub: Pick<Subscription, 'frequency' | 'totalMonths'>
): number {
  if (getNormalizedRecurringFrequency(sub) === 'weekly') return 0;
  const raw = Number(sub.totalMonths ?? 0);
  if (!Number.isInteger(raw) || raw < 1) return 0;
  return Math.min(120, raw);
}

export function isSubscriptionAutoPayEnabled(sub: Pick<Subscription, 'autoPay'>): boolean {
  return sub.autoPay !== false;
}

export function doesTransactionMatchSubscription(
  tx: Transaction,
  sub: Pick<Subscription, 'id' | 'name' | 'kind' | 'group'>
): boolean {
  const kind = getNormalizedRecurringKind(sub);
  if (kind === 'income') {
    if (tx.type !== 'income') return false;
  } else if (!isCountedExpenseTransaction(tx)) {
    return false;
  }
  if (tx.recurringId) {
    return tx.recurringId === sub.id;
  }
  const subNameLower = sub.name.trim().toLowerCase();
  return Boolean(subNameLower) && tx.merchant.trim().toLowerCase() === subNameLower;
}

export function getSubscriptionChargedCount(
  sub: Pick<Subscription, 'id' | 'name' | 'kind' | 'group'>,
  transactions: Transaction[]
): number {
  let count = 0;
  for (const tx of transactions) {
    if (doesTransactionMatchSubscription(tx, sub)) {
      count += 1;
    }
  }
  return count;
}

export function isSubscriptionCompleted(
  sub: Pick<Subscription, 'id' | 'name' | 'kind' | 'group' | 'frequency' | 'totalMonths'>,
  transactions: Transaction[]
): boolean {
  const totalMonths = getNormalizedTotalMonths(sub);
  if (totalMonths <= 0) return false;
  return getSubscriptionChargedCount(sub, transactions) >= totalMonths;
}

export interface AutoChargeCheckResult {
  eligible: boolean;
  kind: RecurringKind;
  chargeDateISO: string;
  accountId: string;
  categoryId: string;
  chargedCount: number;
  totalMonths: number;
}

export function shouldAutoChargeRecurringToday(
  sub: Subscription,
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  now: Date = new Date()
): AutoChargeCheckResult {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayISO = getTodayISO(today);
  const kind = getNormalizedRecurringKind(sub);
  const totalMonths = getNormalizedTotalMonths(sub);
  const chargedCount = getSubscriptionChargedCount(sub, transactions);
  const status = computeSubscriptionStatus(sub, today);

  if (
    !sub.active ||
    !isSubscriptionAutoPayEnabled(sub) ||
    (totalMonths > 0 && chargedCount >= totalMonths) ||
    !status.isDueToday
  ) {
    return {
      eligible: false,
      kind,
      chargeDateISO: todayISO,
      accountId: sub.accountId,
      categoryId: sub.categoryId,
      chargedCount,
      totalMonths,
    };
  }

  const targetAccount = accounts.find((a) => a.id === sub.accountId && !a.archived);
  if (!targetAccount) {
    return {
      eligible: false,
      kind,
      chargeDateISO: todayISO,
      accountId: sub.accountId,
      categoryId: sub.categoryId,
      chargedCount,
      totalMonths,
    };
  }

  const matchedCat =
    kind === 'income'
      ? (sub.categoryId ? categories.find((c) => c.id === sub.categoryId && c.type === 'income') : undefined) ??
        categories.find((c) => c.id === 'cat_salary' && c.type === 'income') ??
        categories.find((c) => c.type === 'income')
      : (sub.categoryId ? categories.find((c) => c.id === sub.categoryId && c.type === 'expense') : undefined) ??
        categories.find((c) => c.id === 'cat_utilities' && c.type === 'expense') ??
        categories.find((c) => c.type === 'expense');

  if (!matchedCat) {
    return {
      eligible: false,
      kind,
      chargeDateISO: todayISO,
      accountId: targetAccount.id,
      categoryId: sub.categoryId,
      chargedCount,
      totalMonths,
    };
  }

  const frequency = getNormalizedRecurringFrequency(sub);
  const subNameLower = sub.name.trim().toLowerCase();

  let alreadyChargedForCycle = false;
  if (frequency === 'weekly') {
    const weekStartISO = getWeekStartISO(todayISO);
    const weekEndISO = getWeekEndISO(weekStartISO);
    alreadyChargedForCycle = transactions.some(
      (tx) =>
        tx.date >= weekStartISO &&
        tx.date <= weekEndISO &&
        doesTransactionMatchSubscription(tx, sub)
    );
  } else {
    const monthKey = todayISO.slice(0, 7);
    alreadyChargedForCycle = transactions.some((tx) => {
      if (kind === 'income') {
        if (tx.type !== 'income') return false;
      } else if (!isCountedExpenseTransaction(tx)) {
        return false;
      }
      if (tx.recurringId && tx.recurringId === sub.id) {
        return tx.date.slice(0, 7) === monthKey;
      }
      return (
        !tx.recurringId &&
        tx.date === todayISO &&
        Boolean(subNameLower) &&
        tx.merchant.trim().toLowerCase() === subNameLower
      );
    });
  }

  return {
    eligible: !alreadyChargedForCycle,
    kind,
    chargeDateISO: todayISO,
    accountId: targetAccount.id,
    categoryId: matchedCat.id,
    chargedCount,
    totalMonths,
  };
}

export interface SubscriptionStatus {
  subscription: Subscription;
  nextRenewalDateISO: string;
  daysUntilRenewal: number;
  effectiveBillingDay: number;
  daysInBillingMonth: number;
  wasClampedToMonthEnd: boolean;
  isDueToday: boolean;
  isDueSoon: boolean;
}

export function computeSubscriptionStatus(
  subscription: Subscription,
  now: Date = new Date()
): SubscriptionStatus {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayISO = getTodayISO(today);
  const frequency = getNormalizedRecurringFrequency(subscription);
  let nextDate: Date;
  let effectiveBillingDay = subscription.billingDay || 1;
  let daysInBillingMonth = getDaysInYearMonth(today.getFullYear(), today.getMonth() + 1);

  if (frequency === 'weekly') {
    const targetWeekday = getNormalizedWeekday(subscription);
    const todayWeekday = getIsoWeekday(today);
    const deltaDays = (targetWeekday - todayWeekday + 7) % 7;
    nextDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + deltaDays);
    effectiveBillingDay = nextDate.getDate();
    daysInBillingMonth = getDaysInYearMonth(nextDate.getFullYear(), nextDate.getMonth() + 1);
  } else {
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const candidateDay = clampDayToMonth(currentYear, currentMonth, subscription.billingDay);
    nextDate = new Date(currentYear, currentMonth, candidateDay);
    effectiveBillingDay = candidateDay;
    daysInBillingMonth = getDaysInYearMonth(currentYear, currentMonth + 1);

    if (nextDate.getTime() < today.getTime()) {
      const nextMonthDate = new Date(currentYear, currentMonth + 1, 1);
      const nextYear = nextMonthDate.getFullYear();
      const nextMonth = nextMonthDate.getMonth();
      const clampedNextDay = clampDayToMonth(nextYear, nextMonth, subscription.billingDay);
      nextDate = new Date(nextYear, nextMonth, clampedNextDay);
      effectiveBillingDay = clampedNextDay;
      daysInBillingMonth = getDaysInYearMonth(nextYear, nextMonth + 1);
    }
  }

  const nextRenewalDateISO = getTodayISO(nextDate);
  const daysUntilRenewal = Math.max(0, diffCalendarDays(todayISO, nextRenewalDateISO));
  const isDueToday = subscription.active && daysUntilRenewal === 0;
  const isDueSoon =
    subscription.active &&
    daysUntilRenewal >= 0 &&
    daysUntilRenewal <= subscription.remindDaysBefore;

  return {
    subscription,
    nextRenewalDateISO,
    daysUntilRenewal,
    effectiveBillingDay,
    daysInBillingMonth,
    wasClampedToMonthEnd:
      frequency === 'monthly' && (subscription.billingDay ?? 1) > daysInBillingMonth,
    isDueToday,
    isDueSoon,
  };
}

export function getUpcomingRenewalAlerts(
  subscriptions: Subscription[],
  now: Date = new Date(),
  transactions?: Transaction[]
): SubscriptionStatus[] {
  return subscriptions
    .filter((sub) => !transactions || !isSubscriptionCompleted(sub, transactions))
    .map((sub) => computeSubscriptionStatus(sub, now))
    .filter((st) => st.isDueSoon)
    .sort((a, b) => a.daysUntilRenewal - b.daysUntilRenewal);
}

export function getOccurrenceDatesInPeriod(
  sub: Subscription,
  periodMode: PeriodMode,
  selectedMonth: string,
  selectedWeekStartISO: string,
  paydayDay = 1
): string[] {
  const frequency = getNormalizedRecurringFrequency(sub);
  const range = getPeriodDateRange(periodMode, selectedMonth, selectedWeekStartISO, paydayDay);
  const start = parseISODateLocal(range.startISO);

  const dates: string[] = [];
  const totalDays = Math.max(1, diffCalendarDays(range.startISO, range.endISO) + 1);

  for (let offset = 0; offset < totalDays; offset++) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    if (frequency === 'weekly') {
      if (getIsoWeekday(dt) === getNormalizedWeekday(sub)) {
        dates.push(getTodayISO(dt));
      }
    } else {
      const clampedDay = clampDayToMonth(dt.getFullYear(), dt.getMonth(), sub.billingDay);
      if (dt.getDate() === clampedDay) {
        dates.push(getTodayISO(dt));
      }
    }
  }

  return dates;
}

export function isRecurringPaidInPeriod(
  sub: Subscription,
  transactions: Transaction[],
  periodMode: PeriodMode,
  selectedMonth: string,
  selectedWeekStartISO: string,
  paydayDay = 1
): boolean {
  if (!sub.active && !isSubscriptionCompleted(sub, transactions)) return false;
  const dueDates = getOccurrenceDatesInPeriod(
    sub,
    periodMode,
    selectedMonth,
    selectedWeekStartISO,
    paydayDay
  );
  if (dueDates.length === 0) return false;

  const { startISO, endISO } = getPeriodDateRange(
    periodMode,
    selectedMonth,
    selectedWeekStartISO,
    paydayDay
  );
  const matchedCount = transactions.filter((tx) => {
    if (tx.date < startISO || tx.date > endISO) return false;
    return doesTransactionMatchSubscription(tx, sub);
  }).length;

  return matchedCount >= dueDates.length;
}

const DEFAULT_WEEKS_PER_MONTH = 52 / 12;

export function getProratedRecurringAmount(
  sub: Subscription,
  periodMode: PeriodMode,
  options?: {
    accountCurrencyMap?: Record<string, CurrencyCode>;
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    monthKey?: string;
  }
): number {
  const frequency = getNormalizedRecurringFrequency(sub);
  const weeksInMonth = options?.monthKey
    ? getDaysInMonth(options.monthKey) / 7
    : DEFAULT_WEEKS_PER_MONTH;
  const raw =
    periodMode === 'monthly'
      ? frequency === 'weekly'
        ? sub.amount * weeksInMonth
        : sub.amount
      : frequency === 'monthly'
        ? sub.amount / weeksInMonth
        : sub.amount;

  if (!options?.displayCurrency) return raw;
  const subCur =
    sub.currency ??
    (sub.accountId ? options.accountCurrencyMap?.[sub.accountId] : undefined) ??
    options.displayCurrency;
  return convertCurrency(raw, subCur, options.displayCurrency, options.exchangeRates);
}

export interface RecurringGroupTotals {
  income: number;
  housing_utilities: number;
  memberships: number;
  subscriptions: number;
  total: number;
  net: number;
}

export function computeRecurringGroupTotals(
  subscriptions: Subscription[],
  periodMode: PeriodMode,
  options?: {
    accounts?: Account[];
    displayCurrency?: CurrencyCode;
    exchangeRates?: Partial<ExchangeRatesMap> | null;
    monthKey?: string;
    transactions?: Transaction[];
  }
): RecurringGroupTotals {
  const displayCurrency = options?.displayCurrency;
  const accountCurrencyMap =
    options?.accounts && displayCurrency
      ? buildAccountCurrencyMap(options.accounts, displayCurrency)
      : undefined;

  const totals: RecurringGroupTotals = {
    income: 0,
    housing_utilities: 0,
    memberships: 0,
    subscriptions: 0,
    total: 0,
    net: 0,
  };
  for (const sub of subscriptions) {
    if (!sub.active) continue;
    if (options?.transactions && isSubscriptionCompleted(sub, options.transactions)) continue;
    const grp = getNormalizedRecurringGroup(sub);
    const amt = getProratedRecurringAmount(sub, periodMode, {
      accountCurrencyMap,
      displayCurrency,
      exchangeRates: options?.exchangeRates,
      monthKey: options?.monthKey,
    });
    totals[grp] += amt;
    if (grp !== 'income') {
      totals.total += amt;
    }
  }
  totals.income = Math.round(totals.income * 100) / 100;
  totals.housing_utilities = Math.round(totals.housing_utilities * 100) / 100;
  totals.memberships = Math.round(totals.memberships * 100) / 100;
  totals.subscriptions = Math.round(totals.subscriptions * 100) / 100;
  totals.total = Math.round(totals.total * 100) / 100;
  totals.net = Math.round((totals.income - totals.total) * 100) / 100;
  return totals;
}

export interface LoanDueStatus {
  nextDueDateISO: string;
  effectiveDueDay: number;
  daysUntilDue: number;
  daysInDueMonth: number;
  wasClampedToMonthEnd: boolean;
  isDueToday: boolean;
  isDueSoon: boolean;
}

export function computeLoanDueStatus(
  loan: Pick<Loan, 'dueDay' | 'remainingBalance'>,
  now: Date = new Date()
): LoanDueStatus {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayISO = getTodayISO(today);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const rawDueDay = Math.max(1, Math.min(31, Math.trunc(loan.dueDay || 1)));

  let effectiveDueDay = clampDayToMonth(currentYear, currentMonth, rawDueDay);
  let daysInDueMonth = getDaysInYearMonth(currentYear, currentMonth + 1);
  let nextDate = new Date(currentYear, currentMonth, effectiveDueDay);

  if (nextDate.getTime() < today.getTime()) {
    const nextMonthDate = new Date(currentYear, currentMonth + 1, 1);
    const nextYear = nextMonthDate.getFullYear();
    const nextMonth = nextMonthDate.getMonth();
    effectiveDueDay = clampDayToMonth(nextYear, nextMonth, rawDueDay);
    daysInDueMonth = getDaysInYearMonth(nextYear, nextMonth + 1);
    nextDate = new Date(nextYear, nextMonth, effectiveDueDay);
  }

  const nextDueDateISO = getTodayISO(nextDate);
  const daysUntilDue = Math.max(0, diffCalendarDays(todayISO, nextDueDateISO));
  const isActive = loan.remainingBalance > 0;

  return {
    nextDueDateISO,
    effectiveDueDay,
    daysUntilDue,
    daysInDueMonth,
    wasClampedToMonthEnd: rawDueDay > daysInDueMonth,
    isDueToday: isActive && daysUntilDue === 0,
    isDueSoon: isActive && daysUntilDue >= 0 && daysUntilDue <= 5,
  };
}

export function estimateLoanMonthsRemaining(
  remainingBalance: number,
  annualRatePct: number,
  monthlyPayment: number
): number | null {
  if (remainingBalance <= 0) return 0;
  if (monthlyPayment <= 0) return null;
  const monthlyRate = Math.max(0, annualRatePct) / 100 / 12;
  if (monthlyRate === 0) {
    return Math.ceil(remainingBalance / monthlyPayment);
  }
  const monthlyInterest = remainingBalance * monthlyRate;
  if (monthlyPayment <= monthlyInterest) {
    return null;
  }
  const months = -Math.log(1 - (remainingBalance * monthlyRate) / monthlyPayment) / Math.log(1 + monthlyRate);
  if (!Number.isFinite(months) || months < 0) return null;
  return Math.ceil(months);
}

export function getEffectiveGoalCurrentAmount(
  goal: Pick<Goal, 'currentAmount' | 'currency' | 'linkedAccountId' | 'syncWithAccount'>,
  accounts: Account[],
  exchangeRates?: Partial<ExchangeRatesMap> | null,
  fallbackCurrency: CurrencyCode = 'USD'
): number {
  if (goal.syncWithAccount && goal.linkedAccountId) {
    const linkedAcc = accounts.find((a) => a.id === goal.linkedAccountId);
    if (linkedAcc) {
      const accCur = linkedAcc.currency ?? fallbackCurrency;
      const converted = convertCurrency(
        Math.max(0, linkedAcc.balance),
        accCur,
        goal.currency,
        exchangeRates
      );
      return Math.round(Math.max(0, converted) * 100) / 100;
    }
  }
  return Math.max(0, goal.currentAmount);
}

export function syncLinkedGoalsList(
  goals: Goal[],
  accounts: Account[],
  exchangeRates?: Partial<ExchangeRatesMap> | null,
  fallbackCurrency: CurrencyCode = 'USD'
): Goal[] {
  return goals.map((goal) => {
    if (!goal.syncWithAccount || !goal.linkedAccountId) return goal;
    const effective = getEffectiveGoalCurrentAmount(
      goal,
      accounts,
      exchangeRates,
      fallbackCurrency
    );
    return effective === goal.currentAmount ? goal : { ...goal, currentAmount: effective };
  });
}

export interface AccountRecurringCommitment {
  accountId: string;
  monthlyTotal: number;
  remainingDueInMonth: number;
  shortfall: number;
  recurringCount: number;
}

export function computeAccountRecurringCommitments(
  accounts: Account[],
  subscriptions: Subscription[],
  transactions: Transaction[],
  fallbackCurrency: CurrencyCode = 'USD',
  exchangeRates?: Partial<ExchangeRatesMap> | null,
  now: Date = new Date()
): Record<string, AccountRecurringCommitment> {
  const monthKey = getMonthKey(now);
  const accountCurrencyMap = buildAccountCurrencyMap(accounts, fallbackCurrency);
  const result: Record<string, AccountRecurringCommitment> = {};

  for (const acc of accounts) {
    result[acc.id] = {
      accountId: acc.id,
      monthlyTotal: 0,
      remainingDueInMonth: 0,
      shortfall: 0,
      recurringCount: 0,
    };
  }

  for (const sub of subscriptions) {
    if (!sub.active || !sub.accountId) continue;
    if (getNormalizedRecurringKind(sub) === 'income') continue;
    const acc = accounts.find((a) => a.id === sub.accountId && !a.archived);
    if (!acc) continue;
    if (isSubscriptionCompleted(sub, transactions)) continue;

    const accCur = acc.currency ?? fallbackCurrency;
    const subCur = sub.currency ?? accountCurrencyMap[acc.id] ?? fallbackCurrency;

    const proratedInAccCur = getProratedRecurringAmount(sub, 'monthly', {
      accountCurrencyMap,
      displayCurrency: accCur,
      exchangeRates,
      monthKey,
    });

    const occurrences = getOccurrenceDatesInPeriod(sub, 'monthly', monthKey, monthKey);
    const totalMonths = getNormalizedTotalMonths(sub);
    const chargedSoFar = getSubscriptionChargedCount(sub, transactions);
    const remainingCap =
      totalMonths > 0 ? Math.max(0, totalMonths - chargedSoFar) : occurrences.length;

    const startISO = `${monthKey}-01`;
    const endISO = `${monthKey}-${String(getDaysInMonth(monthKey)).padStart(2, '0')}`;
    const paidInMonthCount = transactions.filter(
      (tx) =>
        tx.date >= startISO &&
        tx.date <= endISO &&
        doesTransactionMatchSubscription(tx, sub)
    ).length;

    const unpaidCount = Math.min(
      remainingCap,
      Math.max(0, occurrences.length - paidInMonthCount)
    );
    const unpaidPerOccAccCur = convertCurrency(sub.amount, subCur, accCur, exchangeRates);
    const unpaidInAccCur = unpaidPerOccAccCur * unpaidCount;

    result[acc.id].recurringCount += 1;
    result[acc.id].monthlyTotal += proratedInAccCur;
    result[acc.id].remainingDueInMonth += unpaidInAccCur;
  }

  for (const acc of accounts) {
    const entry = result[acc.id];
    entry.monthlyTotal = Math.round(entry.monthlyTotal * 100) / 100;
    entry.remainingDueInMonth = Math.round(entry.remainingDueInMonth * 100) / 100;
    const available = Math.max(0, acc.balance);
    entry.shortfall = Math.round(Math.max(0, entry.remainingDueInMonth - available) * 100) / 100;
  }

  return result;
}

export function isLoanAutoPayEnabled(loan: Pick<Loan, 'autoPay'>): boolean {
  return loan.autoPay === true;
}

export interface AutoPayLoanCheckResult {
  eligible: boolean;
  chargeDateISO: string;
  accountId: string;
  categoryId: string;
  paymentAmount: number;
}

export function shouldAutoPayLoanToday(
  loan: Loan,
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  now: Date = new Date()
): AutoPayLoanCheckResult {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayISO = getTodayISO(today);
  const dueStatus = computeLoanDueStatus(loan, today);

  if (
    loan.remainingBalance <= 0 ||
    loan.monthlyPayment <= 0 ||
    !isLoanAutoPayEnabled(loan) ||
    !dueStatus.isDueToday
  ) {
    return {
      eligible: false,
      chargeDateISO: todayISO,
      accountId: loan.linkedAccountId,
      categoryId: '',
      paymentAmount: 0,
    };
  }

  const targetAccount = accounts.find((a) => a.id === loan.linkedAccountId && !a.archived);
  if (!targetAccount) {
    return {
      eligible: false,
      chargeDateISO: todayISO,
      accountId: loan.linkedAccountId,
      categoryId: '',
      paymentAmount: 0,
    };
  }

  const matchedCat =
    categories.find((c) => c.id === 'cat_housing' && c.type === 'expense') ??
    categories.find((c) => c.type === 'expense');

  if (!matchedCat) {
    return {
      eligible: false,
      chargeDateISO: todayISO,
      accountId: targetAccount.id,
      categoryId: '',
      paymentAmount: 0,
    };
  }

  const monthKey = todayISO.slice(0, 7);
  const alreadyPaidThisMonth = transactions.some(
    (tx) =>
      tx.type === 'expense' &&
      tx.loanId === loan.id &&
      tx.date.slice(0, 7) === monthKey
  );

  const paymentAmount = Math.min(loan.monthlyPayment, loan.remainingBalance);

  return {
    eligible: !alreadyPaidThisMonth && paymentAmount > 0,
    chargeDateISO: todayISO,
    accountId: targetAccount.id,
    categoryId: matchedCat.id,
    paymentAmount: Math.round(paymentAmount * 100) / 100,
  };
}

export function sortTransactionsDesc(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
  });
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
  categories: Category[],
  accounts: Account[],
  language: LanguageCode = 'en'
): Transaction[] {
  const searchLower = filters.search.trim().toLowerCase();
  const catMap = new Map(
    categories.map((c) => [c.id, `${c.name} ${localizeCategoryName(c, language)}`.toLowerCase()])
  );
  const accMap = new Map(
    accounts.map((a) => [
      a.id,
      `${a.name} ${localizeBankName(a.bankName, language, a.customBankName)} ${a.accountNumber ?? ''}`.toLowerCase(),
    ])
  );

  const filtered = transactions.filter((tx) => {
    if (filters.type !== 'all' && tx.type !== filters.type) return false;
    if (filters.categoryId) {
      if (filters.categoryId === 'transfer') {
        if (tx.type !== 'transfer') return false;
      } else if (tx.categoryId !== filters.categoryId) {
        return false;
      }
    }
    if (filters.accountId && tx.accountId !== filters.accountId && tx.toAccountId !== filters.accountId) {
      return false;
    }
    if (filters.periodStartISO && tx.date < filters.periodStartISO) return false;
    if (filters.periodEndISO && tx.date > filters.periodEndISO) return false;
    if (filters.startDate) {
      if (filters.dateMatchMode === 'on') {
        if (tx.date !== filters.startDate) return false;
      } else if (tx.date < filters.startDate) {
        return false;
      }
    }
    if (filters.endDate && tx.date > filters.endDate) return false;
    if (searchLower) {
      const resolvedCat = catMap.get(tx.categoryId) ?? '';
      const catName =
        tx.type === 'transfer' ? `transfer шилжүүлэг ${resolvedCat}` : resolvedCat;
      const accName = accMap.get(tx.accountId) ?? '';
      const toAccName = tx.toAccountId ? accMap.get(tx.toAccountId) ?? '' : '';
      const hay = `${tx.merchant} ${tx.notes} ${catName} ${accName} ${toAccName}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  return sortTransactionsDesc(filtered);
}

export function formatShortDate(dateISO: string): string {
  if (!dateISO) return '';
  const parts = dateISO.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return `${m}/${d}/${y}`;
  }
  return dateISO;
}
