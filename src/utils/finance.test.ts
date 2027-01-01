import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  buildAccountCurrencyMap,
  clampDayToMonth,
  computeAccountRecurringCommitments,
  computeBudgetStatus,
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computeDeleteBalanceDeltas,
  computeFixedVsDiscretionaryBreakdown,
  computeMonthlySeries,
  computeRecurringGroupTotals,
  computeSubscriptionStatus,
  computeTransactionBalanceDeltas,
  convertCurrency,
  estimateLoanMonthsRemaining,
  filterTransactions,
  formatCurrency,
  formatMonthLabel,
  getCycleMonthKey,
  getEffectiveGoalCurrentAmount,
  getNormalizedRecurringKind,
  getNormalizedTotalMonths,
  getOccurrenceDatesInPeriod,
  getPeriodDateRange,
  getSubscriptionChargedCount,
  getUpcomingRenewalAlerts,
  getWeekStartISO,
  isCountedExpenseTransaction,
  isLoanAutoPayEnabled,
  isRecurringPaidInPeriod,
  isSubscriptionAutoPayEnabled,
  isSubscriptionCompleted,
  maskAccountNumber,
  shiftWeekStartISO,
  shouldAutoChargeRecurringToday,
  shouldAutoPayLoanToday,
  syncLinkedGoalsList,
} from './finance';
import {
  validateAccountInput,
  validateBudgetInput,
  validateExchangeRatesInput,
  validateGoalInput,
  validateLoanInput,
  validatePaydayDay,
  validateSubscriptionInput,
  validateTransactionInput,
} from './validation';
import {
  buildImportPreviewRows,
  decodeBankTextBuffer,
  detectColumnMapping,
  normalizeCsvDate,
  parseCSVText,
  parseCsvAmount,
  parseSpreadsheetBufferToTable,
  previewRowsToTransactionInputs,
  suggestCategoryId,
} from './csvImport';
import {
  businessEntriesToCSV,
  createBackupJSON,
  parseAndValidateBackupJSON,
  transactionsToCSV,
} from './export';
import { EN_DICT, MN_DICT, localizeBankName, localizeCategoryName } from './i18n';
import { fetchDailyUsdRates } from '../services/fxService';
import {
  Account,
  BANK_OPTIONS,
  Budget,
  BusinessExpense,
  BusinessVenture,
  Category,
  CURRENCIES,
  DEFAULT_USD_EXCHANGE_RATES,
  Goal,
  Loan,
  Subscription,
  Transaction,
} from '../types/finance';

const sampleAccounts: Account[] = [
  {
    id: 'acc_1',
    uid: 'u1',
    name: 'Main Checking',
    type: 'checking',
    bankName: 'khan',
    customBankName: '',
    accountNumber: '5021 4892 10',
    balance: 2500,
    archived: false,
  },
  {
    id: 'acc_2',
    uid: 'u1',
    name: 'High Yield Savings',
    type: 'savings',
    bankName: 'other',
    customBankName: 'State Bank',
    accountNumber: '8800 1234',
    balance: 10000,
    archived: false,
  },
  {
    id: 'acc_3',
    uid: 'u1',
    name: 'Wallet Cash',
    type: 'cash',
    bankName: 'none',
    customBankName: '',
    accountNumber: '',
    balance: 300,
    archived: false,
  },
];

const sampleCategories: Category[] = [
  { id: 'cat_salary', uid: 'u1', name: 'Salary', type: 'income', color: '#38BDF8', isDefault: true },
  { id: 'cat_food', uid: 'u1', name: 'Food & Dining', type: 'expense', color: '#38BDF8', isDefault: true },
  { id: 'cat_housing', uid: 'u1', name: 'Housing', type: 'expense', color: '#E2E8F0', isDefault: true },
];

const sampleTxs: Transaction[] = [
  {
    id: 'tx_1',
    uid: 'u1',
    type: 'income',
    amount: 5000,
    categoryId: 'cat_salary',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-11-01',
    merchant: 'Acme Payroll',
    notes: 'November salary',
  },
  {
    id: 'tx_2',
    uid: 'u1',
    type: 'expense',
    amount: 450,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-11-05',
    merchant: 'Whole Foods',
    notes: 'Groceries',
  },
  {
    id: 'tx_3',
    uid: 'u1',
    type: 'transfer',
    amount: 1000,
    categoryId: 'cat_housing',
    accountId: 'acc_1',
    toAccountId: 'acc_2',
    date: '2026-11-06',
    merchant: 'Monthly Savings (Internal)',
    notes: '',
  },
  {
    id: 'tx_3_out',
    uid: 'u1',
    type: 'transfer',
    amount: 600,
    categoryId: 'cat_housing',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-11-07',
    merchant: 'Landlord Bank Transfer',
    notes: 'Rent payment to external bank',
  },
  {
    id: 'tx_4',
    uid: 'u1',
    type: 'expense',
    amount: 300,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-10-15',
    merchant: 'Trader Joes',
    notes: '',
  },
];

test('supports exact 4 currencies (USD, MNT, EUR, CNY) and formats cleanly', () => {
  assert.deepEqual(
    CURRENCIES.map((c) => c.code),
    ['USD', 'MNT', 'EUR', 'CNY']
  );
  assert.equal(formatCurrency(1234.5, 'USD'), '$1,234.50');
  assert.equal(formatCurrency(-45.5, 'USD'), '-$45.50');
  assert.equal(formatCurrency(250000, 'MNT'), '₮250,000');
  assert.equal(formatCurrency(1500, 'CNY'), '¥1,500.00');
  assert.equal(formatCurrency(99.9, 'EUR', { showSign: true }), '+€99.90');
});

test('supports Mongolian bank choices, custom/no bank options, M Bank, and masked numbers', () => {
  assert.deepEqual(
    BANK_OPTIONS.map((b) => b.code),
    ['khan', 'tdb', 'golomt', 'xac', 'state', 'mbank', 'bogd', 'capitron', 'arig', 'transbank']
  );
  assert.equal(localizeBankName('khan', 'en'), 'Khan Bank');
  assert.equal(localizeBankName('khan', 'mn'), 'Хаан Банк');
  assert.equal(localizeBankName('tdb', 'en'), 'Trade and Development Bank (TDB)');
  assert.equal(localizeBankName('golomt', 'en'), 'Golomt Bank');
  assert.equal(localizeBankName('xac', 'en'), 'XacBank');
  assert.equal(localizeBankName('state', 'en'), 'State Bank');
  assert.equal(localizeBankName('state', 'mn'), 'Төрийн Банк');
  assert.equal(localizeBankName('bogd', 'en'), 'Bogd Bank');
  assert.equal(localizeBankName('other', 'en', 'Chinggis Khaan Bank'), 'Chinggis Khaan Bank');
  assert.equal(localizeBankName('other', 'mn'), 'Бусад банк');
  assert.equal(localizeBankName('none', 'en'), '');
  assert.equal(localizeBankName('mbank', 'en'), 'M Bank');

  assert.equal(maskAccountNumber('5021 4892 10'), '•••• 9210');
  assert.equal(maskAccountNumber('1234'), '•••• 1234');
  assert.equal(maskAccountNumber(''), '');
});

test('computeTransactionBalanceDeltas handles internal vs outgoing external transfers', () => {
  assert.deepEqual(
    computeTransactionBalanceDeltas({ type: 'expense', amount: 120, accountId: 'acc_1', toAccountId: '' }),
    { acc_1: -120 }
  );

  // Internal transfer adjusts both source and destination
  assert.deepEqual(
    computeTransactionBalanceDeltas({ type: 'transfer', amount: 300, accountId: 'acc_1', toAccountId: 'acc_2' }),
    { acc_1: -300, acc_2: 300 }
  );

  // Outgoing external transfer debits source only
  assert.deepEqual(
    computeTransactionBalanceDeltas({ type: 'transfer', amount: 600, accountId: 'acc_1', toAccountId: '' }),
    { acc_1: -600 }
  );

  assert.deepEqual(
    computeTransactionBalanceDeltas(
      { type: 'income', amount: 200, accountId: 'acc_2', toAccountId: '' },
      { type: 'expense', amount: 120, accountId: 'acc_1', toAccountId: '' }
    ),
    { acc_1: 120, acc_2: 200 }
  );

  assert.deepEqual(
    computeDeleteBalanceDeltas({ type: 'transfer', amount: 500, accountId: 'acc_1', toAccountId: 'acc_2' }),
    { acc_1: 500, acc_2: -500 }
  );

  assert.deepEqual(
    computeDeleteBalanceDeltas({ type: 'transfer', amount: 600, accountId: 'acc_1', toAccountId: '' }),
    { acc_1: 600 }
  );
});

test('categorized internal transfers stay neutral while outgoing transfers count as expenses in monthly & weekly views', () => {
  assert.equal(isCountedExpenseTransaction(sampleTxs[2]), false); // internal categorized transfer
  assert.equal(isCountedExpenseTransaction(sampleTxs[3]), true); // outgoing external categorized transfer

  const metrics = computeDashboardMetrics(sampleAccounts, sampleTxs, '2026-11', 'monthly');
  assert.equal(metrics.netWorth, 12800);
  assert.equal(metrics.monthlyIncome, 5000);
  // 450 (Whole Foods) + 600 (Landlord Bank Transfer) = 1050; internal 1000 excluded
  assert.equal(metrics.monthlyExpenses, 1050);
  assert.equal(metrics.monthlyNetCashFlow, 3950);
  assert.equal(metrics.prevMonthExpenses, 300);
  assert.equal(metrics.expensesDeltaPct, 250);

  // Weekly view: week of 2026-11-02 .. 2026-11-08 has tx_2 (450) + tx_3_out (600) = 1050 expenses,
  // while previous week 2026-10-26 .. 2026-11-01 has tx_1 (5000 income).
  const weekRange = getPeriodDateRange('weekly', '2026-11', '2026-11-02');
  assert.deepEqual(weekRange, { startISO: '2026-11-02', endISO: '2026-11-08' });

  const weeklyMetrics = computeDashboardMetrics(
    sampleAccounts,
    sampleTxs,
    '2026-11',
    'weekly',
    '2026-11-02'
  );
  assert.equal(weeklyMetrics.monthlyIncome, 0);
  assert.equal(weeklyMetrics.monthlyExpenses, 1050);
  assert.equal(weeklyMetrics.prevMonthIncome, 5000);
  assert.equal(weeklyMetrics.prevMonthExpenses, 0);

  const breakdown = computeCategoryBreakdown(sampleTxs, sampleCategories, '2026-11', 'mn', 'monthly');
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].categoryId, 'cat_housing');
  assert.equal(breakdown[0].amount, 600);
  assert.equal(breakdown[1].categoryId, 'cat_food');
  assert.equal(breakdown[1].amount, 450);

  const weeklyBreakdown = computeCategoryBreakdown(
    sampleTxs,
    sampleCategories,
    '2026-11',
    'en',
    'weekly',
    '2026-11-02'
  );
  assert.equal(weeklyBreakdown.length, 2);
  assert.equal(weeklyBreakdown[0].amount, 600);

  const housingBudget: Budget = { id: 'cat_housing', uid: 'u1', categoryId: 'cat_housing', limit: 1000 };
  const housingStatus = computeBudgetStatus(housingBudget, sampleCategories, sampleTxs, '2026-11');
  assert.equal(housingStatus.spent, 600);
  assert.equal(housingStatus.targetLimit, 1000);
});

