import {
  Account,
  AccountType,
  BackupPayload,
  BANK_OPTIONS,
  BankCode,
  Budget,
  BusinessExpense,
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
  }
): BackupPayload {
  return {
    version: 3,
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
  };
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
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
  if (obj.version !== 1 && obj.version !== 2 && obj.version !== 3) {
    return { ok: false, error: 'Unsupported backup version. Expected version 1, 2, or 3.' };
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

  return {
    ok: true,
    data: {
      version: obj.version === 3 ? 3 : obj.version === 2 ? 2 : 1,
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
    },
  };
}
