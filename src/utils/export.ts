import {
  Account,
  AccountType,
  BackupPayload,
  BANK_OPTIONS,
  BankCode,
  Budget,
  BusinessCategory,
  BusinessExpense,
  BusinessInvoice,
  BusinessVenture,
  Category,
  CategoryType,
  CURRENCIES,
  CurrencyCode,
  DEFAULT_USD_EXCHANGE_RATES,
  ExchangeRatesMap,
  Goal,
  GoalCategory,
  LanguageCode,
  Loan,
  LoanType,
  RecurringFrequency,
  RecurringGroup,
  RecurringKind,
  RecurringSubtype,
  Subscription,
  ThemeMode,
  Transaction,
  TransactionType,
} from '../types/finance';
import {
  CalendarCategory,
  EventRepeat,
  NoteBlockType,
  NoteFolder,
  PlannerEvent,
  PlannerHabit,
  PlannerNote,
  PlannerTask,
  TaskPriority,
  TaskStatus,
} from '../types/planner';

function escapeCsvCell(value: string): string {
  const sanitized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function transactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  fallbackCurrency: CurrencyCode
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const headers = [
    'Date',
    'Type',
    'Merchant',
    'Category',
    'Account',
    'Destination Account',
    'Amount',
    'Currency',
    'Notes',
  ];

  const rows = transactions.map((tx) => {
    const resolvedCatName = categoryMap.get(tx.categoryId);
    const categoryName =
      tx.type === 'transfer'
        ? tx.categoryId !== 'transfer' && resolvedCatName
          ? `Transfer · ${resolvedCatName}`
          : 'Transfer'
        : resolvedCatName ?? tx.categoryId;
    const srcAccount = accountMap.get(tx.accountId);
    const accountName = srcAccount?.name ?? tx.accountId;
    const toAccountName =
      tx.type === 'transfer'
        ? tx.toAccountId
          ? accountMap.get(tx.toAccountId)?.name ?? tx.toAccountId
          : 'External Recipient'
        : '';
    const isDebit =
      tx.type === 'expense' || (tx.type === 'transfer' && !tx.toAccountId && tx.categoryId !== 'transfer');
    const signedAmount = isDebit ? (-tx.amount).toFixed(2) : tx.amount.toFixed(2);
    const rowCurrency = tx.currency ?? srcAccount?.currency ?? fallbackCurrency;

    return [
      escapeCsvCell(tx.date),
      escapeCsvCell(tx.type),
      escapeCsvCell(tx.merchant),
      escapeCsvCell(categoryName),
      escapeCsvCell(accountName),
      escapeCsvCell(toAccountName),
      escapeCsvCell(signedAmount),
      escapeCsvCell(rowCurrency),
      escapeCsvCell(tx.notes),
    ].join(',');
  });

  return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

export function businessEntriesToCSV(
  entries: BusinessExpense[],
  ventures: BusinessVenture[],
  accounts: Account[],
  fallbackCurrency: CurrencyCode
): string {
  const ventureMap = new Map(ventures.map((v) => [v.id, v.name]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  const headers = [
    'Date',
    'Type',
    'Description',
    'Venture',
    'Category',
    'Account',
    'Amount',
    'Currency',
    'Notes',
  ];

  const rows = entries.map((entry) => {
    const resolvedType = entry.type === 'income' ? 'income' : 'expense';
    const ventureName = entry.ventureId ? (ventureMap.get(entry.ventureId) ?? entry.ventureId) : 'General Business';
    const accName = entry.accountId ? (accountMap.get(entry.accountId)?.name ?? entry.accountId) : '';
    const signedAmt = resolvedType === 'expense' ? (-entry.amount).toFixed(2) : entry.amount.toFixed(2);
    const cur = entry.currency ?? fallbackCurrency;
    return [
      escapeCsvCell(entry.date),
      escapeCsvCell(resolvedType),
      escapeCsvCell(entry.name),
      escapeCsvCell(ventureName),
      escapeCsvCell(entry.category),
      escapeCsvCell(accName),
      escapeCsvCell(signedAmt),
      escapeCsvCell(cur),
      escapeCsvCell(entry.notes ?? ''),
    ].join(',');
  });

  return `\uFEFF${[headers.join(','), ...rows].join('\r\n')}`;
}

export function createBackupJSON(
  currency: CurrencyCode,
  accounts: Account[],
  categories: Category[],
  transactions: Transaction[],
  budgets: Budget[],
  subscriptions: Subscription[] = [],
  language: LanguageCode = 'en',
  theme: ThemeMode = 'dark',
  options?: {
    paydayDay?: number;
    exchangeRates?: ExchangeRatesMap;
    goals?: Goal[];
    loans?: Loan[];
    ventures?: BusinessVenture[];
    invoices?: BusinessInvoice[];
    businessExpenses?: BusinessExpense[];
    plannerEvents?: PlannerEvent[];
    plannerTasks?: PlannerTask[];
    plannerNotes?: PlannerNote[];
    plannerHabits?: PlannerHabit[];
  }
): BackupPayload {
  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    currency,
    language,
    theme,
    paydayDay: options?.paydayDay ?? 1,
    exchangeRates: options?.exchangeRates ?? DEFAULT_USD_EXCHANGE_RATES,
    accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      currency: a.currency ?? currency,
      bankName: a.bankName ?? 'none',
      customBankName: a.customBankName ?? '',
      accountNumber: a.accountNumber ?? '',
      balance: a.balance,
      archived: a.archived,
    })),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      color: c.color,
      isDefault: c.isDefault,
    })),
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      amount: t.amount,
      currency: t.currency ?? currency,
      categoryId: t.categoryId,
      accountId: t.accountId,
      toAccountId: t.toAccountId,
      recurringId: t.recurringId ?? '',
      loanId: t.loanId ?? '',
      goalId: t.goalId ?? '',
      businessEntryId: t.businessEntryId ?? '',
      date: t.date,
      merchant: t.merchant,
      notes: t.notes,
    })),
    budgets: budgets.map((b) => ({
      id: b.id,
      categoryId: b.categoryId,
      limit: b.limit,
    })),
    subscriptions: subscriptions.map((s) => ({
      id: s.id,
      name: s.name,
      kind: s.kind === 'income' || s.group === 'income' ? 'income' : 'expense',
      group: s.kind === 'income' || s.group === 'income' ? 'income' : (s.group ?? 'subscriptions'),
      frequency: s.frequency ?? 'monthly',
      subtype: s.subtype ?? 'general',
      amount: s.amount,
      currency: s.currency ?? currency,
      billingDay: s.billingDay,
      billingDayOfWeek: s.billingDayOfWeek ?? 1,
      remindDaysBefore: s.remindDaysBefore,
      categoryId: s.categoryId,
      accountId: s.accountId,
      active: s.active,
      totalMonths: typeof s.totalMonths === 'number' && Number.isInteger(s.totalMonths) && s.totalMonths >= 0 && s.totalMonths <= 120 ? s.totalMonths : 0,
      autoPay: s.autoPay !== false,
      notes: s.notes,
    })),
    goals: (options?.goals ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category ?? 'general',
      targetAmount: g.targetAmount,
      currentAmount: g.currentAmount,
      currency: g.currency,
      targetDate: g.targetDate ?? '',
      linkedAccountId: g.linkedAccountId ?? '',
      syncWithAccount: Boolean(g.syncWithAccount),
      notes: g.notes ?? '',
    })),
    loans: (options?.loans ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      loanType: l.loanType,
      principalAmount: l.principalAmount,
      remainingBalance: l.remainingBalance,
      interestRate: l.interestRate,
      monthlyPayment: l.monthlyPayment,
      dueDay: l.dueDay,
      currency: l.currency,
      linkedAccountId: l.linkedAccountId ?? '',
      autoPay: l.autoPay === true,
      notes: l.notes ?? '',
    })),
    ventures: (options?.ventures ?? []).map((v) => ({
      id: v.id,
      name: v.name,
      description: v.description ?? '',
      status: v.status,
      currency: v.currency,
      targetRevenue: v.targetRevenue,
    })),
    invoices: (options?.invoices ?? []).map((inv) => ({
      id: inv.id,
      ventureId: inv.ventureId ?? '',
      clientName: inv.clientName,
      title: inv.title,
      amount: inv.amount,
      currency: inv.currency,
      status: inv.status,
      dueDate: inv.dueDate ?? '',
      issueDate: inv.issueDate ?? '',
      notes: inv.notes ?? '',
    })),
    businessExpenses: (options?.businessExpenses ?? []).map((be) => ({
      id: be.id,
      ventureId: be.ventureId ?? '',
      type: be.type === 'income' ? 'income' : 'expense',
      accountId: be.accountId ?? '',
      mirrorToLedger: Boolean(be.mirrorToLedger),
      name: be.name,
      amount: be.amount,
      currency: be.currency,
      category: be.category,
      date: be.date,
      taxDeductible: Boolean(be.taxDeductible),
      notes: be.notes ?? '',
    })),
    plannerEvents: (options?.plannerEvents ?? []).map((ev) => ({
      id: ev.id,
      title: ev.title,
      date: ev.date,
      endDate: ev.endDate ?? '',
      startTime: ev.startTime ?? '',
      endTime: ev.endTime ?? '',
      allDay: Boolean(ev.allDay),
      calendar: ev.calendar,
      repeat: ev.repeat,
      location: ev.location ?? '',
      notes: ev.notes ?? '',
      linkedNoteId: ev.linkedNoteId ?? '',
      linkedTaskId: ev.linkedTaskId ?? '',
      completed: Boolean(ev.completed),
    })),
    plannerTasks: (options?.plannerTasks ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description ?? '',
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate ?? '',
      dueTime: t.dueTime ?? '',
      project: t.project ?? '',
      tags: Array.isArray(t.tags) ? t.tags.slice(0, 8) : [],
      checklist: Array.isArray(t.checklist) ? t.checklist.slice(0, 20) : [],
      linkedNoteId: t.linkedNoteId ?? '',
      order: t.order ?? 0,
    })),
    plannerNotes: (options?.plannerNotes ?? []).map((n) => ({
      id: n.id,
      title: n.title,
      icon: n.icon ?? 'file-text',
      folder: n.folder,
      parentId: n.parentId ?? '',
      pinned: Boolean(n.pinned),
      archived: Boolean(n.archived),
      tags: Array.isArray(n.tags) ? n.tags.slice(0, 8) : [],
      linkedDate: n.linkedDate ?? '',
      blocks: Array.isArray(n.blocks) ? n.blocks.slice(0, 120) : [],
    })),
    plannerHabits: (options?.plannerHabits ?? []).map((h) => ({
      id: h.id,
      title: h.title,
      color: h.color,
      targetDaysPerWeek: h.targetDaysPerWeek,
      completedDates: Array.isArray(h.completedDates) ? h.completedDates.slice(0, 90) : [],
      archived: Boolean(h.archived),
      order: h.order ?? 0,
    })),
  };
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_ACC_NUM_RE = /^[a-zA-Z0-9 \-]{0,34}$/;
const VALID_CURRENCIES = new Set<CurrencyCode>(CURRENCIES.map((c) => c.code));
const VALID_LANGUAGES = new Set<LanguageCode>(['en', 'mn']);
const VALID_THEMES = new Set<ThemeMode>(['dark', 'light', 'glass']);
const VALID_BANKS = new Set<BankCode>([
  'other',
  'none',
  ...BANK_OPTIONS.map((b) => b.code),
]);
const VALID_ACCOUNT_TYPES = new Set<AccountType>([
  'checking',
  'savings',
  'virtual_card',
  'credit',
  'cash',
  'investment',
]);
const VALID_CATEGORY_TYPES = new Set<CategoryType>(['income', 'expense']);
const VALID_TX_TYPES = new Set<TransactionType>(['expense', 'income', 'transfer']);
const VALID_REC_GROUPS = new Set<RecurringGroup>(['income', 'subscriptions', 'memberships', 'housing_utilities']);
const VALID_REC_FREQS = new Set<RecurringFrequency>(['monthly', 'weekly']);
const VALID_REC_SUBTYPES = new Set<RecurringSubtype>([
  'general',
  'rent',
  'electricity',
  'water',
  'internet',
  'phone',
  'fitness',
  'software',
  'salary',
  'business',
  'freelance',
  'rental',
  'allowance',
]);
const VALID_GOAL_CATS = new Set<GoalCategory>(['emergency', 'housing', 'travel', 'education', 'general']);
const VALID_LOAN_TYPES = new Set<LoanType>(['mortgage', 'auto', 'personal', 'installment']);