test('computeMonthlySeries and computeBudgetStatus aggregate accurately across monthly & weekly modes', () => {
  const series = computeMonthlySeries(sampleTxs, '2026-11', 6, 'en', 'monthly');
  assert.equal(series.length, 6);
  assert.equal(series[5].monthKey, '2026-11');
  assert.equal(series[5].income, 5000);
  assert.equal(series[5].expenses, 1050);
  assert.equal(series[4].expenses, 300);

  // Weekly 6-week trailing series ending week of 2026-11-02
  const weeklySeries = computeMonthlySeries(
    sampleTxs,
    '2026-11',
    6,
    'en',
    'weekly',
    '2026-11-02'
  );
  assert.equal(weeklySeries.length, 6);
  assert.equal(weeklySeries[5].monthKey, '2026-11-02');
  assert.equal(weeklySeries[5].expenses, 1050);
  assert.equal(weeklySeries[4].monthKey, '2026-10-26');
  assert.equal(weeklySeries[4].income, 5000);

  const budgetWarning: Budget = { id: 'cat_food', uid: 'u1', categoryId: 'cat_food', limit: 500 };
  const statusWarn = computeBudgetStatus(
    budgetWarning,
    sampleCategories,
    sampleTxs,
    '2026-11',
    new Date(2026, 10, 21),
    'monthly'
  );
  assert.equal(statusWarn.spent, 450);
  assert.equal(statusWarn.targetLimit, 500);
  assert.equal(statusWarn.remaining, 50);
  assert.equal(statusWarn.percentUsed, 90);
    assert.equal(statusWarn.severity, 'warning');
    assert.equal(statusWarn.daysRemaining, 9);
    assert.equal(statusWarn.spendableDaysRemaining, 10);
    assert.equal(statusWarn.dailySafeToSpend, 5);

  // Weekly prorated budget: 520 monthly limit in 30-day Nov -> 520 / (30/7) = 121.33 weekly target
  const proratedBudget: Budget = { id: 'cat_food', uid: 'u1', categoryId: 'cat_food', limit: 520 };
  const weeklyBudgetStatus = computeBudgetStatus(
    proratedBudget,
    sampleCategories,
    sampleTxs,
    '2026-11',
    new Date(2026, 10, 4), // Wednesday Nov 4 inside week 2026-11-02..2026-11-08 (4 days after Wed, 5 spendable days incl Wed)
    'weekly',
    '2026-11-02'
  );
  assert.equal(weeklyBudgetStatus.targetLimit, 121.33);
  assert.equal(weeklyBudgetStatus.spent, 450);
  assert.equal(Math.round(weeklyBudgetStatus.remaining * 100) / 100, -328.67);
  assert.equal(weeklyBudgetStatus.severity, 'exceeded');
  assert.equal(weeklyBudgetStatus.daysRemaining, 4);
  assert.equal(weeklyBudgetStatus.spendableDaysRemaining, 5);
});