export function parseAndValidateBackupJSON(rawText: string): {
  ok: true;
  data: BackupPayload;
} | {
  ok: false;
  error: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON file format.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup payload must be a JSON object.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1 && obj.version !== 2 && obj.version !== 3 && obj.version !== 4) {
    return { ok: false, error: 'Unsupported backup version. Expected version 1, 2, 3, or 4.' };
  }

  const currency = obj.currency as CurrencyCode;
  if (!VALID_CURRENCIES.has(currency)) {
    return { ok: false, error: 'Invalid or unsupported currency code in backup.' };
  }

  const language: LanguageCode = VALID_LANGUAGES.has(obj.language as LanguageCode)
    ? (obj.language as LanguageCode)
    : 'en';
  const theme: ThemeMode = VALID_THEMES.has(obj.theme as ThemeMode)
    ? (obj.theme as ThemeMode)
    : 'dark';
  const paydayDay =
    typeof obj.paydayDay === 'number' &&
    Number.isInteger(obj.paydayDay) &&
    obj.paydayDay >= 1 &&
    obj.paydayDay <= 28
      ? obj.paydayDay
      : 1;

  const rawRates =
    obj.exchangeRates && typeof obj.exchangeRates === 'object'
      ? (obj.exchangeRates as Record<string, unknown>)
      : {};
  const validRate = (val: unknown, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) && val > 0 && val <= 10000000 ? val : fallback;
  const exchangeRates: ExchangeRatesMap = {
    USD: 1,
    MNT: validRate(rawRates.MNT, DEFAULT_USD_EXCHANGE_RATES.MNT),
    EUR: validRate(rawRates.EUR, DEFAULT_USD_EXCHANGE_RATES.EUR),
    CNY: validRate(rawRates.CNY, DEFAULT_USD_EXCHANGE_RATES.CNY),
  };

  if (
    !Array.isArray(obj.accounts) ||
    !Array.isArray(obj.categories) ||
    !Array.isArray(obj.transactions) ||
    !Array.isArray(obj.budgets)
  ) {
    return { ok: false, error: 'Backup file is missing required collections.' };
  }

  const accountIds = new Set<string>();
  const accounts: BackupPayload['accounts'] = [];
  for (const item of obj.accounts) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed account record.' };
    const a = item as Record<string, unknown>;
    if (
      typeof a.id !== 'string' ||
      !VALID_ID_RE.test(a.id) ||
      typeof a.name !== 'string' ||
      a.name.trim().length < 1 ||
      a.name.length > 60 ||
      !VALID_ACCOUNT_TYPES.has(a.type as AccountType) ||
      typeof a.balance !== 'number' ||
      !Number.isFinite(a.balance) ||
      typeof a.archived !== 'boolean'
    ) {
      return { ok: false, error: 'Account entry failed validation checks.' };
    }
    const accCurrency: CurrencyCode = VALID_CURRENCIES.has(a.currency as CurrencyCode)
      ? (a.currency as CurrencyCode)
      : currency;
    const bankName: BankCode = VALID_BANKS.has(a.bankName as BankCode)
      ? (a.bankName as BankCode)
      : 'none';
    const customBankName =
      typeof a.customBankName === 'string' ? a.customBankName.trim().slice(0, 60) : '';
    const rawAccNum = typeof a.accountNumber === 'string' ? a.accountNumber.trim().replace(/\s+/g, ' ') : '';
    const accountNumber = VALID_ACC_NUM_RE.test(rawAccNum) ? rawAccNum : '';
    accountIds.add(a.id);
    accounts.push({
      id: a.id,
      name: a.name.trim(),
      type: a.type as AccountType,
      currency: accCurrency,
      bankName,
      customBankName: bankName === 'other' ? customBankName : '',
      accountNumber,
      balance: a.balance,
      archived: a.archived,
    });
  }

  const categoryIds = new Set<string>();
  const categories: BackupPayload['categories'] = [];
  for (const item of obj.categories) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed category record.' };
    const c = item as Record<string, unknown>;
    if (
      typeof c.id !== 'string' ||
      !VALID_ID_RE.test(c.id) ||
      typeof c.name !== 'string' ||
      c.name.trim().length < 1 ||
      c.name.length > 50 ||
      !VALID_CATEGORY_TYPES.has(c.type as CategoryType) ||
      typeof c.color !== 'string' ||
      !VALID_HEX_RE.test(c.color) ||
      typeof c.isDefault !== 'boolean'
    ) {
      return { ok: false, error: 'Category entry failed validation checks.' };
    }
    categoryIds.add(c.id);
    categories.push({
      id: c.id,
      name: c.name.trim(),
      type: c.type as CategoryType,
      color: c.color,
      isDefault: c.isDefault,
    });
  }

  const accCurrencyLookup = new Map(accounts.map((a) => [a.id, a.currency ?? currency]));

  const transactions: BackupPayload['transactions'] = [];
  for (const item of obj.transactions) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed transaction record.' };
    const t = item as Record<string, unknown>;
    if (
      typeof t.id !== 'string' ||
      !VALID_ID_RE.test(t.id) ||
      !VALID_TX_TYPES.has(t.type as TransactionType) ||
      typeof t.amount !== 'number' ||
      !Number.isFinite(t.amount) ||
      t.amount <= 0 ||
      typeof t.accountId !== 'string' ||
      !accountIds.has(t.accountId) ||
      typeof t.date !== 'string' ||
      !VALID_DATE_RE.test(t.date) ||
      typeof t.merchant !== 'string' ||
      t.merchant.trim().length < 1 ||
      t.merchant.length > 100
    ) {
      return { ok: false, error: 'Transaction entry failed validation checks.' };
    }

    const txType = t.type as TransactionType;
    const toAccountId = typeof t.toAccountId === 'string' ? t.toAccountId : '';
    const categoryId = typeof t.categoryId === 'string' ? t.categoryId : '';
    const notes = typeof t.notes === 'string' ? t.notes.slice(0, 500) : '';

    if (txType === 'transfer') {
      const hasValidDest = Boolean(toAccountId) && accountIds.has(toAccountId) && toAccountId !== t.accountId;
      const hasValidCat = categoryId === 'transfer' || categoryIds.has(categoryId);
      if (hasValidDest) {
        if (!hasValidCat) {
          return { ok: false, error: 'Transfer references unknown category.' };
        }
      } else if (toAccountId !== '' || !categoryIds.has(categoryId)) {
        return { ok: false, error: 'Transfer references invalid destination account or category.' };
      }
    } else if (!categoryIds.has(categoryId)) {
      return { ok: false, error: 'Transaction references unknown category.' };
    }

    const recurringId =
      typeof t.recurringId === 'string' && VALID_ID_RE.test(t.recurringId) ? t.recurringId : '';
    const loanId =
      typeof t.loanId === 'string' && VALID_ID_RE.test(t.loanId) ? t.loanId : '';
    const goalId =
      typeof t.goalId === 'string' && VALID_ID_RE.test(t.goalId) ? t.goalId : '';
    const businessEntryId =
      typeof t.businessEntryId === 'string' && VALID_ID_RE.test(t.businessEntryId)
        ? t.businessEntryId
        : '';
    const txCurrency: CurrencyCode = VALID_CURRENCIES.has(t.currency as CurrencyCode)
      ? (t.currency as CurrencyCode)
      : accCurrencyLookup.get(t.accountId) ?? currency;

    transactions.push({
      id: t.id,
      type: txType,
      amount: t.amount,
      currency: txCurrency,
      categoryId: txType === 'transfer' ? (categoryIds.has(categoryId) ? categoryId : 'transfer') : categoryId,
      accountId: t.accountId,
      toAccountId: txType === 'transfer' ? toAccountId : '',
      recurringId,
      loanId,
      goalId,
      businessEntryId,
      date: t.date,
      merchant: t.merchant.trim(),
      notes,
    });
  }

  const budgets: BackupPayload['budgets'] = [];
  for (const item of obj.budgets) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed budget record.' };
    const b = item as Record<string, unknown>;
    if (
      typeof b.id !== 'string' ||
      !VALID_ID_RE.test(b.id) ||
      typeof b.categoryId !== 'string' ||
      !categoryIds.has(b.categoryId) ||
      typeof b.limit !== 'number' ||
      !Number.isFinite(b.limit) ||
      b.limit <= 0
    ) {
      return { ok: false, error: 'Budget entry failed validation checks.' };
    }
    budgets.push({
      id: b.id,
      categoryId: b.categoryId,
      limit: b.limit,
    });
  }

  const subscriptions: NonNullable<BackupPayload['subscriptions']> = [];
  if (Array.isArray(obj.subscriptions)) {
    for (const item of obj.subscriptions) {
      if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed subscription record.' };
      const s = item as Record<string, unknown>;
      if (
        typeof s.id !== 'string' ||
        !VALID_ID_RE.test(s.id) ||
        typeof s.name !== 'string' ||
        s.name.trim().length < 1 ||
        s.name.length > 80 ||
        typeof s.amount !== 'number' ||
        !Number.isFinite(s.amount) ||
        s.amount <= 0 ||
        typeof s.billingDay !== 'number' ||
        !Number.isInteger(s.billingDay) ||
        s.billingDay < 1 ||
        s.billingDay > 31 ||
        typeof s.remindDaysBefore !== 'number' ||
        !Number.isInteger(s.remindDaysBefore) ||
        s.remindDaysBefore < 0 ||
        s.remindDaysBefore > 14 ||
        typeof s.active !== 'boolean'
      ) {
        return { ok: false, error: 'Subscription entry failed validation checks.' };
      }
      const catId = typeof s.categoryId === 'string' && categoryIds.has(s.categoryId) ? s.categoryId : '';
      const accId = typeof s.accountId === 'string' && accountIds.has(s.accountId) ? s.accountId : '';
      const notes = typeof s.notes === 'string' ? s.notes.slice(0, 300) : '';
      const kind: RecurringKind =
        s.kind === 'income' || s.group === 'income' ? 'income' : 'expense';
      const group: RecurringGroup =
        kind === 'income'
          ? 'income'
          : VALID_REC_GROUPS.has(s.group as RecurringGroup)
            ? (s.group as RecurringGroup)
            : 'subscriptions';
      const frequency: RecurringFrequency = VALID_REC_FREQS.has(s.frequency as RecurringFrequency)
        ? (s.frequency as RecurringFrequency)
        : 'monthly';
      const subtype: RecurringSubtype = VALID_REC_SUBTYPES.has(s.subtype as RecurringSubtype)
        ? (s.subtype as RecurringSubtype)
        : 'general';
      const billingDayOfWeek =
        typeof s.billingDayOfWeek === 'number' &&
        Number.isInteger(s.billingDayOfWeek) &&
        s.billingDayOfWeek >= 1 &&
        s.billingDayOfWeek <= 7
          ? s.billingDayOfWeek
          : 1;
      const subCurrency: CurrencyCode = VALID_CURRENCIES.has(s.currency as CurrencyCode)
        ? (s.currency as CurrencyCode)
        : (accId ? accCurrencyLookup.get(accId) : undefined) ?? currency;

      const totalMonths =
        typeof s.totalMonths === 'number' &&
        Number.isInteger(s.totalMonths) &&
        s.totalMonths >= 0 &&
        s.totalMonths <= 120
          ? s.totalMonths
          : 0;
      const autoPay = typeof s.autoPay === 'boolean' ? s.autoPay : true;

      subscriptions.push({
        id: s.id,
        name: s.name.trim(),
        kind,
        group,
        frequency,
        subtype,
        amount: s.amount,
        currency: subCurrency,
        billingDay: s.billingDay,
        billingDayOfWeek,
        remindDaysBefore: s.remindDaysBefore,
        categoryId: catId,
        accountId: accId,
        active: s.active,
        totalMonths,
        autoPay,
        notes,
      });
    }
  }

  const goals: NonNullable<BackupPayload['goals']> = [];
  if (Array.isArray(obj.goals)) {
    for (const item of obj.goals) {
      if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed goal record.' };
      const g = item as Record<string, unknown>;
      if (
        typeof g.id !== 'string' ||
        !VALID_ID_RE.test(g.id) ||
        typeof g.name !== 'string' ||
        g.name.trim().length < 1 ||
        g.name.length > 80 ||
        typeof g.targetAmount !== 'number' ||
        !Number.isFinite(g.targetAmount) ||
        g.targetAmount <= 0 ||
        typeof g.currentAmount !== 'number' ||
        !Number.isFinite(g.currentAmount) ||
        g.currentAmount < 0
      ) {
        return { ok: false, error: 'Goal entry failed validation checks.' };
      }
      const goalCat: GoalCategory = VALID_GOAL_CATS.has(g.category as GoalCategory)
        ? (g.category as GoalCategory)
        : 'general';
      const goalCur: CurrencyCode = VALID_CURRENCIES.has(g.currency as CurrencyCode)
        ? (g.currency as CurrencyCode)
        : currency;
      const targetDate =
        typeof g.targetDate === 'string' && VALID_DATE_RE.test(g.targetDate) ? g.targetDate : '';
      const linkedAccountId =
        typeof g.linkedAccountId === 'string' && accountIds.has(g.linkedAccountId)
          ? g.linkedAccountId
          : '';
      const notes = typeof g.notes === 'string' ? g.notes.slice(0, 300) : '';

      goals.push({
        id: g.id,
        name: g.name.trim(),
        category: goalCat,
        targetAmount: g.targetAmount,
        currentAmount: g.currentAmount,
        currency: goalCur,
        targetDate,
        linkedAccountId,
        syncWithAccount: typeof g.syncWithAccount === 'boolean' ? g.syncWithAccount && Boolean(linkedAccountId) : false,
        notes,
      });
    }
  }

  const loans: NonNullable<BackupPayload['loans']> = [];
  if (Array.isArray(obj.loans)) {
    for (const item of obj.loans) {
      if (!item || typeof item !== 'object') return { ok: false, error: 'Malformed loan record.' };
      const l = item as Record<string, unknown>;
      if (
        typeof l.id !== 'string' ||
        !VALID_ID_RE.test(l.id) ||
        typeof l.name !== 'string' ||
        l.name.trim().length < 1 ||
        l.name.length > 80 ||
        !VALID_LOAN_TYPES.has(l.loanType as LoanType) ||
        typeof l.principalAmount !== 'number' ||
        !Number.isFinite(l.principalAmount) ||
        l.principalAmount <= 0 ||
        typeof l.remainingBalance !== 'number' ||
        !Number.isFinite(l.remainingBalance) ||
        l.remainingBalance < 0
      ) {
        return { ok: false, error: 'Loan entry failed validation checks.' };
      }
      const interestRate =
        typeof l.interestRate === 'number' &&
        Number.isFinite(l.interestRate) &&
        l.interestRate >= 0 &&
        l.interestRate <= 100
          ? l.interestRate
          : 0;
      const monthlyPayment =
        typeof l.monthlyPayment === 'number' &&
        Number.isFinite(l.monthlyPayment) &&
        l.monthlyPayment >= 0
          ? l.monthlyPayment
          : 0;
      const dueDay =
        typeof l.dueDay === 'number' && Number.isInteger(l.dueDay) && l.dueDay >= 1 && l.dueDay <= 31
          ? l.dueDay
          : 1;
      const loanCur: CurrencyCode = VALID_CURRENCIES.has(l.currency as CurrencyCode)
        ? (l.currency as CurrencyCode)
        : currency;
      const linkedAccountId =
        typeof l.linkedAccountId === 'string' && accountIds.has(l.linkedAccountId)
          ? l.linkedAccountId
          : '';
      const notes = typeof l.notes === 'string' ? l.notes.slice(0, 300) : '';

      loans.push({
        id: l.id,
        name: l.name.trim(),
        loanType: l.loanType as LoanType,
        principalAmount: l.principalAmount,
        remainingBalance: l.remainingBalance,
        interestRate,
        monthlyPayment,
        dueDay,
        currency: loanCur,
        linkedAccountId,
        autoPay: typeof l.autoPay === 'boolean' ? l.autoPay : false,
        notes,
      });
    }
  }

  const VALID_VEN_STATUS = new Set(['active', 'paused', 'completed']);
  const VALID_INV_STATUS = new Set(['draft', 'sent', 'paid', 'overdue']);
  const VALID_BIZ_CATS = new Set<BusinessCategory>([
    'sales', 'services', 'consulting', 'digital', 'retainer',
    'software', 'marketing', 'supplies', 'contractors', 'other',
  ]);
  const VALID_CAL_CATS = new Set<CalendarCategory>(['personal', 'work', 'focus', 'health', 'finance', 'social']);
  const VALID_REPEATS = new Set<EventRepeat>(['none', 'daily', 'weekly', 'monthly']);
  const VALID_TASK_ST = new Set<TaskStatus>(['todo', 'in_progress', 'done']);
  const VALID_TASK_PR = new Set<TaskPriority>(['low', 'medium', 'high', 'urgent']);
  const VALID_FOLDERS = new Set<NoteFolder>(['general', 'projects', 'meetings', 'journal', 'finance', 'wiki']);
  const VALID_BLOCKS = new Set<NoteBlockType>([
    'paragraph', 'h1', 'h2', 'h3', 'todo', 'bullet', 'numbered', 'callout', 'quote', 'code', 'divider',
  ]);

  const ventureIds = new Set<string>();
  const ventures: NonNullable<BackupPayload['ventures']> = [];
  if (Array.isArray(obj.ventures)) {
    for (const item of obj.ventures.slice(0, 100)) {
      if (!item || typeof item !== 'object') continue;
      const v = item as Record<string, unknown>;
      if (typeof v.id !== 'string' || !VALID_ID_RE.test(v.id) || typeof v.name !== 'string' || !v.name.trim()) continue;
      ventureIds.add(v.id);
      ventures.push({
        id: v.id,
        name: v.name.trim().slice(0, 80),
        description: typeof v.description === 'string' ? v.description.slice(0, 300) : '',
        status: VALID_VEN_STATUS.has(String(v.status)) ? (v.status as 'active' | 'paused' | 'completed') : 'active',
        currency: VALID_CURRENCIES.has(v.currency as CurrencyCode) ? (v.currency as CurrencyCode) : currency,
        targetRevenue: typeof v.targetRevenue === 'number' && Number.isFinite(v.targetRevenue) && v.targetRevenue >= 0 ? v.targetRevenue : 0,
      });
    }
  }

  const invoices: NonNullable<BackupPayload['invoices']> = [];
  if (Array.isArray(obj.invoices)) {
    for (const item of obj.invoices.slice(0, 250)) {
      if (!item || typeof item !== 'object') continue;
      const inv = item as Record<string, unknown>;
      if (
        typeof inv.id !== 'string' || !VALID_ID_RE.test(inv.id) ||
        typeof inv.title !== 'string' || !inv.title.trim() ||
        typeof inv.amount !== 'number' || !Number.isFinite(inv.amount) || inv.amount <= 0
      ) continue;
      invoices.push({
        id: inv.id,
        ventureId: typeof inv.ventureId === 'string' && ventureIds.has(inv.ventureId) ? inv.ventureId : '',
        clientName: typeof inv.clientName === 'string' && inv.clientName.trim() ? inv.clientName.trim().slice(0, 80) : 'Client',
        title: inv.title.trim().slice(0, 100),
        amount: inv.amount,
        currency: VALID_CURRENCIES.has(inv.currency as CurrencyCode) ? (inv.currency as CurrencyCode) : currency,
        status: VALID_INV_STATUS.has(String(inv.status)) ? (inv.status as 'draft' | 'sent' | 'paid' | 'overdue') : 'draft',
        dueDate: typeof inv.dueDate === 'string' && VALID_DATE_RE.test(inv.dueDate) ? inv.dueDate : '',
        issueDate: typeof inv.issueDate === 'string' && VALID_DATE_RE.test(inv.issueDate) ? inv.issueDate : '',
        notes: typeof inv.notes === 'string' ? inv.notes.slice(0, 300) : '',
      });
    }
  }

  const businessExpenses: NonNullable<BackupPayload['businessExpenses']> = [];
  if (Array.isArray(obj.businessExpenses)) {
    for (const item of obj.businessExpenses.slice(0, 400)) {
      if (!item || typeof item !== 'object') continue;
      const be = item as Record<string, unknown>;
      if (
        typeof be.id !== 'string' || !VALID_ID_RE.test(be.id) ||
        typeof be.name !== 'string' || !be.name.trim() ||
        typeof be.amount !== 'number' || !Number.isFinite(be.amount) || be.amount <= 0 ||
        typeof be.date !== 'string' || !VALID_DATE_RE.test(be.date)
      ) continue;
      businessExpenses.push({
        id: be.id,
        ventureId: typeof be.ventureId === 'string' && ventureIds.has(be.ventureId) ? be.ventureId : '',
        type: be.type === 'income' ? 'income' : 'expense',
        accountId: typeof be.accountId === 'string' && accountIds.has(be.accountId) ? be.accountId : '',
        mirrorToLedger: Boolean(be.mirrorToLedger),
        name: be.name.trim().slice(0, 80),
        amount: be.amount,
        currency: VALID_CURRENCIES.has(be.currency as CurrencyCode) ? (be.currency as CurrencyCode) : currency,
        category: VALID_BIZ_CATS.has(be.category as BusinessCategory) ? (be.category as BusinessCategory) : 'other',
        date: be.date,
        taxDeductible: Boolean(be.taxDeductible),
        notes: typeof be.notes === 'string' ? be.notes.slice(0, 300) : '',
      });
    }
  }

  const plannerEvents: NonNullable<BackupPayload['plannerEvents']> | undefined = Array.isArray(obj.plannerEvents)
    ? obj.plannerEvents.slice(0, 300).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const ev = item as Record<string, unknown>;
        if (typeof ev.id !== 'string' || !VALID_ID_RE.test(ev.id) || typeof ev.title !== 'string' || !ev.title.trim()) return [];
        if (typeof ev.date !== 'string' || !VALID_DATE_RE.test(ev.date)) return [];
        const allDay = Boolean(ev.allDay);
        return [{
          id: ev.id,
          title: ev.title.trim().slice(0, 120),
          date: ev.date,
          endDate: typeof ev.endDate === 'string' && VALID_DATE_RE.test(ev.endDate) ? ev.endDate : '',
          startTime: allDay ? '' : (typeof ev.startTime === 'string' && VALID_TIME_RE.test(ev.startTime) ? ev.startTime : '09:00'),
          endTime: allDay ? '' : (typeof ev.endTime === 'string' && VALID_TIME_RE.test(ev.endTime) ? ev.endTime : '10:00'),
          allDay,
          calendar: VALID_CAL_CATS.has(ev.calendar as CalendarCategory) ? (ev.calendar as CalendarCategory) : 'personal',
          repeat: VALID_REPEATS.has(ev.repeat as EventRepeat) ? (ev.repeat as EventRepeat) : 'none',
          location: typeof ev.location === 'string' ? ev.location.slice(0, 120) : '',
          notes: typeof ev.notes === 'string' ? ev.notes.slice(0, 1000) : '',
          linkedNoteId: typeof ev.linkedNoteId === 'string' && VALID_ID_RE.test(ev.linkedNoteId) ? ev.linkedNoteId : '',
          linkedTaskId: typeof ev.linkedTaskId === 'string' && VALID_ID_RE.test(ev.linkedTaskId) ? ev.linkedTaskId : '',
          completed: Boolean(ev.completed),
        }];
      })
    : undefined;

  const plannerTasks: NonNullable<BackupPayload['plannerTasks']> | undefined = Array.isArray(obj.plannerTasks)
    ? obj.plannerTasks.slice(0, 300).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const tk = item as Record<string, unknown>;
        if (typeof tk.id !== 'string' || !VALID_ID_RE.test(tk.id) || typeof tk.title !== 'string' || !tk.title.trim()) return [];
        const tags = Array.isArray(tk.tags) ? tk.tags.map((x) => String(x ?? '').trim().slice(0, 32)).filter(Boolean).slice(0, 8) : [];
        const checklist = Array.isArray(tk.checklist)
          ? tk.checklist.slice(0, 20).map((c: unknown, idx: number) => {
              const rec = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
              return {
                id: typeof rec.id === 'string' && VALID_ID_RE.test(rec.id) ? rec.id : `chk_${idx + 1}`,
                text: String(rec.text ?? '').slice(0, 200),
                done: Boolean(rec.done),
              };
            })
          : [];
        return [{
          id: tk.id,
          title: tk.title.trim().slice(0, 160),
          description: typeof tk.description === 'string' ? tk.description.slice(0, 1000) : '',
          status: VALID_TASK_ST.has(tk.status as TaskStatus) ? (tk.status as TaskStatus) : 'todo',
          priority: VALID_TASK_PR.has(tk.priority as TaskPriority) ? (tk.priority as TaskPriority) : 'medium',
          dueDate: typeof tk.dueDate === 'string' && VALID_DATE_RE.test(tk.dueDate) ? tk.dueDate : '',
          dueTime: typeof tk.dueTime === 'string' && VALID_TIME_RE.test(tk.dueTime) ? tk.dueTime : '',
          project: typeof tk.project === 'string' ? tk.project.slice(0, 60) : '',
          tags,
          checklist,
          linkedNoteId: typeof tk.linkedNoteId === 'string' && VALID_ID_RE.test(tk.linkedNoteId) ? tk.linkedNoteId : '',
          order: typeof tk.order === 'number' && Number.isFinite(tk.order) ? tk.order : 0,
        }];
      })
    : undefined;

  const plannerNotes: NonNullable<BackupPayload['plannerNotes']> | undefined = Array.isArray(obj.plannerNotes)
    ? obj.plannerNotes.slice(0, 200).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const nt = item as Record<string, unknown>;
        if (typeof nt.id !== 'string' || !VALID_ID_RE.test(nt.id) || typeof nt.title !== 'string' || !nt.title.trim()) return [];
        const tags = Array.isArray(nt.tags) ? nt.tags.map((x) => String(x ?? '').trim().slice(0, 32)).filter(Boolean).slice(0, 8) : [];
        const blocks = Array.isArray(nt.blocks)
          ? nt.blocks.slice(0, 120).map((b: unknown, idx: number) => {
              const rec = (b && typeof b === 'object' ? b : {}) as Record<string, unknown>;
              return {
                id: typeof rec.id === 'string' && VALID_ID_RE.test(rec.id) ? rec.id : `blk_${idx + 1}`,
                type: VALID_BLOCKS.has(rec.type as NoteBlockType) ? (rec.type as NoteBlockType) : 'paragraph',
                content: String(rec.content ?? '').slice(0, 4000),
                checked: Boolean(rec.checked),
              };
            })
          : [];
        return [{
          id: nt.id,
          title: nt.title.trim().slice(0, 140),
          icon: typeof nt.icon === 'string' ? nt.icon.slice(0, 24) : 'file-text',
          folder: VALID_FOLDERS.has(nt.folder as NoteFolder) ? (nt.folder as NoteFolder) : 'general',
          parentId: typeof nt.parentId === 'string' && VALID_ID_RE.test(nt.parentId) ? nt.parentId : '',
          pinned: Boolean(nt.pinned),
          archived: Boolean(nt.archived),
          tags,
          linkedDate: typeof nt.linkedDate === 'string' && VALID_DATE_RE.test(nt.linkedDate) ? nt.linkedDate : '',
          blocks,
        }];
      })
    : undefined;

  const plannerHabits: NonNullable<BackupPayload['plannerHabits']> | undefined = Array.isArray(obj.plannerHabits)
    ? obj.plannerHabits.slice(0, 60).flatMap((item) => {
        if (!item || typeof item !== 'object') return [];
        const hb = item as Record<string, unknown>;
        if (typeof hb.id !== 'string' || !VALID_ID_RE.test(hb.id) || typeof hb.title !== 'string' || !hb.title.trim()) return [];
        const completedDates = Array.isArray(hb.completedDates)
          ? hb.completedDates.map((d) => String(d ?? '').trim()).filter((d) => VALID_DATE_RE.test(d)).slice(0, 90)
          : [];
        const target = typeof hb.targetDaysPerWeek === 'number' && Number.isFinite(hb.targetDaysPerWeek)
          ? Math.min(7, Math.max(1, Math.round(hb.targetDaysPerWeek)))
          : 7;
        return [{
          id: hb.id,
          title: hb.title.trim().slice(0, 80),
          color: typeof hb.color === 'string' && hb.color.trim().length >= 4 ? hb.color.trim().slice(0, 24) : '#C8294A',
          targetDaysPerWeek: target,
          completedDates,
          archived: Boolean(hb.archived),
          order: typeof hb.order === 'number' && Number.isFinite(hb.order) ? hb.order : 0,
        }];
      })
    : undefined;

  return {
    ok: true,
    data: {
      version: obj.version === 4 ? 4 : obj.version === 3 ? 3 : obj.version === 2 ? 2 : 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      currency,
      language,
      theme,
      paydayDay,
      exchangeRates,
      accounts,
      categories,
      transactions,
      budgets,
      subscriptions,
      goals,
      loans,
      ...(ventures.length > 0 ? { ventures } : {}),
      ...(invoices.length > 0 ? { invoices } : {}),
      ...(businessExpenses.length > 0 ? { businessExpenses } : {}),
      ...(plannerEvents !== undefined ? { plannerEvents } : {}),
      ...(plannerTasks !== undefined ? { plannerTasks } : {}),
      ...(plannerNotes !== undefined ? { plannerNotes } : {}),
      ...(plannerHabits !== undefined ? { plannerHabits } : {}),
    },
  };
}