test('subscription renewal math clamps month-end days, rolls years, and triggers alerts', () => {
  assert.equal(clampDayToMonth(2026, 1, 31), 28);
  assert.equal(clampDayToMonth(2024, 1, 31), 29);
  assert.equal(clampDayToMonth(2026, 10, 31), 30);

  const subs: Subscription[] = [
    {
      id: 'sub_today',
      uid: 'u1',
      name: 'Unitel Fiber',
      amount: 55000,
      billingDay: 13,
      remindDaysBefore: 3,
      categoryId: 'cat_utilities',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
    {
      id: 'sub_soon',
      uid: 'u1',
      name: 'Netflix',
      amount: 15.99,
      billingDay: 15,
      remindDaysBefore: 3,
      categoryId: 'cat_entertainment',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
    {
      id: 'sub_next_month',
      uid: 'u1',
      name: 'Gym',
      amount: 40,
      billingDay: 5,
      remindDaysBefore: 3,
      categoryId: '',
      accountId: '',
      active: true,
      notes: '',
    },
  ];

  const nov13 = new Date(2026, 10, 13);
  const stToday = computeSubscriptionStatus(subs[0], nov13);
  assert.equal(stToday.daysUntilRenewal, 0);
  assert.equal(stToday.isDueToday, true);
  assert.equal(stToday.isDueSoon, true);

  const alerts = getUpcomingRenewalAlerts(subs, nov13);
  assert.equal(alerts.length, 2);

  // Weekly subscription status
  const weeklySub: Subscription = {
    id: 'sub_weekly',
    uid: 'u1',
    name: 'Weekly Piano',
    group: 'memberships',
    frequency: 'weekly',
    subtype: 'general',
    amount: 25,
    billingDay: 1,
    billingDayOfWeek: 7, // Sunday
    remindDaysBefore: 2,
    categoryId: 'cat_entertainment',
    accountId: 'acc_1',
    active: true,
    notes: '',
  };
  // Nov 13, 2026 is a Friday (weekday 5) -> Sunday is 2 days away (Nov 15)
  const weeklyStatus = computeSubscriptionStatus(weeklySub, nov13);
  assert.equal(weeklyStatus.daysUntilRenewal, 2);
  assert.equal(weeklyStatus.nextRenewalDateISO, '2026-11-15');
  assert.equal(weeklyStatus.isDueSoon, true);
});

test('filterTransactions filters by search (including customBankName & account number), type, and category', () => {
  const bySearch = filterTransactions(
    sampleTxs,
    { search: 'whole', type: 'all', categoryId: '', accountId: '', startDate: '', endDate: '' },
    sampleCategories,
    sampleAccounts
  );
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'tx_2');

  const byCustomBank = filterTransactions(
    sampleTxs,
    { search: 'State Bank', type: 'all', categoryId: '', accountId: '', startDate: '', endDate: '' },
    sampleCategories,
    sampleAccounts
  );
  assert.equal(byCustomBank.length, 1);
  assert.equal(byCustomBank[0].id, 'tx_3');

  const byCatHousing = filterTransactions(
    sampleTxs,
    { search: '', type: 'all', categoryId: 'cat_housing', accountId: '', startDate: '', endDate: '' },
    sampleCategories,
    sampleAccounts
  );
  assert.equal(byCatHousing.length, 2);
});

test('form validations cover inline custom categories, outgoing transfers, custom bank names, and account numbers', () => {
  const selfTransferRes = validateTransactionInput({
    type: 'transfer',
    amountRaw: '100',
    categoryId: 'transfer',
    accountId: 'acc_1',
    toAccountId: 'acc_1',
    date: '2026-11-13',
    merchant: 'Transfer',
    notes: '',
    isOutgoingTransfer: false,
  });
  assert.equal(selfTransferRes.valid, false);
  assert.ok(selfTransferRes.errors.toAccountId);

  const outgoingMissingCat = validateTransactionInput({
    type: 'transfer',
    amountRaw: '100',
    categoryId: 'transfer',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-11-13',
    merchant: 'Landlord',
    notes: '',
    isOutgoingTransfer: true,
    isCustomCategory: false,
  });
  assert.equal(outgoingMissingCat.valid, false);
  assert.ok(outgoingMissingCat.errors.categoryId);

  const outgoingCustomValid = validateTransactionInput({
    type: 'transfer',
    amountRaw: '250',
    categoryId: 'transfer',
    accountId: 'acc_1',
    toAccountId: '',
    date: '2026-11-13',
    merchant: 'Tuition Wire',
    notes: '',
    isOutgoingTransfer: true,
    isCustomCategory: true,
    customCategoryName: 'University Tuition',
    customCategoryColor: '#38BDF8',
  });
  assert.equal(outgoingCustomValid.valid, true);

  const badAccNum = validateAccountInput({
    name: 'Khan Card',
    type: 'checking',
    bankName: 'khan',
    accountNumber: '5021@invalid!',
    balanceRaw: '100',
    isCreate: true,
  });
  assert.equal(badAccNum.valid, false);
  assert.ok(badAccNum.errors.accountNumber);

  const missingCustomBank = validateAccountInput({
    name: 'Other Savings',
    type: 'savings',
    bankName: 'other',
    customBankName: '   ',
    accountNumber: '1234',
    balanceRaw: '100',
    isCreate: true,
  });
  assert.equal(missingCustomBank.valid, false);
  assert.ok(missingCustomBank.errors.customBankName);

  const validCustomBank = validateAccountInput({
    name: 'State Savings',
    type: 'savings',
    bankName: 'other',
    customBankName: '  State Bank  ',
    accountNumber: '4900  1122 8899',
    balanceRaw: '100',
    isCreate: true,
  });
  assert.equal(validCustomBank.valid, true);
  assert.equal(validCustomBank.cleanCustomBankName, 'State Bank');
  assert.equal(validCustomBank.cleanAccountNumber, '4900 1122 8899');

  const validNoBank = validateAccountInput({
    name: 'Cash Pouch',
    type: 'cash',
    bankName: 'none',
    customBankName: 'Should Be Cleared',
    accountNumber: '',
    balanceRaw: '50',
    isCreate: true,
  });
  assert.equal(validNoBank.valid, true);
  assert.equal(validNoBank.cleanCustomBankName, '');

  const zeroBudget = validateBudgetInput({ categoryId: 'cat_food', limitRaw: '-5' });
  assert.equal(zeroBudget.valid, false);

  const badSubDay = validateSubscriptionInput({
    name: 'Netflix',
    amountRaw: '15',
    billingDayRaw: '32',
    remindDaysRaw: '3',
    notes: '',
  });
  assert.equal(badSubDay.valid, false);
  assert.ok(badSubDay.errors.billingDay);
});

test('bilingual EN/MN dictionary parity and default category localization', () => {
  assert.deepEqual(Object.keys(EN_DICT).sort(), Object.keys(MN_DICT).sort());
  for (const ns of Object.keys(EN_DICT) as Array<keyof typeof EN_DICT>) {
    if (typeof EN_DICT[ns] === 'object' && EN_DICT[ns] !== null) {
      assert.deepEqual(
        Object.keys(EN_DICT[ns] as Record<string, unknown>).sort(),
        Object.keys(MN_DICT[ns] as Record<string, unknown>).sort(),
        `Mismatch in i18n namespace "${ns}"`
      );
    }
  }
  assert.equal(
    localizeCategoryName({ id: 'cat_salary', name: 'Salary', isDefault: true }, 'mn'),
    'Цалин'
  );
});

test('divided recurring groups and period payment detection handle weekly/monthly math cleanly', () => {
  const subs: Subscription[] = [
    {
      id: 'sub_rent',
      uid: 'u1',
      name: 'Apartment Rent',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'rent',
      amount: 1200,
      billingDay: 2,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
    {
      id: 'sub_power',
      uid: 'u1',
      name: 'Electricity Bill',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'electricity',
      amount: 100,
      billingDay: 14,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
    {
      id: 'sub_gym',
      uid: 'u1',
      name: 'City Gym',
      group: 'memberships',
      frequency: 'weekly',
      subtype: 'fitness',
      amount: 20,
      billingDay: 1,
      billingDayOfWeek: 5, // Friday
      remindDaysBefore: 1,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
    {
      id: 'sub_paused',
      uid: 'u1',
      name: 'Paused Box',
      group: 'subscriptions',
      frequency: 'monthly',
      subtype: 'general',
      amount: 50,
      billingDay: 10,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: '',
      accountId: '',
      active: false,
      notes: '',
    },
  ];

  // November 2026 has 4 Fridays (6, 13, 20, 27)
  const fridayOccurrences = getOccurrenceDatesInPeriod(
    subs[2],
    'monthly',
    '2026-11',
    '2026-11-09'
  );
  assert.deepEqual(fridayOccurrences, ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27']);

  const novTxs: Transaction[] = [
    {
      id: 't_rent_paid',
      uid: 'u1',
      type: 'expense',
      amount: 1200,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_rent',
      date: '2026-11-02',
      merchant: 'Apartment Rent',
      notes: '',
    },
    {
      id: 't_gym_1',
      uid: 'u1',
      type: 'expense',
      amount: 20,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_gym',
      date: '2026-11-13',
      merchant: 'City Gym',
      notes: '',
    },
  ];

  const weekStart = getWeekStartISO('2026-11-13');
  assert.equal(weekStart, '2026-11-09');
  assert.equal(shiftWeekStartISO(weekStart, 1), '2026-11-16');

  assert.equal(isRecurringPaidInPeriod(subs[0], novTxs, 'monthly', '2026-11', weekStart), true);
  assert.equal(isRecurringPaidInPeriod(subs[1], novTxs, 'monthly', '2026-11', weekStart), false);
  // City Gym paid on Nov 13 -> paid for week of Nov 9, NOT all 4 Fridays of November
  assert.equal(isRecurringPaidInPeriod(subs[2], novTxs, 'weekly', '2026-11', weekStart), true);
  assert.equal(isRecurringPaidInPeriod(subs[2], novTxs, 'monthly', '2026-11', weekStart), false);

  const groupTotalsMonthly = computeRecurringGroupTotals(subs, 'monthly');
  assert.equal(groupTotalsMonthly.housing_utilities, 1300);
  assert.ok(Math.abs(groupTotalsMonthly.memberships - (20 * 52) / 12) < 0.02);
  assert.equal(groupTotalsMonthly.subscriptions, 0); // paused item excluded

  const groupTotalsWeekly = computeRecurringGroupTotals(subs, 'weekly');
  assert.ok(Math.abs(groupTotalsWeekly.housing_utilities - (1300 * 12) / 52) < 0.02);
  assert.equal(groupTotalsWeekly.memberships, 20);

  const badWeekday = validateSubscriptionInput({
    name: 'Weekly Cleaner',
    frequency: 'weekly',
    amountRaw: '40',
    billingDayRaw: '1',
    billingDayOfWeekRaw: '9',
    remindDaysRaw: '1',
    notes: '',
  });
  assert.equal(badWeekday.valid, false);
  assert.ok(badWeekday.errors.billingDayOfWeek);
});

test('CSV export formats categorized transfers and JSON backup v2 roundtrips theme, custom bank, none bank, and recurring fields', () => {
  const csv = transactionsToCSV(sampleTxs, sampleAccounts, sampleCategories, 'USD');
  assert.ok(csv.includes('Acme Payroll'));
  assert.ok(csv.includes('Transfer · Housing'));
  assert.ok(csv.includes('External Recipient'));
  assert.ok(csv.includes('-600.00'));

  const sub: Subscription = {
    id: 'sub_1',
    uid: 'u1',
    name: 'Electricity Bill',
    group: 'housing_utilities',
    frequency: 'weekly',
    subtype: 'electricity',
    amount: 20,
    billingDay: 15,
    billingDayOfWeek: 4,
    remindDaysBefore: 3,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    active: true,
    notes: 'Weekly meter check',
  };

  const payload = createBackupJSON(
    'MNT',
    sampleAccounts,
    sampleCategories,
    [{ ...sampleTxs[0], recurringId: 'sub_1' }, ...sampleTxs.slice(1)],
    [{ id: 'cat_food', uid: 'u1', categoryId: 'cat_food', limit: 600 }],
    [sub],
    'mn',
    'glass'
  );
  const parsed = parseAndValidateBackupJSON(JSON.stringify(payload));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.currency, 'MNT');
    assert.equal(parsed.data.language, 'mn');
    assert.equal(parsed.data.theme, 'glass');
    assert.equal(parsed.data.accounts[0].bankName, 'khan');
    assert.equal(parsed.data.accounts[0].customBankName, '');
    assert.equal(parsed.data.accounts[0].accountNumber, '5021 4892 10');
    assert.equal(parsed.data.accounts[1].bankName, 'other');
    assert.equal(parsed.data.accounts[1].customBankName, 'State Bank');
    assert.equal(parsed.data.accounts[2].bankName, 'none');
    assert.equal(parsed.data.transactions.length, 5);
    assert.equal(parsed.data.transactions[0].recurringId, 'sub_1');
    assert.equal(parsed.data.subscriptions?.[0].group, 'housing_utilities');
    assert.equal(parsed.data.subscriptions?.[0].frequency, 'weekly');
    assert.equal(parsed.data.subscriptions?.[0].billingDayOfWeek, 4);
    assert.equal(parsed.data.subscriptions?.[0].subtype, 'electricity');
  }
});

test('multi-currency conversion, cross-currency transfers, and FX dashboard totals', () => {
  const rates = { ...DEFAULT_USD_EXCHANGE_RATES, MNT: 3400, EUR: 0.9, CNY: 7.2 };
  assert.equal(convertCurrency(340000, 'MNT', 'USD', rates), 100);
  assert.equal(convertCurrency(200, 'USD', 'MNT', rates), 680000);

  const fxAccounts: Account[] = [
    { ...sampleAccounts[0], id: 'acc_usd', currency: 'USD', balance: 1000 },
    { ...sampleAccounts[1], id: 'acc_mnt', currency: 'MNT', balance: 3400000 },
  ];
  const accMap = buildAccountCurrencyMap(fxAccounts, 'USD');

  // Transfer 100 USD from USD account to MNT account
  const fxTransfer = computeTransactionBalanceDeltas(
    { type: 'transfer', amount: 100, currency: 'USD', accountId: 'acc_usd', toAccountId: 'acc_mnt' },
    null,
    accMap,
    rates,
    'USD'
  );
  assert.deepEqual(fxTransfer, { acc_usd: -100, acc_mnt: 340000 });

  const fxDelete = computeDeleteBalanceDeltas(
    { type: 'transfer', amount: 100, currency: 'USD', accountId: 'acc_usd', toAccountId: 'acc_mnt' },
    accMap,
    rates,
    'USD'
  );
  assert.deepEqual(fxDelete, { acc_usd: 100, acc_mnt: -340000 });

  const fxTxs: Transaction[] = [
    {
      id: 'fx_inc',
      uid: 'u1',
      type: 'income',
      amount: 3400000,
      currency: 'MNT',
      categoryId: 'cat_salary',
      accountId: 'acc_mnt',
      toAccountId: '',
      date: '2026-11-10',
      merchant: 'UB Payroll',
      notes: '',
    },
    {
      id: 'fx_exp',
      uid: 'u1',
      type: 'expense',
      amount: 50,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_usd',
      toAccountId: '',
      date: '2026-11-12',
      merchant: 'Lunch',
      notes: '',
    },
  ];
  const fxMetrics = computeDashboardMetrics(fxAccounts, fxTxs, '2026-11', 'monthly', undefined, {
    displayCurrency: 'USD',
    exchangeRates: rates,
  });
  // 1000 USD + 3,400,000 MNT (1000 USD) = 2000 USD net worth
  assert.equal(fxMetrics.netWorth, 2000);
  // Income: 3,400,000 MNT -> 1000 USD; Expenses: 50 USD
  assert.equal(fxMetrics.monthlyIncome, 1000);
  assert.equal(fxMetrics.monthlyExpenses, 50);
  assert.equal(fxMetrics.monthlyNetCashFlow, 950);
});

test('custom payday cycle ranges, fixed vs. discretionary breakdown, loan payoff, and v3 backups', () => {
  // Payday = 25th: Nov 20 => belongs to '2026-10' cycle (Oct 25 .. Nov 24); Nov 26 => '2026-11'
  assert.equal(getCycleMonthKey('2026-11-20', 25), '2026-10');
  assert.equal(getCycleMonthKey('2026-11-25', 25), '2026-11');
  assert.deepEqual(getPeriodDateRange('monthly', '2026-10', '2026-10-26', 25), {
    startISO: '2026-10-25',
    endISO: '2026-11-24',
  });
  assert.ok(formatMonthLabel('2026-10', false, 'en', 25).includes('Oct 25'));

  const subs: Subscription[] = [
    {
      id: 'sub_power',
      uid: 'u1',
      name: 'Electricity',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'electricity',
      amount: 60,
      currency: 'USD',
      billingDay: 10,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_food',
      accountId: 'acc_1',
      active: true,
      notes: '',
    },
  ];
  const loans: Loan[] = [
    {
      id: 'loan_1',
      uid: 'u1',
      name: 'Housing Mortgage',
      loanType: 'mortgage',
      principalAmount: 100000,
      remainingBalance: 80000,
      interestRate: 8,
      monthlyPayment: 1000,
      dueDay: 15,
      currency: 'USD',
      linkedAccountId: 'acc_1',
      notes: '',
    },
  ];
  const goals: Goal[] = [
    {
      id: 'goal_1',
      uid: 'u1',
      name: 'Emergency Reserve',
      category: 'emergency',
      targetAmount: 10000,
      currentAmount: 4000,
      currency: 'USD',
      targetDate: '2027-06-01',
      linkedAccountId: 'acc_2',
      notes: '',
    },
  ];

  const cycleTxs: Transaction[] = [
    {
      id: 'tx_rent',
      uid: 'u1',
      type: 'expense',
      amount: 700,
      currency: 'USD',
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_power',
      date: '2026-10-28',
      merchant: 'Electricity',
      notes: '',
    },
    {
      id: 'tx_loan',
      uid: 'u1',
      type: 'expense',
      amount: 500,
      currency: 'USD',
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      loanId: 'loan_1',
      date: '2026-11-10',
      merchant: 'Housing Mortgage',
      notes: '',
    },
    {
      id: 'tx_coffee',
      uid: 'u1',
      type: 'expense',
      amount: 300,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_1',
      toAccountId: '',
      date: '2026-11-18',
      merchant: 'Cafe Nero',
      notes: '',
    },
  ];

  const structure = computeFixedVsDiscretionaryBreakdown(
    cycleTxs,
    subs,
    loans,
    '2026-10',
    'monthly',
    undefined,
    { accounts: sampleAccounts, displayCurrency: 'USD', paydayDay: 25 }
  );
  // Fixed: 700 + 500 = 1200 (80%), Discretionary: 300 (20%)
  assert.equal(structure.fixedAmount, 1200);
  assert.equal(structure.discretionaryAmount, 300);
  assert.equal(structure.fixedCount, 2);
  assert.equal(structure.discretionaryCount, 1);
  assert.equal(Math.round(structure.fixedSharePct), 80);

  // Loan amortization check: $10,000 at 0% with $500/mo = 20 months
  assert.equal(estimateLoanMonthsRemaining(10000, 0, 500), 20);
  // Insufficient payment returns null
  assert.equal(estimateLoanMonthsRemaining(100000, 12, 900), null);

  // Validation checks for Goal, Loan, Exchange Rates, Payday
  assert.equal(
    validateGoalInput({
      name: 'Trip',
      category: 'travel',
      targetAmountRaw: '2000',
      currentAmountRaw: '500',
      targetDate: '',
      notes: '',
    }).valid,
    true
  );
  assert.equal(
    validateGoalInput({
      name: '',
      category: 'general',
      targetAmountRaw: '0',
      currentAmountRaw: '-1',
      targetDate: '',
      notes: '',
    }).valid,
    false
  );
  assert.equal(
    validateLoanInput({
      name: 'Auto',
      loanType: 'auto',
      principalAmountRaw: '15000',
      remainingBalanceRaw: '9000',
      interestRateRaw: '10',
      monthlyPaymentRaw: '400',
      dueDayRaw: '15',
      notes: '',
    }).valid,
    true
  );
  assert.equal(
    validateExchangeRatesInput({ USD: '1', MNT: '3450', EUR: '0.92', CNY: '7.2' }).valid,
    true
  );
  assert.equal(
    validateExchangeRatesInput({ USD: '1', MNT: '0', EUR: '0.92', CNY: '7.2' }).valid,
    false
  );
  assert.equal(validatePaydayDay(25), null);
  assert.equal(Boolean(validatePaydayDay(99)), true);

  const v3 = createBackupJSON(
    'MNT',
    sampleAccounts,
    sampleCategories,
    cycleTxs,
    [],
    subs,
    'mn',
    'dark',
    {
      paydayDay: 25,
      exchangeRates: { USD: 1, MNT: 3450, EUR: 0.92, CNY: 7.25 },
      goals,
      loans,
    }
  );
  const parsedV3 = parseAndValidateBackupJSON(JSON.stringify(v3));
  assert.equal(parsedV3.ok, true);
  if (parsedV3.ok) {
    assert.equal(parsedV3.data.version, 3);
    assert.equal(parsedV3.data.paydayDay, 25);
    assert.equal(parsedV3.data.exchangeRates?.MNT, 3450);
    assert.equal(parsedV3.data.goals?.length, 1);
    assert.equal(parsedV3.data.loans?.length, 1);
    assert.equal(parsedV3.data.transactions[1].loanId, 'loan_1');
  }
});

test('fetchDailyUsdRates parses primary ExchangeRate-API and falls back cleanly on error', async () => {
  // Primary endpoint success
  const primaryFetch = (async () =>
    new Response(
      JSON.stringify({
        result: 'success',
        time_last_update_utc: 'Fri, 13 Nov 2026 00:02:31 +0000',
        base_code: 'USD',
        rates: { USD: 1, MNT: 3605.599263, EUR: 0.903491, CNY: 6.685071 },
      }),
      { status: 200 }
    )) as typeof fetch;

  const primary = await fetchDailyUsdRates(primaryFetch);
  assert.equal(primary.providerName, 'ExchangeRate-API');
  assert.equal(primary.updatedDateISO, '2026-11-13');
  assert.deepEqual(primary.rates, { USD: 1, MNT: 3605.5993, EUR: 0.9035, CNY: 6.6851 });

  // Fallback when primary fails
  let callCount = 0;
  const fallbackFetch = (async () => {
    callCount += 1;
    if (callCount === 1) {
      throw new Error('Network error');
    }
    return new Response(
      JSON.stringify({
        date: '2026-11-13',
        usd: { mnt: 3598.125, eur: 0.9041, cny: 6.69 },
      }),
      { status: 200 }
    );
  }) as typeof fetch;

  const fallback = await fetchDailyUsdRates(fallbackFetch);
  assert.equal(fallback.providerName, 'Currency API');
  assert.equal(fallback.updatedDateISO, '2026-11-13');
  assert.deepEqual(fallback.rates, { USD: 1, MNT: 3598.125, EUR: 0.9041, CNY: 6.69 });

  // Both fail -> throws descriptive error
  const badFetch = (async () =>
    new Response(JSON.stringify({ result: 'error' }), { status: 200 })) as typeof fetch;
  await assert.rejects(() => fetchDailyUsdRates(badFetch));
});

test('filterTransactions handles dateMatchMode on vs from independently from period bounds', () => {
  const baseFilters = {
    search: '',
    type: 'all' as const,
    categoryId: '',
    accountId: '',
    startDate: '2026-11-05',
    endDate: '',
  };

  // Exact match mode ('on') returns only 2026-11-05
  const exactOnly = filterTransactions(
    sampleTxs,
    { ...baseFilters, dateMatchMode: 'on' },
    sampleCategories,
    sampleAccounts
  );
  assert.deepEqual(
    exactOnly.map((t) => t.id),
    ['tx_2']
  );

  // 'from' mode returns transactions on or after 2026-11-05
  const fromDate = filterTransactions(
    sampleTxs,
    { ...baseFilters, dateMatchMode: 'from' },
    sampleCategories,
    sampleAccounts
  );
  assert.deepEqual(
    fromDate.map((t) => t.id),
    ['tx_3_out', 'tx_3', 'tx_2']
  );

  // Combining period bounds with dateMatchMode 'on'
  const insidePeriod = filterTransactions(
    sampleTxs,
    {
      ...baseFilters,
      dateMatchMode: 'on',
      periodStartISO: '2026-11-01',
      periodEndISO: '2026-11-30',
    },
    sampleCategories,
    sampleAccounts
  );
  assert.deepEqual(
    insidePeriod.map((t) => t.id),
    ['tx_2']
  );

  // Date outside period returns empty
  const outsidePeriod = filterTransactions(
    sampleTxs,
    {
      ...baseFilters,
      dateMatchMode: 'on',
      periodStartISO: '2026-10-01',
      periodEndISO: '2026-10-31',
    },
    sampleCategories,
    sampleAccounts
  );
  assert.equal(outsidePeriod.length, 0);
});

test('csvImport parses MN/EN bank statements, auto-maps columns, categorizes, and detects duplicates', () => {
  const csvSample = [
    'Огноо;Гүйлгээний утга;Зарлага;Орлого;Тайлбар',
    '14.11.2026;"Nomin Supermarket";-45,000.00;;Хүнс',
    '2026-11-15;"Payroll Company";;"1,200.00";Цалин',
    '2026-11-05;"Whole Foods";"(450.00)";;',
    'bad-date;"Broken Row";100;;',
  ].join('\n');

  const parsed = parseCSVText(csvSample);
  assert.equal(parsed.delimiter, ';');
  assert.equal(parsed.headers.length, 5);
  assert.equal(parsed.rows.length, 4);

  const mapping = detectColumnMapping(parsed.headers);
  assert.equal(mapping.dateCol, 0);
  assert.equal(mapping.merchantCol, 1);
  assert.equal(mapping.debitCol, 2);
  assert.equal(mapping.creditCol, 3);
  assert.equal(mapping.notesCol, 4);

  assert.equal(normalizeCsvDate('14.11.2026'), '2026-11-14');
  assert.equal(normalizeCsvDate('2026/02/28'), '2026-02-28');
  assert.equal(normalizeCsvDate('2026-02-30'), null);
  assert.equal(parseCsvAmount('₮-125,400.50'), -125400.5);
  assert.equal(parseCsvAmount('(42.00)'), -42);

  assert.equal(
    suggestCategoryId('Nomin Supermarket', '', 'expense', sampleCategories),
    'cat_food'
  );
  assert.equal(
    suggestCategoryId('Payroll Company', 'Цалин', 'income', sampleCategories),
    'cat_salary'
  );

  const preview = buildImportPreviewRows({
    rows: parsed.rows,
    mapping,
    accountId: 'acc_1',
    accountCurrency: 'USD',
    categories: sampleCategories,
    existingTransactions: sampleTxs,
  });

  assert.equal(preview.length, 4);
  assert.equal(preview[0].valid, true);
  assert.equal(preview[0].date, '2026-11-14');
  assert.equal(preview[0].type, 'expense');
  assert.equal(preview[0].amount, 45000);
  assert.equal(preview[0].categoryId, 'cat_food');
  assert.equal(preview[0].isDuplicate, false);

  assert.equal(preview[1].valid, true);
  assert.equal(preview[1].type, 'income');
  assert.equal(preview[1].amount, 1200);
  assert.equal(preview[1].categoryId, 'cat_salary');

  // Matches sampleTxs[1] (2026-11-05, expense, 450, acc_1, Whole Foods)
  assert.equal(preview[2].valid, true);
  assert.equal(preview[2].isDuplicate, true);

  assert.equal(preview[3].valid, false);

  const nonDuplicateReady = preview.filter((r) => r.valid && !r.isDuplicate);
  const inputs = previewRowsToTransactionInputs(nonDuplicateReady, 'acc_1', 'USD');
  assert.equal(inputs.length, 2);
  assert.equal(inputs[0].currency, 'USD');
  assert.equal(inputs[1].type, 'income');
});

test('businessEntriesToCSV exports business ledger entries with formula sanitization', () => {
  const ventures: BusinessVenture[] = [
    {
      id: 'v1',
      uid: 'u1',
      name: 'Cafe Cloud',
      description: 'Roastery & cafe',
      status: 'active',
      currency: 'USD',
      targetRevenue: 10000,
    },
  ];
  const entries: BusinessExpense[] = [
    {
      id: 'be1',
      uid: 'u1',
      ventureId: 'v1',
      name: '=SUM(A1:A2)',
      amount: 250,
      currency: 'USD',
      type: 'expense',
      category: 'supplies',
      accountId: 'acc_1',
      date: '2026-11-10',
      taxDeductible: true,
      notes: 'Coffee beans',
    },
    {
      id: 'be2',
      uid: 'u1',
      ventureId: '',
      name: 'Client Retainer',
      amount: 1500,
      currency: 'USD',
      type: 'income',
      category: 'services',
      accountId: 'acc_1',
      date: '2026-11-12',
      taxDeductible: false,
      notes: '',
    },
  ];

  const csv = businessEntriesToCSV(entries, ventures, sampleAccounts, 'USD');
  assert.ok(csv.includes('Date,Type,Description,Venture,Category,Account,Amount,Currency,Notes'));
  assert.ok(csv.includes("2026-11-10,expense,'=SUM(A1:A2),Cafe Cloud,supplies,Main Checking,'-250.00,USD,Coffee beans"));
  assert.ok(csv.includes('2026-11-12,income,Client Retainer,General Business,services,Main Checking,1500.00,USD,'));
});

test('validateSubscriptionInput validates optional totalMonthsRaw (0 ongoing or 1..120 months)', () => {
  const base = {
    name: 'Internet Fiber',
    amountRaw: '45',
    billingDayRaw: '18',
    remindDaysRaw: '3',
    notes: 'Home plan',
    frequency: 'monthly' as const,
  };

  const ongoing = validateSubscriptionInput({ ...base, totalMonthsRaw: '0' }, 'en');
  assert.equal(ongoing.valid, true);
  assert.equal(ongoing.parsedTotalMonths, 0);

  const blankAsOngoing = validateSubscriptionInput({ ...base, totalMonthsRaw: '' }, 'en');
  assert.equal(blankAsOngoing.valid, true);
  assert.equal(blankAsOngoing.parsedTotalMonths, 0);

  const oneYear = validateSubscriptionInput({ ...base, totalMonthsRaw: '12' }, 'en');
  assert.equal(oneYear.valid, true);
  assert.equal(oneYear.parsedTotalMonths, 12);

  const maxTerm = validateSubscriptionInput({ ...base, totalMonthsRaw: '120' }, 'en');
  assert.equal(maxTerm.valid, true);
  assert.equal(maxTerm.parsedTotalMonths, 120);

  const negative = validateSubscriptionInput({ ...base, totalMonthsRaw: '-1' }, 'en');
  assert.equal(negative.valid, false);
  assert.equal(negative.errors.totalMonths, EN_DICT.validation.totalMonthsRange);

  const overMax = validateSubscriptionInput({ ...base, totalMonthsRaw: '121' }, 'en');
  assert.equal(overMax.valid, false);
  assert.equal(overMax.errors.totalMonths, EN_DICT.validation.totalMonthsRange);

  const decimal = validateSubscriptionInput({ ...base, totalMonthsRaw: '3.5' }, 'en');
  assert.equal(decimal.valid, false);
  assert.equal(decimal.errors.totalMonths, EN_DICT.validation.totalMonthsRange);
});

test('recurring duration tracking, auto-charge gating on renewal date, and completed exclusion', () => {
  const today = new Date(2026, 10, 18); // 2026-11-18
  const baseSub: Subscription = {
    id: 'sub_gym',
    uid: 'u1',
    name: 'Fitness Club',
    group: 'memberships',
    frequency: 'monthly',
    subtype: 'fitness',
    amount: 60,
    currency: 'USD',
    billingDay: 18,
    billingDayOfWeek: 3,
    remindDaysBefore: 3,
    totalMonths: 3,
    autoPay: true,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    active: true,
    notes: '',
  };

  assert.equal(getNormalizedTotalMonths(baseSub), 3);
  assert.equal(getNormalizedTotalMonths({ frequency: 'weekly', totalMonths: 12 }), 0);
  assert.equal(isSubscriptionAutoPayEnabled(baseSub), true);
  assert.equal(isSubscriptionAutoPayEnabled({ autoPay: false }), false);

  // Prior months paid twice -> 2 / 3 charged; due today (18th) -> eligible for 3rd auto-charge
  const twoPriorCharges: Transaction[] = [
    {
      id: 'tx_r1',
      uid: 'u1',
      type: 'expense',
      amount: 60,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_gym',
      date: '2026-09-18',
      merchant: 'Fitness Club',
      notes: 'Auto',
    },
    {
      id: 'tx_r2',
      uid: 'u1',
      type: 'expense',
      amount: 60,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_gym',
      date: '2026-10-18',
      merchant: 'Fitness Club',
      notes: 'Auto',
    },
  ];

  assert.equal(getSubscriptionChargedCount(baseSub, twoPriorCharges), 2);
  assert.equal(isSubscriptionCompleted(baseSub, twoPriorCharges), false);

  const dueCheck = shouldAutoChargeRecurringToday(
    baseSub,
    twoPriorCharges,
    sampleAccounts,
    sampleCategories,
    today
  );
  assert.equal(dueCheck.eligible, true);
  assert.equal(dueCheck.chargeDateISO, '2026-11-18');
  assert.equal(dueCheck.accountId, 'acc_1');
  assert.equal(dueCheck.categoryId, 'cat_food');
  assert.equal(dueCheck.chargedCount, 2);
  assert.equal(dueCheck.totalMonths, 3);

  // If user changed billingDay to future date (e.g. 25th), does NOT auto-charge today
  const rescheduledCheck = shouldAutoChargeRecurringToday(
    { ...baseSub, billingDay: 25 },
    twoPriorCharges,
    sampleAccounts,
    sampleCategories,
    today
  );
  assert.equal(rescheduledCheck.eligible, false);

  // If autoPay disabled or no active account, does NOT auto-charge
  assert.equal(
    shouldAutoChargeRecurringToday(
      { ...baseSub, autoPay: false },
      twoPriorCharges,
      sampleAccounts,
      sampleCategories,
      today
    ).eligible,
    false
  );
  assert.equal(
    shouldAutoChargeRecurringToday(
      { ...baseSub, accountId: '' },
      twoPriorCharges,
      sampleAccounts,
      sampleCategories,
      today
    ).eligible,
    false
  );

  // Once 3rd charge is recorded this cycle -> already charged & marked completed
  const threeCharges: Transaction[] = [
    ...twoPriorCharges,
    {
      id: 'auto_sub_gym_2026-11-18',
      uid: 'u1',
      type: 'expense',
      amount: 60,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_1',
      toAccountId: '',
      recurringId: 'sub_gym',
      date: '2026-11-18',
      merchant: 'Fitness Club',
      notes: 'Automatically logged on renewal date',
    },
  ];

  assert.equal(getSubscriptionChargedCount(baseSub, threeCharges), 3);
  assert.equal(isSubscriptionCompleted(baseSub, threeCharges), true);
  assert.equal(
    shouldAutoChargeRecurringToday(baseSub, threeCharges, sampleAccounts, sampleCategories, today)
      .eligible,
    false
  );

  // Completed fixed-term subscription is excluded from active monthly group totals and renewal alerts
  const ongoingSub: Subscription = {
    ...baseSub,
    id: 'sub_ongoing',
    name: 'Cloud Storage',
    group: 'subscriptions',
    amount: 10,
    billingDay: 19,
    totalMonths: 0,
  };
  const totalsWithCompleted = computeRecurringGroupTotals([baseSub, ongoingSub], 'monthly', {
    transactions: threeCharges,
  });
  assert.equal(totalsWithCompleted.memberships, 0);
  assert.equal(totalsWithCompleted.subscriptions, 10);
  assert.equal(totalsWithCompleted.total, 10);

  const alertsWithCompleted = getUpcomingRenewalAlerts([baseSub, ongoingSub], today, threeCharges);
  assert.deepEqual(
    alertsWithCompleted.map((a) => a.subscription.id),
    ['sub_ongoing']
  );

  // Completed item still shows as paid in the November period
  assert.equal(
    isRecurringPaidInPeriod({ ...baseSub, active: false }, threeCharges, 'monthly', '2026-11', '2026-11-16'),
    true
  );
});

test('backup JSON roundtrips subscription totalMonths and autoPay and EN/MN dictionaries stay in parity', () => {
  const sub: Subscription = {
    id: 'sub_duration',
    uid: 'u1',
    name: 'Design Suite',
    group: 'subscriptions',
    frequency: 'monthly',
    subtype: 'software',
    amount: 30,
    currency: 'USD',
    billingDay: 18,
    billingDayOfWeek: 3,
    remindDaysBefore: 2,
    totalMonths: 6,
    autoPay: false,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    active: true,
    notes: '6-month promo',
  };

  const backup = createBackupJSON(
    'USD',
    sampleAccounts,
    sampleCategories,
    [],
    [],
    [sub],
    'en',
    'dark'
  );

  const parsed = parseAndValidateBackupJSON(JSON.stringify(backup));
  assert.equal('data' in parsed, true);
  if ('data' in parsed && parsed.data.subscriptions) {
    assert.equal(parsed.data.subscriptions.length, 1);
    assert.equal(parsed.data.subscriptions[0].totalMonths, 6);
    assert.equal(parsed.data.subscriptions[0].autoPay, false);
  } else {
    assert.fail('Expected parsed backup to include subscriptions');
  }

  assert.deepEqual(Object.keys(EN_DICT.subscriptions).sort(), Object.keys(MN_DICT.subscriptions).sort());
  assert.deepEqual(Object.keys(EN_DICT.validation).sort(), Object.keys(MN_DICT.validation).sort());
  assert.deepEqual(Object.keys(EN_DICT.toasts).sort(), Object.keys(MN_DICT.toasts).sort());
});

test('Build 1: getEffectiveGoalCurrentAmount & syncLinkedGoalsList mirror linked account with FX conversion and clamp negatives', () => {
  const mntSavings: Account = {
    id: 'acc_sav_mnt',
    uid: 'u1',
    name: 'MNT Savings',
    type: 'savings',
    currency: 'MNT',
    bankName: 'khan',
    customBankName: '',
    accountNumber: '5021 9999',
    balance: 6800000,
    archived: false,
  };
  const negativeChecking: Account = {
    id: 'acc_neg',
    uid: 'u1',
    name: 'Overdrawn',
    type: 'checking',
    currency: 'USD',
    bankName: 'tdb',
    customBankName: '',
    accountNumber: '4000 1111',
    balance: -250,
    archived: false,
  };

  const rates = { USD: 1, MNT: 3400 };
  const syncedGoal: Goal = {
    id: 'goal_1',
    uid: 'u1',
    name: 'Emergency USD',
    category: 'emergency',
    targetAmount: 5000,
    currentAmount: 100,
    currency: 'USD',
    targetDate: '2027-01-01',
    linkedAccountId: 'acc_sav_mnt',
    syncWithAccount: true,
    notes: '',
  };
  const clampedGoal: Goal = {
    ...syncedGoal,
    id: 'goal_2',
    currentAmount: 50,
    linkedAccountId: 'acc_neg',
    syncWithAccount: true,
  };
  const manualGoal: Goal = {
    ...syncedGoal,
    id: 'goal_3',
    currentAmount: 420,
    linkedAccountId: 'acc_sav_mnt',
    syncWithAccount: false,
  };

  assert.equal(getEffectiveGoalCurrentAmount(syncedGoal, [mntSavings, negativeChecking], rates, 'USD'), 2000);
  assert.equal(getEffectiveGoalCurrentAmount(clampedGoal, [mntSavings, negativeChecking], rates, 'USD'), 0);
  assert.equal(getEffectiveGoalCurrentAmount(manualGoal, [mntSavings, negativeChecking], rates, 'USD'), 420);

  const syncedList = syncLinkedGoalsList([syncedGoal, clampedGoal, manualGoal], [mntSavings, negativeChecking], rates, 'USD');
  assert.equal(syncedList[0].currentAmount, 2000);
  assert.equal(syncedList[1].currentAmount, 0);
  assert.equal(syncedList[2].currentAmount, 420);
});

test('Build 2: virtual_card validation, computeAccountRecurringCommitments shortfall, and unpaid remaining calculation', () => {
  const virtualValidation = validateAccountInput({
    name: 'Online Subs Virtual',
    type: 'virtual_card',
    currency: 'USD',
    bankName: 'golomt',
    customBankName: '',
    accountNumber: '4111 2222 8382',
    balanceRaw: '25',
    isCreate: true,
  });
  assert.equal(virtualValidation.valid, true);
  assert.deepEqual(virtualValidation.errors, {});

  const vCard: Account = {
    id: 'acc_vcard',
    uid: 'u1',
    name: 'Online Virtual',
    type: 'virtual_card',
    currency: 'USD',
    bankName: 'khan',
    customBankName: '',
    accountNumber: '4400 8382',
    balance: 25,
    archived: false,
  };

  const subPaid: Subscription = {
    id: 'sub_netflix',
    uid: 'u1',
    name: 'Netflix',
    group: 'subscriptions',
    frequency: 'monthly',
    subtype: 'software',
    amount: 20,
    currency: 'USD',
    billingDay: 5,
    remindDaysBefore: 3,
    totalMonths: 0,
    autoPay: true,
    categoryId: 'cat_food',
    accountId: 'acc_vcard',
    active: true,
    notes: '',
  };

  const subUnpaidWeekly: Subscription = {
    id: 'sub_weekly_box',
    uid: 'u1',
    name: 'Meal Kit',
    group: 'subscriptions',
    frequency: 'weekly',
    subtype: 'general',
    amount: 15,
    currency: 'USD',
    billingDay: 1,
    billingDayOfWeek: 5, // Friday; Nov 2026 has 4 Fridays (6, 13, 20, 27)
    remindDaysBefore: 2,
    totalMonths: 0,
    autoPay: true,
    categoryId: 'cat_food',
    accountId: 'acc_vcard',
    active: true,
    notes: '',
  };

  const subCompleted: Subscription = {
    id: 'sub_done',
    uid: 'u1',
    name: 'Finished Trial',
    group: 'subscriptions',
    frequency: 'monthly',
    subtype: 'software',
    amount: 99,
    currency: 'USD',
    billingDay: 10,
    remindDaysBefore: 2,
    totalMonths: 1,
    autoPay: true,
    categoryId: 'cat_food',
    accountId: 'acc_vcard',
    active: true,
    notes: '',
  };

  const txs: Transaction[] = [
    {
      id: 'tx_nf_nov',
      uid: 'u1',
      type: 'expense',
      amount: 20,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_vcard',
      toAccountId: '',
      recurringId: 'sub_netflix',
      date: '2026-11-05',
      merchant: 'Netflix',
      notes: '',
    },
    {
      id: 'tx_mk_1',
      uid: 'u1',
      type: 'expense',
      amount: 15,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_vcard',
      toAccountId: '',
      recurringId: 'sub_weekly_box',
      date: '2026-11-06',
      merchant: 'Meal Kit',
      notes: '',
    },
    {
      id: 'tx_done',
      uid: 'u1',
      type: 'expense',
      amount: 99,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_vcard',
      toAccountId: '',
      recurringId: 'sub_done',
      date: '2026-10-10',
      merchant: 'Finished Trial',
      notes: '',
    },
  ];

  const commitments = computeAccountRecurringCommitments(
    [vCard, ...sampleAccounts],
    [subPaid, subUnpaidWeekly, subCompleted],
    txs,
    'USD',
    DEFAULT_USD_EXCHANGE_RATES,
    new Date(2026, 10, 18) // Nov 18, 2026
  );

  const vc = commitments['acc_vcard'];
  assert.equal(vc.recurringCount, 2); // excludes completed sub
  // Remaining in Nov 2026: Netflix already paid (0), Meal Kit has 4 Fridays - 1 paid = 3 * $15 = $45
  assert.equal(vc.remainingDueInMonth, 45);
  // Available balance $25 vs $45 remaining => $20 shortfall
  assert.equal(vc.shortfall, 20);
  // Monthly load = 20 + 15 * (30/7) = 84.29
  assert.equal(vc.monthlyTotal, 84.29);
});

test('Build 3 & 4: backup v3 roundtrips virtual_card, goal.syncWithAccount, loan.autoPay, tx links & EN/MN dictionaries', () => {
  const virtualAcc: Account = {
    id: 'acc_vc',
    uid: 'u1',
    name: 'Virtual Card',
    type: 'virtual_card',
    currency: 'MNT',
    bankName: 'golomt',
    customBankName: '',
    accountNumber: '4444 8382',
    balance: 50000,
    archived: false,
  };
  const goal: Goal = {
    id: 'goal_sync',
    uid: 'u1',
    name: 'Laptop Fund',
    category: 'general',
    targetAmount: 2000000,
    currentAmount: 50000,
    currency: 'MNT',
    targetDate: '2027-06-01',
    linkedAccountId: 'acc_vc',
    syncWithAccount: true,
    notes: '',
  };
  const loan: Loan = {
    id: 'loan_car',
    uid: 'u1',
    name: 'Car Loan',
    loanType: 'auto',
    principalAmount: 10000000,
    remainingBalance: 5000000,
    interestRate: 12,
    monthlyPayment: 450000,
    dueDay: 18,
    currency: 'MNT',
    linkedAccountId: 'acc_vc',
    autoPay: true,
    notes: '',
  };
  const tx: Transaction = {
    id: 'btx_entry1',
    uid: 'u1',
    type: 'expense',
    amount: 25000,
    currency: 'MNT',
    categoryId: 'cat_food',
    accountId: 'acc_vc',
    toAccountId: '',
    goalId: 'goal_sync',
    businessEntryId: 'entry1',
    date: '2026-11-18',
    merchant: 'Ad Spend',
    notes: 'Mirrored',
  };

  const backup = createBackupJSON(
    'MNT',
    [virtualAcc],
    sampleCategories,
    [tx],
    [],
    [],
    'en',
    'dark',
    { goals: [goal], loans: [loan] }
  );
  const parsed = parseAndValidateBackupJSON(JSON.stringify(backup));
  assert.equal('data' in parsed && parsed.ok, true);
  if ('data' in parsed && parsed.ok) {
    assert.equal(parsed.data.accounts[0].type, 'virtual_card');
    assert.equal(parsed.data.goals?.[0].syncWithAccount, true);
    assert.equal(parsed.data.loans?.[0].autoPay, true);
    assert.equal(parsed.data.transactions[0].goalId, 'goal_sync');
    assert.equal(parsed.data.transactions[0].businessEntryId, 'entry1');
  } else {
    assert.fail('Expected backup v3 parse to succeed');
  }

  for (const section of ['accounts', 'goals', 'business', 'transactions', 'subscriptions'] as const) {
    assert.deepEqual(Object.keys(EN_DICT[section]).sort(), Object.keys(MN_DICT[section]).sort());
  }
});

test('Build 4: isLoanAutoPayEnabled & shouldAutoPayLoanToday enforce strict opt-in, dueDay match, idempotency, and payoff cap', () => {
  const today = new Date(2026, 10, 18); // Nov 18, 2026
  const legacyLoan: Loan = {
    id: 'loan_legacy',
    uid: 'u1',
    name: 'Legacy Loan',
    loanType: 'personal',
    principalAmount: 1000,
    remainingBalance: 500,
    interestRate: 10,
    monthlyPayment: 100,
    dueDay: 18,
    currency: 'USD',
    linkedAccountId: 'acc_1',
    notes: '',
  };
  assert.equal(isLoanAutoPayEnabled(legacyLoan), false);
  assert.equal(
    shouldAutoPayLoanToday(legacyLoan, [], sampleAccounts, sampleCategories, today).eligible,
    false
  );

  const optedInLoan: Loan = {
    ...legacyLoan,
    id: 'loan_optin',
    autoPay: true,
    remainingBalance: 75,
    monthlyPayment: 100,
  };
  assert.equal(isLoanAutoPayEnabled(optedInLoan), true);

  const dueCheck = shouldAutoPayLoanToday(optedInLoan, [], sampleAccounts, sampleCategories, today);
  assert.equal(dueCheck.eligible, true);
  assert.equal(dueCheck.chargeDateISO, '2026-11-18');
  assert.equal(dueCheck.accountId, 'acc_1');
  assert.equal(dueCheck.categoryId, 'cat_housing');
  // Capped at remainingBalance (75 < 100)
  assert.equal(dueCheck.paymentAmount, 75);

  // Same-month transaction prevents duplicate auto-pay
  const paidThisMonth: Transaction[] = [
    {
      id: 'autoloan_loan_optin_2026-11-18',
      uid: 'u1',
      type: 'expense',
      amount: 75,
      currency: 'USD',
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      loanId: 'loan_optin',
      date: '2026-11-18',
      merchant: 'Legacy Loan',
      notes: '',
    },
  ];
  assert.equal(
    shouldAutoPayLoanToday(optedInLoan, paidThisMonth, sampleAccounts, sampleCategories, today).eligible,
    false
  );

  // Archived linked account cannot auto-pay
  const archivedAccounts = sampleAccounts.map((a) =>
    a.id === 'acc_1' ? { ...a, archived: true } : a
  );
  assert.equal(
    shouldAutoPayLoanToday(optedInLoan, [], archivedAccounts, sampleCategories, today).eligible,
    false
  );
});

test('Build 4: parseSpreadsheetBufferToTable parses .xlsx with bank metadata header rows and buildImportPreviewRows matches Recurring, Loan, and Transfer', async () => {
  // Build an in-memory .xlsx workbook mimicking a Khan Bank statement with metadata banner rows
  const aoa: unknown[][] = [
    ['KHAN BANK STATEMENT'],
    ['Account: 5021 4892 10'],
    ['Date', 'Description', 'Debit', 'Credit', 'Notes'],
    ['18.11.2026', 'Netflix Monthly', '20', '', 'Streaming'],
    [new Date(2026, 10, 17), 'Car Loan Payment', '300', '', 'Auto loan'],
    ['16.11.2026', 'Transfer to 8382 Virtual', '50', '', 'Top up'],
    ['15.11.2026', 'Acme Payroll Salary', '', '2500', 'Monthly pay'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Statement');
  const xlsxOut = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

  const table = await parseSpreadsheetBufferToTable(xlsxOut);
  assert.deepEqual(table.headers, ['Date', 'Description', 'Debit', 'Credit', 'Notes']);
  assert.equal(table.rows.length, 4);

  const mapping = detectColumnMapping(table.headers);
  const virtualAccount: Account = {
    id: 'acc_vc',
    uid: 'u1',
    name: 'Online Virtual',
    type: 'virtual_card',
    currency: 'USD',
    bankName: 'khan',
    customBankName: '',
    accountNumber: '4400 8382',
    balance: 10,
    archived: false,
  };
  const sub: Subscription = {
    id: 'sub_nf',
    uid: 'u1',
    name: 'Netflix',
    group: 'subscriptions',
    frequency: 'monthly',
    subtype: 'software',
    amount: 20,
    currency: 'USD',
    billingDay: 18,
    remindDaysBefore: 2,
    categoryId: 'cat_food',
    accountId: 'acc_1',
    active: true,
    notes: '',
  };
  const loan: Loan = {
    id: 'loan_car',
    uid: 'u1',
    name: 'Car Loan',
    loanType: 'auto',
    principalAmount: 10000,
    remainingBalance: 5000,
    interestRate: 8,
    monthlyPayment: 300,
    dueDay: 17,
    currency: 'USD',
    linkedAccountId: 'acc_1',
    autoPay: true,
    notes: '',
  };

  const preview = buildImportPreviewRows({
    rows: table.rows,
    mapping,
    accountId: 'acc_1',
    accountCurrency: 'USD',
    categories: sampleCategories,
    existingTransactions: [],
    subscriptions: [sub],
    loans: [loan],
    accounts: [...sampleAccounts, virtualAccount],
  });

  assert.equal(preview.length, 4);
  assert.equal(preview[0].matchReason, 'recurring');
  assert.equal(preview[0].matchedRecurringId, 'sub_nf');
  assert.equal(preview[0].date, '2026-11-18');

  assert.equal(preview[1].matchReason, 'loan');
  assert.equal(preview[1].matchedLoanId, 'loan_car');
  assert.equal(preview[1].date, '2026-11-17');

  assert.equal(preview[2].matchReason, 'transfer');
  assert.equal(preview[2].type, 'transfer');
  assert.equal(preview[2].toAccountId, 'acc_vc');

  assert.equal(preview[3].type, 'income');
  assert.equal(preview[3].categoryId, 'cat_salary');

  const txInputs = previewRowsToTransactionInputs(preview, 'acc_1', 'USD');
  assert.equal(txInputs.length, 4);
  assert.equal(txInputs[0].recurringId, 'sub_nf');
  assert.equal(txInputs[1].loanId, 'loan_car');
  assert.equal(txInputs[2].toAccountId, 'acc_vc');
  assert.equal(txInputs[2].categoryId, 'transfer');
});

test('recurring income (salary) auto-deposits, computes net recurring totals without polluting bill commitments, roundtrips backup, and matches statement imports', () => {
  const salarySub: Subscription = {
    id: 'sub_salary',
    uid: 'u1',
    name: 'Monthly Salary',
    kind: 'income',
    group: 'income',
    frequency: 'monthly',
    subtype: 'salary',
    amount: 4500,
    currency: 'USD',
    billingDay: 19,
    billingDayOfWeek: 1,
    remindDaysBefore: 2,
    totalMonths: 12,
    autoPay: true,
    categoryId: 'cat_salary',
    accountId: 'acc_1',
    active: true,
    notes: 'Primary employer payroll',
  };
  const rentSub: Subscription = {
    id: 'sub_rent_2',
    uid: 'u1',
    name: 'Rent',
    kind: 'expense',
    group: 'housing_utilities',
    frequency: 'monthly',
    subtype: 'rent',
    amount: 1500,
    currency: 'USD',
    billingDay: 20,
    billingDayOfWeek: 1,
    remindDaysBefore: 3,
    autoPay: true,
    categoryId: 'cat_housing',
    accountId: 'acc_1',
    active: true,
    notes: '',
  };

  assert.equal(getNormalizedRecurringKind(salarySub), 'income');
  assert.equal(getNormalizedRecurringKind(rentSub), 'expense');

  // Auto-deposit due today (Nov 19, 2026) returns kind: 'income' and income category
  const todayRef = new Date(2026, 10, 19, 10, 0, 0);
  const autoCheck = shouldAutoChargeRecurringToday(
    salarySub,
    [],
    sampleAccounts,
    sampleCategories,
    todayRef
  );
  assert.equal(autoCheck.eligible, true);
  assert.equal(autoCheck.kind, 'income');
  assert.equal(autoCheck.categoryId, 'cat_salary');
  assert.equal(autoCheck.chargeDateISO, '2026-11-19');

  // Existing income tx prevents duplicate auto-deposit; an unrelated expense does not block it
  const existingExpense: Transaction = {
    id: 'tx_exp_same_day',
    uid: 'u1',
    type: 'expense',
    amount: 4500,
    currency: 'USD',
    categoryId: 'cat_food',
    accountId: 'acc_1',
    toAccountId: '',
    recurringId: 'sub_salary',
    date: '2026-11-19',
    merchant: 'Monthly Salary',
    notes: '',
  };
  assert.equal(
    shouldAutoChargeRecurringToday(salarySub, [existingExpense], sampleAccounts, sampleCategories, todayRef).eligible,
    true
  );

  const existingIncome: Transaction = {
    ...existingExpense,
    id: 'tx_inc_same_day',
    type: 'income',
    categoryId: 'cat_salary',
  };
  assert.equal(
    shouldAutoChargeRecurringToday(salarySub, [existingIncome], sampleAccounts, sampleCategories, todayRef).eligible,
    false
  );

  // Totals keep recurring expenses total separate from recurring income while exposing income & net
  const totals = computeRecurringGroupTotals([salarySub, rentSub], 'monthly');
  assert.equal(totals.income, 4500);
  assert.equal(totals.housing_utilities, 1500);
  assert.equal(totals.total, 1500);
  assert.equal(totals.net, 3000);

  // Account bill commitments must NOT treat recurring income as an outgoing bill shortfall
  const lowBalanceAccount: Account = { ...sampleAccounts[0], balance: 100 };
  const commitments = computeAccountRecurringCommitments(
    [lowBalanceAccount],
    [salarySub],
    [],
    'USD'
  );
  assert.equal(commitments[lowBalanceAccount.id]?.recurringCount, 0);
  assert.equal(commitments[lowBalanceAccount.id]?.monthlyTotal, 0);
  assert.equal(commitments[lowBalanceAccount.id]?.remainingDueInMonth, 0);
  assert.equal(commitments[lowBalanceAccount.id]?.shortfall, 0);

  // Backup JSON roundtrip preserves kind='income', group='income', subtype='salary'
  const backup = createBackupJSON(
    'USD',
    sampleAccounts,
    sampleCategories,
    [],
    [],
    [salarySub, rentSub],
    'en',
    'dark'
  );
  const parsed = parseAndValidateBackupJSON(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    const restoredSalary = parsed.data.subscriptions?.find((s) => s.id === 'sub_salary');
    assert.ok(restoredSalary);
    assert.equal(restoredSalary?.kind, 'income');
    assert.equal(restoredSalary?.group, 'income');
    assert.equal(restoredSalary?.subtype, 'salary');
  }

  // Bank statement CSV import matches recurring salary credit
  const csv = [
    'Date,Description,Amount',
    '2026-11-19,Monthly Salary Direct Deposit,4500',
  ].join('\n');
  const table = parseCSVText(csv);
  const mapping = detectColumnMapping(table.headers);
  const preview = buildImportPreviewRows({
    rows: table.rows,
    mapping,
    accountId: 'acc_1',
    accountCurrency: 'USD',
    categories: sampleCategories,
    existingTransactions: [],
    subscriptions: [salarySub, rentSub],
    loans: [],
    accounts: sampleAccounts,
  });
  assert.equal(preview.length, 1);
  assert.equal(preview[0].type, 'income');
  assert.equal(preview[0].matchReason, 'recurring');
  assert.equal(preview[0].matchedRecurringId, 'sub_salary');
  const txInputs = previewRowsToTransactionInputs(preview, 'acc_1', 'USD');
  assert.equal(txInputs[0].recurringId, 'sub_salary');
});

test('recurring business income subtype auto-deposits, credits account balance, and roundtrips in backup JSON', () => {
  const businessIncomeSub: Subscription = {
    id: 'sub_biz_draw',
    uid: 'u1',
    name: 'Studio Retainer & Owner Draw',
    kind: 'income',
    group: 'income',
    frequency: 'monthly',
    subtype: 'business',
    amount: 2200,
    currency: 'USD',
    billingDay: 19,
    billingDayOfWeek: 1,
    remindDaysBefore: 3,
    autoPay: true,
    categoryId: 'cat_salary',
    accountId: 'acc_1',
    active: true,
    notes: 'Monthly business owner draw',
  };

  const todayRef = new Date(2026, 10, 19, 11, 0, 0);
  const autoCheck = shouldAutoChargeRecurringToday(
    businessIncomeSub,
    [],
    sampleAccounts,
    sampleCategories,
    todayRef
  );
  assert.equal(autoCheck.eligible, true);
  assert.equal(autoCheck.kind, 'income');

  // Verify automatic balance credit delta is positive
  const deltas = computeTransactionBalanceDeltas(
    {
      type: autoCheck.kind,
      amount: businessIncomeSub.amount,
      currency: 'USD',
      accountId: autoCheck.accountId,
      toAccountId: '',
    },
    null,
    buildAccountCurrencyMap(sampleAccounts, 'USD'),
    DEFAULT_USD_EXCHANGE_RATES,
    'USD'
  );
  assert.deepEqual(deltas, { acc_1: 2200 });

  // Verify backup JSON roundtrip preserves subtype='business'
  const backup = createBackupJSON(
    'USD',
    sampleAccounts,
    sampleCategories,
    [],
    [],
    [businessIncomeSub],
    'en',
    'dark'
  );
  const parsed = parseAndValidateBackupJSON(JSON.stringify(backup));
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    const restored = parsed.data.subscriptions?.find((s) => s.id === 'sub_biz_draw');
    assert.ok(restored);
    assert.equal(restored?.kind, 'income');
    assert.equal(restored?.group, 'income');
    assert.equal(restored?.subtype, 'business');
  }
});

test('Bank CSV handles multi-line metadata banners, flexible dates/amounts, CP1251, history auto-categorization, and external transfer safety', () => {
  // 1) Multi-line Mongolian bank statement with 8 metadata rows + footer summary
  const bankCsv = [
    'sep=;',
    'ХААН БАНК ХУУЛГА',
    'Дансны дугаар: 5000123456',
    'Харилцагч: Б.Баасанхүү',
    'Огноо: 2026.11.01 - 2026.11.30',
    'Валют: MNT',
    'Эхний үлдэгдэл: 1,500,000.00',
    'Огноо;Гүйлгээний утга;Дебит;Кредит;Үлдэгдэл',
    '2026.11.14 10:22:00;POS CU Mongolia Branch 12;12 500,50 MNT;;1 487 499,50',
    '14 Nov 2026;Special Studio Coffee Shop;8,500-;;1,478,999.50',
    '2026 оны 11 сарын 15;Цалингийн шилжүүлэг;;3,200,000 MNT;4,678,999.50',
    'Нийт дүн;;21,000.50;3,200,000;4,678,999.50',
  ].join('\n');

  const parsed = parseCSVText(bankCsv);
  assert.equal(parsed.delimiter, ';');
  assert.equal(parsed.headers[0], 'Огноо');
  assert.equal(parsed.headers.length, 5);

  const mapping = detectColumnMapping(parsed.headers, parsed.rows);
  assert.equal(mapping.dateCol, 0);
  assert.equal(mapping.merchantCol, 1);
  assert.equal(mapping.debitCol, 2);
  assert.equal(mapping.creditCol, 3);
  // Must NOT mistakenly pick Balance (Үлдэгдэл) as amountCol
  assert.equal(mapping.amountCol, -1);

  // Flexible dates & amounts
  assert.equal(normalizeCsvDate('14 Nov 2026'), '2026-11-14');
  assert.equal(normalizeCsvDate('2026 оны 11 сарын 15'), '2026-11-15');
  assert.equal(normalizeCsvDate('20261114'), '2026-11-14');
  assert.equal(normalizeCsvDate('46340'), '2026-11-14');
  assert.equal(parseCsvAmount('12 500,50 MNT'), 12500.5);
  assert.equal(parseCsvAmount('8,500-'), -8500);
  assert.equal(parseCsvAmount('−500.25 USD'), -500.25);
  assert.equal(parseCsvAmount('45,000 DR'), -45000);

  // History-based auto-categorization (learns from existing transactions)
  const historyTxs: Transaction[] = [
    {
      id: 'tx_hist_1',
      uid: 'u1',
      type: 'expense',
      amount: 9000,
      categoryId: 'cat_housing',
      accountId: 'acc_1',
      toAccountId: '',
      date: '2026-10-10',
      merchant: 'Special Studio Coffee Shop',
      notes: '',
    },
  ];

  const preview = buildImportPreviewRows({
    rows: parsed.rows,
    mapping,
    accountId: 'acc_1',
    accountCurrency: 'MNT',
    categories: sampleCategories,
    existingTransactions: historyTxs,
  });

  // Footer summary row ("Нийт дүн") must be automatically skipped -> 3 valid rows
  assert.equal(preview.length, 3);
  assert.equal(preview[0].valid, true);
  assert.equal(preview[0].date, '2026-11-14');
  assert.equal(preview[0].amount, 12500.5);
  assert.equal(preview[0].categoryId, 'cat_food');
  assert.equal(preview[0].categorySource, 'keyword');

  // Row 2 learned from user's past transaction history!
  assert.equal(preview[1].valid, true);
  assert.equal(preview[1].date, '2026-11-14');
  assert.equal(preview[1].amount, 8500);
  assert.equal(preview[1].categoryId, 'cat_housing');
  assert.equal(preview[1].categorySource, 'history');

  assert.equal(preview[2].valid, true);
  assert.equal(preview[2].type, 'income');
  assert.equal(preview[2].amount, 3200000);
  assert.equal(preview[2].categoryId, 'cat_salary');

  // External transfer (transfer with empty toAccountId) must NEVER emit categoryId === 'transfer'
  const extTransferInputs = previewRowsToTransactionInputs(
    [
      {
        ...preview[0],
        type: 'transfer',
        toAccountId: undefined,
        categoryId: 'transfer',
      },
    ],
    'acc_1',
    'MNT',
    'cat_food',
    'cat_salary'
  );
  assert.equal(extTransferInputs[0].type, 'transfer');
  assert.equal(extTransferInputs[0].toAccountId, '');
  assert.equal(extTransferInputs[0].categoryId, 'cat_food');

  // CP1251 Cyrillic buffer decoding ("Огноо" in windows-1251: 0xCE 0xE3 0xED 0xEE 0xEE)
  const cp1251Bytes = new Uint8Array([0xce, 0xe3, 0xed, 0xee, 0xee]);
  assert.equal(decodeBankTextBuffer(cp1251Bytes.buffer), 'Огноо');
});





