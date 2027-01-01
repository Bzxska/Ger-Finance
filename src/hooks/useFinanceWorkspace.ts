import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  autoChargeSubscriptionAtomic,
  autoPayLoanAtomic,
  contributeToGoalAtomic,
  createCustomCategory,
  deleteBusinessExpense,
  deleteCategoryWithReassign,
  deleteGoal,
  deleteLoan,
  deleteSubscription,
  deleteTransactionAtomic,
  deleteVentureWithCleanup,
  ensureUserInitialized,
  generateSafeId,
  importBackupAtomic,
  importTransactionsBatchAtomic,
  recordLoanPaymentAtomic,
  removeBudget,
  saveAccount,
  saveBusinessExpense,
  saveGoal,
  saveLoan,
  saveSubscription,
  saveTransactionAtomic,
  setAccountArchived,
  subscribeBusinessWorkspace,
  subscribeUserWorkspace,
  toggleSubscriptionActive,
  updateCustomCategory,
  updateUserCurrency,
  updateUserExchangeRates,
  updateUserLanguage,
  updateUserPaydayDay,
  updateUserTheme,
  upsertBudget,
} from '../services/firestoreService';
import {
  Account,
  AccountType,
  BackupPayload,
  BankCode,
  Budget,
  BusinessCategory,
  BusinessEntryType,
  BusinessExpense,
  BusinessInvoice,
  BusinessVenture,
  Category,
  CategoryType,
  CurrencyCode,
  DEFAULT_CATEGORIES,
  DEFAULT_USD_EXCHANGE_RATES,
  ExchangeRatesMap,
  Goal,
  GoalContributionOptions,
  GoalInput,
  LanguageCode,
  Loan,
  LoanInput,
  Subscription,
  SubscriptionInput,
  ThemeMode,
  ToastItem,
  Transaction,
  TransactionInput,
  UserProfile,
  VentureDeleteMode,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  clampPaydayDay,
  computeDeleteBalanceDeltas,
  computeTransactionBalanceDeltas,
  convertCurrency,
  getEffectiveGoalCurrentAmount,
  getMonthKey,
  getTodayISO,
  getUpcomingRenewalAlerts,
  resolveExchangeRates,
  shiftMonthKey,
  shouldAutoChargeRecurringToday,
  shouldAutoPayLoanToday,
  syncLinkedGoalsList,
} from '../utils/finance';
import {
  FxSyncMeta,
  fetchDailyUsdRates,
  getFxAutoSyncPref,
  getLastFxSyncMeta,
  setFxAutoSyncPref,
  setLastFxSyncMeta,
} from '../services/fxService';
import { getTranslations } from '../utils/i18n';

function createSeedWorkspace(uid: string): {
  profile: UserProfile;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  subscriptions: Subscription[];
  goals: Goal[];
  loans: Loan[];
} {
  const now = new Date();
  const curMonth = getMonthKey(now);
  const prevMonth = shiftMonthKey(curMonth, -1);

  const soonDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
  const soonBillingDay = soonDate.getDate();

  const categories: Category[] = DEFAULT_CATEGORIES.map((c) => ({
    id: c.id,
    uid,
    name: c.name,
    type: c.type,
    color: c.color,
    isDefault: true,
  }));

  const accounts: Account[] = [
    {
      id: 'acc_main_checking',
      uid,
      name: 'Main Checking',
      type: 'checking',
      currency: 'USD',
      bankName: 'khan',
      accountNumber: '5021 4892 10',
      balance: 6420.5,
      archived: false,
    },
    {
      id: 'acc_mnt_daily',
      uid,
      name: 'Ulaanbaatar MNT Card',
      type: 'checking',
      currency: 'MNT',
      bankName: 'tdb',
      accountNumber: '4901 2280 55',
      balance: 4850000,
      archived: false,
    },
    {
      id: 'acc_savings',
      uid,
      name: 'Reserve Savings',
      type: 'savings',
      currency: 'USD',
      bankName: 'golomt',
      accountNumber: '1105 9934 22',
      balance: 18500,
      archived: false,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: 'tx_seed_1',
      uid,
      type: 'income',
      amount: 6200,
      currency: 'USD',
      categoryId: 'cat_salary',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${curMonth}-01`,
      merchant: 'Payroll Direct Deposit',
      notes: 'Monthly salary',
      createdAtMs: 1001,
    },
    {
      id: 'tx_seed_2',
      uid,
      type: 'expense',
      amount: 1650,
      currency: 'USD',
      categoryId: 'cat_housing',
      accountId: 'acc_main_checking',
      toAccountId: '',
      recurringId: 'sub_seed_rent',
      date: `${curMonth}-02`,
      merchant: 'Metropolitan Residence',
      notes: 'Monthly rent',
      createdAtMs: 1002,
    },
    {
      id: 'tx_seed_mnt',
      uid,
      type: 'expense',
      amount: 185000,
      currency: 'MNT',
      categoryId: 'cat_food',
      accountId: 'acc_mnt_daily',
      toAccountId: '',
      date: `${curMonth}-04`,
      merchant: 'Nomin Supermarket',
      notes: 'Weekly groceries in MNT',
      createdAtMs: 10025,
    },
    {
      id: 'tx_seed_3',
      uid,
      type: 'expense',
      amount: 425.5,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${curMonth}-05`,
      merchant: 'Whole Foods Market',
      notes: 'Groceries',
      createdAtMs: 1003,
    },
    {
      id: 'tx_seed_4',
      uid,
      type: 'expense',
      amount: 210,
      currency: 'USD',
      categoryId: 'cat_shopping',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${curMonth}-07`,
      merchant: 'Uniqlo',
      notes: 'Winter coat',
      createdAtMs: 1004,
    },
    {
      id: 'tx_seed_5',
      uid,
      type: 'transfer',
      amount: 1000,
      currency: 'USD',
      categoryId: 'transfer',
      accountId: 'acc_main_checking',
      toAccountId: 'acc_savings',
      date: `${curMonth}-08`,
      merchant: 'Monthly Reserve Sweep',
      notes: '',
      createdAtMs: 1005,
    },
    {
      id: 'tx_seed_6',
      uid,
      type: 'income',
      amount: 5800,
      currency: 'USD',
      categoryId: 'cat_salary',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${prevMonth}-01`,
      merchant: 'Payroll Direct Deposit',
      notes: 'Prior month salary',
      createdAtMs: 901,
    },
    {
      id: 'tx_seed_7',
      uid,
      type: 'expense',
      amount: 1650,
      currency: 'USD',
      categoryId: 'cat_housing',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${prevMonth}-02`,
      merchant: 'Metropolitan Residence',
      notes: 'Prior month rent',
      createdAtMs: 902,
    },
    {
      id: 'tx_seed_8',
      uid,
      type: 'expense',
      amount: 340,
      currency: 'USD',
      categoryId: 'cat_food',
      accountId: 'acc_main_checking',
      toAccountId: '',
      date: `${prevMonth}-09`,
      merchant: 'Trader Joes',
      notes: '',
      createdAtMs: 903,
    },
  ];

  const budgets: Budget[] = [
    { id: 'cat_food', uid, categoryId: 'cat_food', limit: 600 },
    { id: 'cat_housing', uid, categoryId: 'cat_housing', limit: 1650 },
    { id: 'cat_shopping', uid, categoryId: 'cat_shopping', limit: 400 },
  ];

  const subscriptions: Subscription[] = [
    {
      id: 'sub_seed_rent',
      uid,
      name: 'Metropolitan Residence Rent',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'rent',
      amount: 1650,
      currency: 'USD',
      billingDay: 2,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_housing',
      accountId: 'acc_main_checking',
      active: true,
      notes: 'Apartment lease',
    },
    {
      id: 'sub_seed_elec',
      uid,
      name: 'Electricity Bill',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'electricity',
      amount: 85,
      currency: 'USD',
      billingDay: Math.min(28, now.getDate() + 4),
      billingDayOfWeek: 1,
      remindDaysBefore: 5,
      categoryId: 'cat_utilities',
      accountId: 'acc_main_checking',
      active: true,
      notes: 'Monthly power & grid fee',
    },
    {
      id: 'sub_seed_1',
      uid,
      name: 'Unitel Fiber',
      group: 'housing_utilities',
      frequency: 'monthly',
      subtype: 'internet',
      amount: 65000,
      currency: 'MNT',
      billingDay: now.getDate(),
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_utilities',
      accountId: 'acc_mnt_daily',
      active: true,
      notes: 'Home fiber plan in MNT',
    },
    {
      id: 'sub_seed_gym',
      uid,
      name: 'River Club Fitness',
      group: 'memberships',
      frequency: 'monthly',
      subtype: 'fitness',
      amount: 65,
      currency: 'USD',
      billingDay: 20,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_healthcare',
      accountId: 'acc_main_checking',
      active: true,
      notes: 'All-access gym membership',
    },
    {
      id: 'sub_seed_2',
      uid,
      name: 'Cloud Storage Pro',
      group: 'subscriptions',
      frequency: 'monthly',
      subtype: 'software',
      amount: 9.99,
      currency: 'USD',
      billingDay: soonBillingDay,
      billingDayOfWeek: 1,
      remindDaysBefore: 3,
      categoryId: 'cat_utilities',
      accountId: 'acc_main_checking',
      active: true,
      notes: '2TB backup plan',
    },
    {
      id: 'sub_seed_weekly',
      uid,
      name: 'Weekly Commute Pass',
      group: 'subscriptions',
      frequency: 'weekly',
      subtype: 'general',
      amount: 18,
      currency: 'USD',
      billingDay: 1,
      billingDayOfWeek: 5,
      remindDaysBefore: 2,
      categoryId: 'cat_transport',
      accountId: 'acc_main_checking',
      active: true,
      notes: 'Every Friday',
    },
  ];

  const goals: Goal[] = [
    {
      id: 'goal_seed_emergency',
      uid,
      name: '6-Month Emergency Reserve',
      category: 'emergency',
      targetAmount: 25000,
      currentAmount: 18500,
      currency: 'USD',
      targetDate: `${now.getFullYear() + 1}-06-01`,
      linkedAccountId: 'acc_savings',
      notes: 'Core household liquidity buffer',
    },
    {
      id: 'goal_seed_travel',
      uid,
      name: 'Family Winter Trip',
      category: 'travel',
      targetAmount: 12000000,
      currentAmount: 4850000,
      currency: 'MNT',
      targetDate: `${now.getFullYear() + 1}-01-15`,
      linkedAccountId: 'acc_mnt_daily',
      notes: 'Saved in MNT travel fund',
    },
  ];

  const loans: Loan[] = [
    {
      id: 'loan_seed_mortgage',
      uid,
      name: '8% Housing Mortgage',
      loanType: 'mortgage',
      principalAmount: 180000000,
      remainingBalance: 134500000,
      interestRate: 8,
      monthlyPayment: 1650000,
      dueDay: 15,
      currency: 'MNT',
      linkedAccountId: 'acc_mnt_daily',
      notes: 'Khan Bank 20-year residential mortgage',
    },
  ];

  return {
    profile: {
      uid,
      currency: 'USD',
      language: 'en',
      theme: 'dark',
      paydayDay: 1,
      exchangeRates: { ...DEFAULT_USD_EXCHANGE_RATES },
      initialized: true,
    },
    accounts,
    categories,
    transactions,
    budgets,
    subscriptions,
    goals,
    loans,
  };
}

function createFreshSandboxWorkspace(uid: string) {
  return {
    profile: {
      uid,
      currency: 'USD' as CurrencyCode,
      language: 'en' as LanguageCode,
      theme: 'dark' as ThemeMode,
      paydayDay: 1,
      exchangeRates: { ...DEFAULT_USD_EXCHANGE_RATES },
      initialized: true,
    },
    accounts: [
      {
        id: 'acc_main_checking',
        uid,
        name: 'Main Checking',
        type: 'checking' as AccountType,
        currency: 'USD' as CurrencyCode,
        bankName: 'none' as BankCode,
        customBankName: '',
        accountNumber: '',
        balance: 0,
        archived: false,
      },
    ],
    categories: DEFAULT_CATEGORIES.map((c) => ({
      id: c.id,
      uid,
      name: c.name,
      type: c.type,
      color: c.color,
      isDefault: true,
    })),
    transactions: [] as Transaction[],
    budgets: [] as Budget[],
    subscriptions: [] as Subscription[],
    goals: [] as Goal[],
    loans: [] as Loan[],
  };
}

export function useFinanceWorkspace(options?: {
  onNavigateToSubscriptions?: () => void;
  enableBusinessSync?: boolean;
}) {
  const onNavigateToSubscriptionsRef = useRef(options?.onNavigateToSubscriptions);
  onNavigateToSubscriptionsRef.current = options?.onNavigateToSubscriptions;
  const enableBusinessSync = Boolean(options?.enableBusinessSync);

  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isAutostartSandbox = params?.get('autostart') === '1';
  const isSeededSandbox = isAutostartSandbox && params?.get('seed') === '1';

  const [authReady, setAuthReady] = useState(isAutostartSandbox);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [guestCurrency, setGuestCurrency] = useState<CurrencyCode>(() => {
    try {
      const saved = window.localStorage.getItem('ger_finance_currency');
      if (saved === 'USD' || saved === 'MNT' || saved === 'EUR' || saved === 'CNY') {
        return saved;
      }
      return 'USD';
    } catch {
      return 'USD';
    }
  });

  const [guestLanguage, setGuestLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem('ger_finance_lang');
      return saved === 'mn' ? 'mn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [guestTheme, setGuestTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('ger_finance_theme');
      return saved === 'glass' ? 'glass' : saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [loadingData, setLoadingData] = useState(!isAutostartSandbox);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [ventures, setVentures] = useState<BusinessVenture[]>([]);
  const [invoices, setInvoices] = useState<BusinessInvoice[]>([]);
  const [businessExpenses, setBusinessExpenses] = useState<BusinessExpense[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fxScopeKey = isAutostartSandbox ? 'sandbox_user' : user?.uid ?? null;
  const [fxAutoSync, setFxAutoSync] = useState<boolean>(() =>
    getFxAutoSyncPref(isAutostartSandbox ? 'sandbox_user' : 'default')
  );
  const [fxSyncMeta, setFxSyncMeta] = useState<FxSyncMeta | null>(() =>
    getLastFxSyncMeta(isAutostartSandbox ? 'sandbox_user' : 'default')
  );
  const [fxSyncing, setFxSyncing] = useState(false);

  const sandboxInitRef = useRef(false);
  const notifiedRenewalsRef = useRef(false);
  const autoChargeAttemptedRef = useRef<Set<string>>(new Set());
  const autoChargeRunningRef = useRef(false);
  const loanAutoPayAttemptedRef = useRef<Set<string>>(new Set());
  const loanAutoPayRunningRef = useRef(false);
  const fxAutoAttemptedRef = useRef<string | null>(null);
  const fxSyncInFlightRef = useRef(false);
  const pendingThemeRef = useRef<ThemeMode | null>(null);

  const activeCurrency: CurrencyCode = profile?.currency ?? guestCurrency;
  const activeLanguage: LanguageCode = profile?.language ?? guestLanguage;
  const activeTheme: ThemeMode = profile?.theme ?? guestTheme;
  const activePaydayDay: number = clampPaydayDay(profile?.paydayDay);
  const activeExchangeRates: ExchangeRatesMap = useMemo(
    () => resolveExchangeRates(profile?.exchangeRates),
    [profile?.exchangeRates]
  );

  const syncedGoalIds = useMemo(
    () => goals.filter((g) => g.syncWithAccount && g.linkedAccountId).map((g) => g.id),
    [goals]
  );

  // Synchronize HTML root dark/light/glass class and color-scheme
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', activeTheme === 'dark');
    root.classList.toggle('light', activeTheme === 'light');
    root.classList.toggle('glass', activeTheme === 'glass');
    root.style.colorScheme = activeTheme === 'light' ? 'light' : 'dark';
    try {
      window.localStorage.setItem('ger_finance_theme', activeTheme);
    } catch {
      // ignore storage errors
    }
  }, [activeTheme]);

  const pushToast = useCallback(
    (
      type: ToastItem['type'],
      title: string,
      message?: string,
      action?: { actionLabel?: string; onAction?: () => void }
    ) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-1),
        { id, type, title, message, actionLabel: action?.actionLabel, onAction: action?.onAction },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action?.onAction ? 6500 : 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Initialize sandbox mode when ?autostart=1 is explicitly set
  useEffect(() => {
    if (!isAutostartSandbox || sandboxInitRef.current) return;
    sandboxInitRef.current = true;
    const data = isSeededSandbox
      ? createSeedWorkspace('sandbox_user')
      : createFreshSandboxWorkspace('sandbox_user');
    setProfile(data.profile);
    setAccounts(data.accounts);
    setCategories(data.categories);
    setTransactions(data.transactions);
    setBudgets(data.budgets);
    setSubscriptions(data.subscriptions);
    setGoals(data.goals);
    setLoans(data.loans);
    setLoadingData(false);
  }, [isAutostartSandbox, isSeededSandbox]);

  // Automatic subscription renewal notification once workspace data is loaded
  useEffect(() => {
    if (loadingData || notifiedRenewalsRef.current) return;
    if (subscriptions.length === 0) return;
    notifiedRenewalsRef.current = true;
    const due = getUpcomingRenewalAlerts(subscriptions, new Date(), transactions);
    if (due.length > 0) {
      const t = getTranslations(activeLanguage);
      const summary = due
        .slice(0, 2)
        .map((st) => {
          const when =
            st.daysUntilRenewal === 0
              ? t.dashboard.renewsToday
              : st.daysUntilRenewal === 1
                ? t.dashboard.renewsTomorrow
                : t.dashboard.renewsInDays(st.daysUntilRenewal);
          return `${st.subscription.name} (${when})`;
        })
        .join(' · ');
      pushToast(
        'info',
        t.toasts.renewalAlertTitle(due.length),
        t.toasts.renewalAlertDesc(summary),
        onNavigateToSubscriptionsRef.current
          ? {
              actionLabel: t.toasts.renewalAlertAction,
              onAction: () => onNavigateToSubscriptionsRef.current?.(),
            }
          : undefined
      );
    }
  }, [loadingData, subscriptions, transactions, activeLanguage, pushToast]);

  // Automatically log recurring expenses into Transactions on their renewal date (or when left on today)
  useEffect(() => {
    if (loadingData || autoChargeRunningRef.current) return;
    if (!isAutostartSandbox && !user) return;
    if (subscriptions.length === 0 || accounts.length === 0 || categories.length === 0) return;

    const today = new Date();
    const todayISO = getTodayISO(today);
    const scopeKey = isAutostartSandbox ? 'sandbox_user' : user?.uid ?? '';
    if (!scopeKey) return;

    const candidates = subscriptions
      .map((sub) => ({
        sub,
        check: shouldAutoChargeRecurringToday(sub, transactions, accounts, categories, today),
      }))
      .filter(({ sub, check }) => {
        if (!check.eligible) return false;
        const attemptKey = `${scopeKey}:${sub.id}:${check.chargeDateISO}`;
        return !autoChargeAttemptedRef.current.has(attemptKey);
      });

    if (candidates.length === 0) return;

    for (const { sub, check } of candidates) {
      autoChargeAttemptedRef.current.add(`${scopeKey}:${sub.id}:${check.chargeDateISO}`);
    }

    const t = getTranslations(activeLanguage);
    const expenseAutoNote = t.subscriptions.autoChargedTxNote;
    const incomeAutoNote = t.subscriptions.autoDepositedTxNote;

    if (isAutostartSandbox) {
      const accountCurrencyMap = buildAccountCurrencyMap(accounts, activeCurrency);
      const netDeltas: Record<string, number> = {};
      const newTxs: Transaction[] = [];
      const completedSubIds = new Set<string>();
      const chargedExpenseNames: string[] = [];
      const depositedIncomeNames: string[] = [];

      for (const { sub, check } of candidates) {
        const txCur: CurrencyCode =
          sub.currency ?? accountCurrencyMap[check.accountId] ?? activeCurrency;
        const roundedAmt = Math.round(sub.amount * 10000) / 10000;
        const deltas = computeTransactionBalanceDeltas(
          {
            type: check.kind,
            amount: roundedAmt,
            currency: txCur,
            accountId: check.accountId,
            toAccountId: '',
          },
          null,
          accountCurrencyMap,
          activeExchangeRates,
          activeCurrency
        );
        for (const [accId, d] of Object.entries(deltas)) {
          netDeltas[accId] = Math.round(((netDeltas[accId] ?? 0) + d) * 10000) / 10000;
        }

        const autoNote = check.kind === 'income' ? incomeAutoNote : expenseAutoNote;
        const combinedNotes = sub.notes?.trim()
          ? `${autoNote} · ${sub.notes.trim()}`.slice(0, 500)
          : autoNote;
        const sanitizedSubId = sub.id.replace(/[^a-zA-Z0-9_\-]/g, '_');

        newTxs.push({
          id: `auto_${sanitizedSubId}_${check.chargeDateISO}`.slice(0, 128),
          uid: 'sandbox_user',
          type: check.kind,
          amount: roundedAmt,
          currency: txCur,
          categoryId: check.categoryId,
          accountId: check.accountId,
          toAccountId: '',
          recurringId: sub.id,
          loanId: '',
          date: todayISO,
          merchant:
            sub.name.trim().slice(0, 100) ||
            (check.kind === 'income' ? 'Recurring Income' : 'Recurring Expense'),
          notes: combinedNotes,
          createdAtMs: Date.now(),
        });

        if (check.totalMonths > 0 && check.chargedCount + 1 >= check.totalMonths) {
          completedSubIds.add(sub.id);
        }
        if (check.kind === 'income') {
          depositedIncomeNames.push(sub.name);
        } else {
          chargedExpenseNames.push(sub.name);
        }
      }

      if (newTxs.length > 0) {
        const nextAccountsList = accounts.map((acc) => {
          const delta = netDeltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );
        setTransactions((prev) => {
          const existingIds = new Set(prev.map((tx) => tx.id));
          const uniqueNew = newTxs.filter((tx) => !existingIds.has(tx.id));
          return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
        });
        if (completedSubIds.size > 0) {
          setSubscriptions((prev) =>
            prev.map((s) => (completedSubIds.has(s.id) ? { ...s, active: false } : s))
          );
        }
        if (depositedIncomeNames.length > 0) {
          pushToast(
            'success',
            t.toasts.incomeAutoDepositedTitle(depositedIncomeNames.length),
            t.toasts.incomeAutoDepositedDesc(depositedIncomeNames.slice(0, 3).join(', '))
          );
        }
        if (chargedExpenseNames.length > 0) {
          pushToast(
            'info',
            t.toasts.subAutoChargedTitle(chargedExpenseNames.length),
            t.toasts.subAutoChargedDesc(chargedExpenseNames.slice(0, 3).join(', '))
          );
        }
      }
      return;
    }

    if (!user) return;
    autoChargeRunningRef.current = true;
    void (async () => {
      const chargedExpenseNames: string[] = [];
      const depositedIncomeNames: string[] = [];
      try {
        for (const { sub, check } of candidates) {
          const autoNote = check.kind === 'income' ? incomeAutoNote : expenseAutoNote;
          const combinedNotes = sub.notes?.trim()
            ? `${autoNote} · ${sub.notes.trim()}`.slice(0, 500)
            : autoNote;
          const didCharge = await autoChargeSubscriptionAtomic(
            user.uid,
            sub,
            check.chargeDateISO,
            check.accountId,
            check.categoryId,
            check.chargedCount,
            combinedNotes,
            syncedGoalIds
          );
          if (didCharge) {
            if (check.kind === 'income') {
              depositedIncomeNames.push(sub.name);
            } else {
              chargedExpenseNames.push(sub.name);
            }
          }
        }
        if (depositedIncomeNames.length > 0) {
          pushToast(
            'success',
            t.toasts.incomeAutoDepositedTitle(depositedIncomeNames.length),
            t.toasts.incomeAutoDepositedDesc(depositedIncomeNames.slice(0, 3).join(', '))
          );
        }
        if (chargedExpenseNames.length > 0) {
          pushToast(
            'info',
            t.toasts.subAutoChargedTitle(chargedExpenseNames.length),
            t.toasts.subAutoChargedDesc(chargedExpenseNames.slice(0, 3).join(', '))
          );
        }
      } catch {
        // Error already reported via handleFirestoreError
      } finally {
        autoChargeRunningRef.current = false;
      }
    })();
  }, [
    loadingData,
    isAutostartSandbox,
    user,
    subscriptions,
    transactions,
    accounts,
    categories,
    syncedGoalIds,
    activeLanguage,
    activeCurrency,
    activeExchangeRates,
    pushToast,
  ]);

  // Automatically pay loans linked to a bank account with autoPay enabled on their due day
  useEffect(() => {
    if (loadingData || loanAutoPayRunningRef.current) return;
    if (!isAutostartSandbox && !user) return;
    if (loans.length === 0 || accounts.length === 0 || categories.length === 0) return;

    const today = new Date();
    const scopeKey = isAutostartSandbox ? 'sandbox_user' : user?.uid ?? '';
    if (!scopeKey) return;

    const candidates = loans
      .map((loan) => ({
        loan,
        check: shouldAutoPayLoanToday(loan, transactions, accounts, categories, today),
      }))
      .filter(({ loan, check }) => {
        if (!check.eligible) return false;
        const attemptKey = `${scopeKey}:${loan.id}:${check.chargeDateISO}`;
        return !loanAutoPayAttemptedRef.current.has(attemptKey);
      });

    if (candidates.length === 0) return;

    for (const { loan, check } of candidates) {
      loanAutoPayAttemptedRef.current.add(`${scopeKey}:${loan.id}:${check.chargeDateISO}`);
    }

    const t = getTranslations(activeLanguage);
    const autoLoanNote = t.goals.autoPaidLoanTxNote;

    if (isAutostartSandbox) {
      const accountCurrencyMap = buildAccountCurrencyMap(accounts, activeCurrency);
      const netDeltas: Record<string, number> = {};
      const loanPayMap: Record<string, number> = {};
      const newTxs: Transaction[] = [];
      const paidNames: string[] = [];

      for (const { loan, check } of candidates) {
        const accCur = accountCurrencyMap[check.accountId] ?? activeCurrency;
        const debitInAccCur =
          loan.currency === accCur
            ? check.paymentAmount
            : Math.round(
                convertCurrency(check.paymentAmount, loan.currency, accCur, activeExchangeRates) *
                  10000
              ) / 10000;
        netDeltas[check.accountId] =
          Math.round(((netDeltas[check.accountId] ?? 0) - debitInAccCur) * 10000) / 10000;
        loanPayMap[loan.id] = (loanPayMap[loan.id] ?? 0) + check.paymentAmount;

        const sanitizedLoanId = loan.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
        newTxs.push({
          id: `autoloan_${sanitizedLoanId}_${check.chargeDateISO}`.slice(0, 128),
          uid: 'sandbox_user',
          type: 'expense',
          amount: debitInAccCur,
          currency: accCur,
          categoryId: check.categoryId,
          accountId: check.accountId,
          toAccountId: '',
          recurringId: '',
          loanId: loan.id,
          goalId: '',
          date: check.chargeDateISO,
          merchant: loan.name.trim().slice(0, 100) || 'Loan Payment',
          notes: autoLoanNote,
          createdAtMs: Date.now(),
        });
        paidNames.push(loan.name);
      }

      if (newTxs.length > 0) {
        const nextAccountsList = accounts.map((acc) => {
          const delta = netDeltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );
        setLoans((prevLoans) =>
          prevLoans.map((l) => {
            const paid = loanPayMap[l.id] ?? 0;
            return paid <= 0
              ? l
              : {
                  ...l,
                  remainingBalance: Math.max(
                    0,
                    Math.round((l.remainingBalance - paid) * 10000) / 10000
                  ),
                };
          })
        );
        setTransactions((prev) => {
          const existingIds = new Set(prev.map((tx) => tx.id));
          const uniqueNew = newTxs.filter((tx) => !existingIds.has(tx.id));
          return uniqueNew.length > 0 ? [...uniqueNew, ...prev] : prev;
        });
        pushToast(
          'info',
          t.toasts.loanAutoPaidTitle(paidNames.length),
          t.toasts.loanAutoPaidDesc(paidNames.slice(0, 3).join(', '))
        );
      }
      return;
    }

    if (!user) return;
    loanAutoPayRunningRef.current = true;
    void (async () => {
      const paidNames: string[] = [];
      try {
        for (const { loan, check } of candidates) {
          const didPay = await autoPayLoanAtomic(
            user.uid,
            loan,
            check.chargeDateISO,
            check.accountId,
            check.categoryId,
            autoLoanNote,
            syncedGoalIds
          );
          if (didPay) {
            paidNames.push(loan.name);
          }
        }
        if (paidNames.length > 0) {
          pushToast(
            'info',
            t.toasts.loanAutoPaidTitle(paidNames.length),
            t.toasts.loanAutoPaidDesc(paidNames.slice(0, 3).join(', '))
          );
        }
      } catch {
        // Error already reported via handleFirestoreError
      } finally {
        loanAutoPayRunningRef.current = false;
      }
    })();
  }, [
    loadingData,
    isAutostartSandbox,
    user,
    loans,
    transactions,
    accounts,
    categories,
    syncedGoalIds,
    activeLanguage,
    activeCurrency,
    activeExchangeRates,
    pushToast,
  ]);

  // Real Firebase Auth & Firestore Subscriptions
  useEffect(() => {
    if (isAutostartSandbox) return;

    testFirestoreConnection();

    let unsubWorkspace: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }
      notifiedRenewalsRef.current = false;
      autoChargeAttemptedRef.current.clear();
      loanAutoPayAttemptedRef.current.clear();

      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setProfile(null);
        setAccounts([]);
        setCategories([]);
        setTransactions([]);
        setBudgets([]);
        setSubscriptions([]);
        setGoals([]);
        setLoans([]);
        setLoadingData(false);
        return;
      }

      setLoadingData(true);
      try {
        await ensureUserInitialized(firebaseUser.uid);

        let gotAccounts = false;
        let gotCategories = false;
        let gotTransactions = false;
        let gotBudgets = false;
        let gotSubscriptions = false;
        let gotGoals = false;
        let gotLoans = false;

        const maybeFinishLoading = () => {
          if (
            gotAccounts &&
            gotCategories &&
            gotTransactions &&
            gotBudgets &&
            gotSubscriptions &&
            gotGoals &&
            gotLoans
          ) {
            setLoadingData(false);
          }
        };

        unsubWorkspace = subscribeUserWorkspace(firebaseUser.uid, {
          onProfile: (p) => {
            if (p && pendingThemeRef.current) {
              if (p.theme === pendingThemeRef.current) {
                pendingThemeRef.current = null;
                setProfile(p);
                setGuestTheme(p.theme);
              } else {
                setProfile({ ...p, theme: pendingThemeRef.current });
              }
              return;
            }
            setProfile(p);
            if (p?.currency) {
              setGuestCurrency(p.currency);
            }
            if (p?.theme) {
              setGuestTheme(p.theme);
            }
          },
          onAccounts: (list) => {
            setAccounts(list);
            gotAccounts = true;
            maybeFinishLoading();
          },
          onCategories: (list) => {
            setCategories(list);
            gotCategories = true;
            maybeFinishLoading();
          },
          onTransactions: (list) => {
            setTransactions(list);
            gotTransactions = true;
            maybeFinishLoading();
          },
          onBudgets: (list) => {
            setBudgets(list);
            gotBudgets = true;
            maybeFinishLoading();
          },
          onSubscriptions: (list) => {
            setSubscriptions(list);
            gotSubscriptions = true;
            maybeFinishLoading();
          },
          onGoals: (list) => {
            setGoals(list);
            gotGoals = true;
            maybeFinishLoading();
          },
          onLoans: (list) => {
            setLoans(list);
            gotLoans = true;
            maybeFinishLoading();
          },
          onError: (err) => {
            setLoadingData(false);
            pushToast('error', 'Sync error', err.message.slice(0, 120));
          },
        });
      } catch (error) {
        setLoadingData(false);
        pushToast(
          'error',
          'Workspace initialization failed',
          error instanceof Error ? error.message : 'Unable to load Firestore workspace.'
        );
      }
    });

    return () => {
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
    };
  }, [isAutostartSandbox, pushToast]);

  // Lazy-subscribe to Business collections only when Business, Settings, or Command Palette is open
  useEffect(() => {
    if (isAutostartSandbox || !user || !enableBusinessSync) return;
    const unsubBusiness = subscribeBusinessWorkspace(user.uid, {
      onVentures: setVentures,
      onInvoices: setInvoices,
      onBusinessExpenses: setBusinessExpenses,
      onError: (err) => {
        pushToast('error', 'Business sync error', err.message.slice(0, 120));
      },
    });
    return () => unsubBusiness();
  }, [enableBusinessSync, isAutostartSandbox, user, pushToast]);

  const handleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message.replace('Firebase: ', '')
          : 'Google sign-in was cancelled or blocked.';
      setAuthError(msg);
      pushToast('error', 'Sign-in failed', msg);
    } finally {
      setSigningIn(false);
    }
  }, [pushToast]);

  const handleSignOut = useCallback(async () => {
    const t = getTranslations(activeLanguage);
    if (isAutostartSandbox) {
      window.location.href = '/';
      return;
    }
    try {
      await signOut(auth);
      pushToast('info', t.toasts.signedOut, t.toasts.signedOutDesc);
    } catch {
      pushToast('error', t.toasts.genericError);
    }
  }, [activeLanguage, isAutostartSandbox, pushToast]);

  const handleChangeCurrency = useCallback(
    async (nextCurrency: CurrencyCode) => {
      setGuestCurrency(nextCurrency);
      try {
        window.localStorage.setItem('ger_finance_currency', nextCurrency);
      } catch {
        // ignore storage errors
      }
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setProfile((prev) => (prev ? { ...prev, currency: nextCurrency } : null));
        pushToast('success', t.toasts.currencyUpdated, t.toasts.currencyUpdatedDesc(nextCurrency));
        return;
      }
      if (!user) return;
      try {
        await updateUserCurrency(user.uid, nextCurrency);
        pushToast('success', t.toasts.currencyUpdated, t.toasts.currencyUpdatedDesc(nextCurrency));
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleChangeLanguage = useCallback(
    async (nextLang: LanguageCode) => {
      setGuestLanguage(nextLang);
      try {
        window.localStorage.setItem('ger_finance_lang', nextLang);
      } catch {
        // ignore storage errors
      }
      const nextT = getTranslations(nextLang);
      if (isAutostartSandbox) {
        setProfile((prev) => (prev ? { ...prev, language: nextLang } : null));
        pushToast('success', nextT.toasts.languageUpdated, nextT.toasts.languageUpdatedDesc);
        return;
      }
      if (!user) return;
      try {
        await updateUserLanguage(user.uid, nextLang);
        pushToast('success', nextT.toasts.languageUpdated, nextT.toasts.languageUpdatedDesc);
      } catch {
        pushToast('error', nextT.toasts.genericError);
      }
    },
    [isAutostartSandbox, user, pushToast]
  );

  const handleChangeTheme = useCallback(
    async (nextTheme: ThemeMode) => {
      pendingThemeRef.current = nextTheme;
      setGuestTheme(nextTheme);
      const root = document.documentElement;
      root.classList.toggle('dark', nextTheme === 'dark');
      root.classList.toggle('light', nextTheme === 'light');
      root.classList.toggle('glass', nextTheme === 'glass');
      root.style.colorScheme = nextTheme === 'light' ? 'light' : 'dark';
      try {
        window.localStorage.setItem('ger_finance_theme', nextTheme);
      } catch {
        // ignore storage errors
      }
      setProfile((prev) => (prev ? { ...prev, theme: nextTheme } : null));
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        pendingThemeRef.current = null;
        pushToast('success', t.toasts.themeUpdated, t.toasts.themeUpdatedDesc(nextTheme));
        return;
      }
      if (!user) {
        pendingThemeRef.current = null;
        return;
      }
      try {
        await updateUserTheme(user.uid, nextTheme);
        pendingThemeRef.current = null;
        pushToast('success', t.toasts.themeUpdated, t.toasts.themeUpdatedDesc(nextTheme));
      } catch {
        // Keep local nextTheme active in session even if remote sync fails
        pushToast('success', t.toasts.themeUpdated, t.toasts.themeUpdatedDesc(nextTheme));
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleChangePaydayDay = useCallback(
    async (nextDay: number) => {
      const clamped = clampPaydayDay(nextDay);
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setProfile((prev) => (prev ? { ...prev, paydayDay: clamped } : null));
        pushToast('success', t.toasts.paydayUpdated, t.toasts.paydayUpdatedDesc(clamped));
        return;
      }
      if (!user) return;
      try {
        await updateUserPaydayDay(user.uid, clamped);
        pushToast('success', t.toasts.paydayUpdated, t.toasts.paydayUpdatedDesc(clamped));
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveExchangeRates = useCallback(
    async (nextRates: ExchangeRatesMap, options?: { pauseAutoSync?: boolean }) => {
      const resolved = resolveExchangeRates(nextRates);
      const t = getTranslations(activeLanguage);
      if (options?.pauseAutoSync && fxScopeKey) {
        setFxAutoSyncPref(fxScopeKey, false);
        setFxAutoSync(false);
        setLastFxSyncMeta(fxScopeKey, null);
        setFxSyncMeta(null);
      }
      if (isAutostartSandbox) {
        setProfile((prev) => (prev ? { ...prev, exchangeRates: resolved } : null));
        pushToast('success', t.toasts.ratesUpdated, t.toasts.ratesUpdatedDesc);
        return;
      }
      if (!user) return;
      try {
        await updateUserExchangeRates(user.uid, resolved);
        pushToast('success', t.toasts.ratesUpdated, t.toasts.ratesUpdatedDesc);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, fxScopeKey, isAutostartSandbox, user, pushToast]
  );

  const handleSyncLiveExchangeRates = useCallback(
    async (silent = false) => {
      if (fxSyncInFlightRef.current) return;
      if (!isAutostartSandbox && !user) return;
      fxSyncInFlightRef.current = true;
      setFxSyncing(true);
      const t = getTranslations(activeLanguage);
      const scope = fxScopeKey ?? 'default';
      try {
        const fetched = await fetchDailyUsdRates();
        if (isAutostartSandbox) {
          setProfile((prev) => (prev ? { ...prev, exchangeRates: fetched.rates } : null));
        } else if (user) {
          await updateUserExchangeRates(user.uid, fetched.rates);
        }
        const meta: FxSyncMeta = {
          syncedDayISO: getTodayISO(),
          updatedDateISO: fetched.updatedDateISO,
          providerName: fetched.providerName,
        };
        setLastFxSyncMeta(scope, meta);
        setFxSyncMeta(meta);
        if (!silent) {
          const summary = `1 USD = ₮${Math.round(fetched.rates.MNT).toLocaleString('en-US')} · €${fetched.rates.EUR.toFixed(2)} · ¥${fetched.rates.CNY.toFixed(2)}`;
          pushToast('success', t.toasts.fxLiveSynced, t.toasts.fxLiveSyncedDesc(summary));
        }
      } catch {
        if (!silent) {
          pushToast('error', t.toasts.fxSyncFailed, t.toasts.fxSyncFailedDesc);
        }
      } finally {
        fxSyncInFlightRef.current = false;
        setFxSyncing(false);
      }
    },
    [activeLanguage, fxScopeKey, isAutostartSandbox, user, pushToast]
  );

  const handleToggleFxAutoSync = useCallback(
    async (enabled: boolean) => {
      const scope = fxScopeKey ?? 'default';
      setFxAutoSyncPref(scope, enabled);
      setFxAutoSync(enabled);
      if (enabled) {
        const todayISO = getTodayISO();
        if (fxSyncMeta?.syncedDayISO !== todayISO) {
          await handleSyncLiveExchangeRates(false);
        }
      }
    },
    [fxScopeKey, fxSyncMeta?.syncedDayISO, handleSyncLiveExchangeRates]
  );

  // Load per-user FX preferences when authenticated scope changes
  useEffect(() => {
    if (!fxScopeKey) return;
    setFxAutoSync(getFxAutoSyncPref(fxScopeKey));
    setFxSyncMeta(getLastFxSyncMeta(fxScopeKey));
  }, [fxScopeKey]);

  // Automatically sync daily exchange rates once per calendar day when enabled
  useEffect(() => {
    if (loadingData || !fxScopeKey || !fxAutoSync) return;
    const todayISO = getTodayISO();
    const attemptKey = `${fxScopeKey}:${todayISO}`;
    const savedMeta = getLastFxSyncMeta(fxScopeKey);
    if (savedMeta?.syncedDayISO === todayISO) return;
    if (fxAutoAttemptedRef.current === attemptKey) return;
    fxAutoAttemptedRef.current = attemptKey;
    void handleSyncLiveExchangeRates(true);
  }, [loadingData, fxScopeKey, fxAutoSync, handleSyncLiveExchangeRates]);

  const handleSaveTransaction = useCallback(
    async (input: TransactionInput, existingTx?: Transaction | null) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        const accountCurrencyMap = buildAccountCurrencyMap(accounts, activeCurrency);
        const resolvedTxCur: CurrencyCode =
          input.currency ?? accountCurrencyMap[input.accountId] ?? activeCurrency;

        let resolvedCategoryId =
          input.type === 'transfer' ? input.categoryId || 'transfer' : input.categoryId;
        const trimmedInline = input.inlineCategoryName?.trim().slice(0, 50) ?? '';
        const catType: CategoryType = input.type === 'income' ? 'income' : 'expense';
        if (trimmedInline) {
          const matched = categories.find(
            (c) =>
              c.type === catType &&
              c.name.trim().toLowerCase() === trimmedInline.toLowerCase()
          );
          if (matched) {
            resolvedCategoryId = matched.id;
          } else {
            const newCatId = generateSafeId('cat');
            resolvedCategoryId = newCatId;
            const newCat: Category = {
              id: newCatId,
              uid: 'sandbox_user',
              name: trimmedInline,
              type: catType,
              color: input.inlineCategoryColor || '#38BDF8',
              isDefault: false,
            };
            setCategories((prev) => [...prev, newCat]);
          }
        }

        const deltas = computeTransactionBalanceDeltas(
          { ...input, currency: resolvedTxCur },
          existingTx,
          accountCurrencyMap,
          activeExchangeRates,
          activeCurrency
        );
        const nextAccountsList = accounts.map((acc) => {
          const delta = deltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);

        const oldLoanId = (existingTx?.loanId ?? '').trim();
        const newLoanId = (input.type === 'expense' ? (input.loanId ?? existingTx?.loanId ?? '') : '').trim();
        if (oldLoanId || newLoanId) {
          setLoans((prevLoans) =>
            prevLoans.map((l) => {
              let delta = 0;
              if (existingTx && oldLoanId === l.id && existingTx.type === 'expense') {
                const oldTxCur = existingTx.currency ?? accountCurrencyMap[existingTx.accountId] ?? activeCurrency;
                delta += convertCurrency(existingTx.amount, oldTxCur, l.currency, activeExchangeRates);
              }
              if (newLoanId === l.id && input.type === 'expense') {
                delta -= convertCurrency(input.amount, resolvedTxCur, l.currency, activeExchangeRates);
              }
              return Math.abs(delta) < 0.00001
                ? l
                : {
                    ...l,
                    remainingBalance: Math.max(0, Math.round((l.remainingBalance + delta) * 10000) / 10000),
                  };
            })
          );
        }

        const oldGoalId = (existingTx?.goalId ?? '').trim();
        const newGoalId = (input.type !== 'income' ? (input.goalId ?? existingTx?.goalId ?? '') : '').trim();
        setGoals((prevGoals) => {
          const afterManual = prevGoals.map((g) => {
            if (g.syncWithAccount && g.linkedAccountId) return g;
            let delta = 0;
            if (existingTx && oldGoalId === g.id && existingTx.type !== 'income') {
              const oldTxCur = existingTx.currency ?? accountCurrencyMap[existingTx.accountId] ?? activeCurrency;
              delta -= convertCurrency(existingTx.amount, oldTxCur, g.currency, activeExchangeRates);
            }
            if (newGoalId === g.id && input.type !== 'income') {
              delta += convertCurrency(input.amount, resolvedTxCur, g.currency, activeExchangeRates);
            }
            return Math.abs(delta) < 0.00001
              ? g
              : {
                  ...g,
                  currentAmount: Math.max(0, Math.round((g.currentAmount + delta) * 10000) / 10000),
                };
          });
          return syncLinkedGoalsList(afterManual, nextAccountsList, activeExchangeRates, activeCurrency);
        });

        const linkedBizId = (input.businessEntryId ?? existingTx?.businessEntryId ?? '').trim();
        let finalBizId = linkedBizId;
        if (linkedBizId) {
          if (input.type === 'transfer') {
            finalBizId = '';
            setBusinessExpenses((prevBiz) =>
              prevBiz.map((b) => (b.id === linkedBizId ? { ...b, mirrorToLedger: false } : b))
            );
          } else {
            setBusinessExpenses((prevBiz) =>
              prevBiz.map((b) =>
                b.id === linkedBizId
                  ? {
                      ...b,
                      type: input.type === 'income' ? 'income' : 'expense',
                      accountId: input.accountId,
                      name: (input.merchant.trim() || 'Business Entry').slice(0, 80),
                      amount: Math.round(input.amount * 10000) / 10000,
                      currency: resolvedTxCur,
                      date: input.date,
                      notes: input.notes.trim().slice(0, 300),
                    }
                  : b
              )
            );
          }
        }

        if (existingTx) {
          setTransactions((prev) =>
            prev.map((item) =>
              item.id === existingTx.id
                ? {
                    ...item,
                    type: input.type,
                    amount: input.amount,
                    currency: resolvedTxCur,
                    categoryId: resolvedCategoryId,
                    accountId: input.accountId,
                    toAccountId: input.type === 'transfer' ? input.toAccountId : '',
                    recurringId: input.recurringId ?? item.recurringId ?? '',
                    loanId: input.type === 'expense' ? newLoanId : '',
                    goalId: input.type !== 'income' ? newGoalId : '',
                    businessEntryId: finalBizId,
                    date: input.date,
                    merchant: input.merchant,
                    notes: input.notes,
                  }
                : item
            )
          );
          pushToast('success', t.toasts.txUpdated, t.toasts.txBalanceSynced);
        } else {
          const newTx: Transaction = {
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: input.type,
            amount: input.amount,
            currency: resolvedTxCur,
            categoryId: resolvedCategoryId,
            accountId: input.accountId,
            toAccountId: input.type === 'transfer' ? input.toAccountId : '',
            recurringId: input.recurringId ?? '',
            loanId: input.type === 'expense' ? newLoanId : '',
            goalId: input.type !== 'income' ? newGoalId : '',
            businessEntryId: finalBizId,
            date: input.date,
            merchant: input.merchant,
            notes: input.notes,
            createdAtMs: Date.now(),
          };
          setTransactions((prev) => [newTx, ...prev]);
          pushToast('success', t.toasts.txSaved, t.toasts.txBalanceSynced);
        }
        return;
      }

      if (!user) return;
      try {
        await saveTransactionAtomic(user.uid, input, existingTx, categories, syncedGoalIds);
        pushToast(
          'success',
          existingTx ? t.toasts.txUpdated : t.toasts.txSaved,
          t.toasts.txBalanceSynced
        );
      } catch (error) {
        pushToast(
          'error',
          t.toasts.genericError,
          error instanceof Error ? error.message : undefined
        );
        throw error;
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      categories,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const handleDeleteTransaction = useCallback(
    async (tx: Transaction) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        const accountCurrencyMap = buildAccountCurrencyMap(accounts, activeCurrency);
        const deltas = computeDeleteBalanceDeltas(
          tx,
          accountCurrencyMap,
          activeExchangeRates,
          activeCurrency
        );
        const nextAccountsList = accounts.map((acc) => {
          const delta = deltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);

        const oldTxCur = tx.currency ?? accountCurrencyMap[tx.accountId] ?? activeCurrency;
        if (tx.loanId && tx.type === 'expense') {
          setLoans((prevLoans) =>
            prevLoans.map((l) =>
              l.id === tx.loanId
                ? {
                    ...l,
                    remainingBalance: Math.max(
                      0,
                      Math.round(
                        (l.remainingBalance +
                          convertCurrency(tx.amount, oldTxCur, l.currency, activeExchangeRates)) *
                          10000
                      ) / 10000
                    ),
                  }
                : l
            )
          );
        }
        setGoals((prevGoals) => {
          const afterManual = prevGoals.map((g) => {
            if (g.syncWithAccount && g.linkedAccountId) return g;
            if (tx.goalId !== g.id || tx.type === 'income') return g;
            const reverted = convertCurrency(tx.amount, oldTxCur, g.currency, activeExchangeRates);
            return {
              ...g,
              currentAmount: Math.max(0, Math.round((g.currentAmount - reverted) * 10000) / 10000),
            };
          });
          return syncLinkedGoalsList(afterManual, nextAccountsList, activeExchangeRates, activeCurrency);
        });
        if (tx.businessEntryId) {
          setBusinessExpenses((prevBiz) =>
            prevBiz.map((b) => (b.id === tx.businessEntryId ? { ...b, mirrorToLedger: false } : b))
          );
        }

        setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
        pushToast('success', t.toasts.txDeleted, t.toasts.txBalanceRestored);
        return;
      }

      if (!user) return;
      try {
        await deleteTransactionAtomic(user.uid, tx, syncedGoalIds);
        pushToast('success', t.toasts.txDeleted, t.toasts.txBalanceRestored);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const handleSaveAccount = useCallback(
    async (
      data: {
        name: string;
        type: AccountType;
        currency?: CurrencyCode;
        bankName?: BankCode;
        customBankName?: string;
        accountNumber?: string;
        balance: number;
      },
      existingAccount?: Account | null
    ) => {
      const t = getTranslations(activeLanguage);
      const nextCur = data.currency ?? existingAccount?.currency ?? activeCurrency;
      if (isAutostartSandbox) {
        const nextAccountsList = existingAccount
          ? accounts.map((a) => (a.id === existingAccount.id ? { ...a, ...data, currency: nextCur } : a))
          : [
              ...accounts,
              {
                id: generateSafeId('acc'),
                uid: 'sandbox_user',
                bankName: data.bankName ?? ('none' as BankCode),
                customBankName: data.bankName === 'other' ? data.customBankName ?? '' : '',
                accountNumber: data.accountNumber ?? '',
                ...data,
                currency: nextCur,
                archived: false,
              },
            ];
        setAccounts(nextAccountsList);
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );
        pushToast(
          'success',
          existingAccount ? t.toasts.accUpdated : t.toasts.accCreated,
          data.name
        );
        return;
      }

      if (!user) return;
      try {
        await saveAccount(user.uid, { ...data, currency: nextCur }, existingAccount);
        pushToast(
          'success',
          existingAccount ? t.toasts.accUpdated : t.toasts.accCreated,
          data.name
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleToggleArchiveAccount = useCallback(
    async (account: Account) => {
      const t = getTranslations(activeLanguage);
      const nextArchived = !account.archived;
      if (isAutostartSandbox) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === account.id ? { ...a, archived: nextArchived } : a))
        );
        pushToast(
          'success',
          nextArchived ? t.toasts.accArchived : t.toasts.accRestored,
          account.name
        );
        return;
      }
      if (!user) return;
      try {
        await setAccountArchived(user.uid, account.id, nextArchived);
        pushToast(
          'success',
          nextArchived ? t.toasts.accArchived : t.toasts.accRestored,
          account.name
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleImportTransactionsBatch = useCallback(
    async (inputs: TransactionInput[]) => {
      if (inputs.length === 0) return 0;
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        const accountCurrencyMap = buildAccountCurrencyMap(accounts, activeCurrency);
        const netDeltas: Record<string, number> = {};
        const loanPayments: Record<string, number> = {};
        const newTxs: Transaction[] = [];
        for (const inp of inputs) {
          const resolvedCur = inp.currency ?? accountCurrencyMap[inp.accountId] ?? activeCurrency;
          const rowDeltas = computeTransactionBalanceDeltas(
            { ...inp, currency: resolvedCur },
            null,
            accountCurrencyMap,
            activeExchangeRates,
            activeCurrency
          );
          for (const [accId, d] of Object.entries(rowDeltas)) {
            netDeltas[accId] = Math.round(((netDeltas[accId] ?? 0) + d) * 10000) / 10000;
          }
          if (inp.type === 'expense' && inp.loanId?.trim()) {
            const matchedLoan = loans.find((l) => l.id === inp.loanId?.trim());
            if (matchedLoan) {
              const converted = convertCurrency(
                inp.amount,
                resolvedCur,
                matchedLoan.currency,
                activeExchangeRates
              );
              loanPayments[matchedLoan.id] = (loanPayments[matchedLoan.id] ?? 0) + converted;
            }
          }
          newTxs.push({
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: inp.type,
            amount: inp.amount,
            currency: resolvedCur,
            categoryId: inp.categoryId,
            accountId: inp.accountId,
            toAccountId: inp.toAccountId || '',
            recurringId: inp.recurringId ?? '',
            loanId: inp.type === 'expense' ? (inp.loanId ?? '') : '',
            goalId: inp.goalId ?? '',
            businessEntryId: inp.businessEntryId ?? '',
            date: inp.date,
            merchant: inp.merchant,
            notes: inp.notes,
            createdAtMs: Date.now(),
          });
        }
        const nextAccountsList = accounts.map((acc) => {
          const delta = netDeltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);
        if (Object.keys(loanPayments).length > 0) {
          setLoans((prevLoans) =>
            prevLoans.map((l) => {
              const pay = loanPayments[l.id] ?? 0;
              return pay <= 0
                ? l
                : {
                    ...l,
                    remainingBalance: Math.max(
                      0,
                      Math.round((l.remainingBalance - pay) * 10000) / 10000
                    ),
                  };
            })
          );
        }
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );
        setTransactions((prev) => [...newTxs, ...prev]);
        pushToast('success', t.toasts.csvImported, t.toasts.csvImportedDesc(newTxs.length));
        return newTxs.length;
      }

      if (!user) return 0;
      try {
        const count = await importTransactionsBatchAtomic(user.uid, inputs, syncedGoalIds);
        pushToast('success', t.toasts.csvImported, t.toasts.csvImportedDesc(count));
        return count;
      } catch (error) {
        pushToast(
          'error',
          t.toasts.genericError,
          error instanceof Error ? error.message : undefined
        );
        throw error;
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      loans,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const handleCreateCategory = useCallback(
    async (data: { name: string; type: CategoryType; color: string }) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setCategories((prev) => [
          ...prev,
          { id: generateSafeId('cat'), uid: 'sandbox_user', ...data, isDefault: false },
        ]);
        pushToast('success', t.toasts.catCreated, data.name);
        return;
      }
      if (!user) return;
      try {
        await createCustomCategory(user.uid, data);
        pushToast('success', t.toasts.catCreated, data.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleUpdateCategory = useCallback(
    async (categoryId: string, data: { name: string; type: CategoryType; color: string }) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setCategories((prev) =>
          prev.map((c) => (c.id === categoryId ? { ...c, ...data } : c))
        );
        pushToast('success', t.toasts.catUpdated, data.name);
        return;
      }
      if (!user) return;
      try {
        await updateCustomCategory(user.uid, categoryId, data);
        pushToast('success', t.toasts.catUpdated, data.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleDeleteCategory = useCallback(
    async (categoryId: string, replacementCategoryId: string) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setTransactions((prev) =>
          prev.map((tx) =>
            tx.categoryId === categoryId ? { ...tx, categoryId: replacementCategoryId } : tx
          )
        );
        setSubscriptions((prev) =>
          prev.map((sub) =>
            sub.categoryId === categoryId ? { ...sub, categoryId: replacementCategoryId } : sub
          )
        );
        setBudgets((prev) => {
          const oldBud = prev.find((b) => b.categoryId === categoryId);
          const hasReplacementBud = prev.some((b) => b.categoryId === replacementCategoryId);
          const remaining = prev.filter((b) => b.categoryId !== categoryId);
          if (oldBud && !hasReplacementBud) {
            return [
              ...remaining,
              {
                id: replacementCategoryId,
                uid: 'sandbox_user',
                categoryId: replacementCategoryId,
                limit: oldBud.limit,
              },
            ];
          }
          return remaining;
        });
        setCategories((prev) => prev.filter((c) => c.id !== categoryId));
        pushToast('success', t.toasts.catDeleted);
        return;
      }
      if (!user) return;
      try {
        await deleteCategoryWithReassign(user.uid, categoryId, replacementCategoryId);
        pushToast('success', t.toasts.catDeleted);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveBudget = useCallback(
    async (categoryId: string, limit: number, existing?: Budget | null) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        if (existing) {
          setBudgets((prev) =>
            prev.map((b) => (b.id === existing.id ? { ...b, limit } : b))
          );
        } else {
          setBudgets((prev) => [
            ...prev.filter((b) => b.categoryId !== categoryId),
            { id: categoryId, uid: 'sandbox_user', categoryId, limit },
          ]);
        }
        pushToast('success', t.toasts.budgetSaved, t.toasts.budgetUpdatedDesc);
        return;
      }
      if (!user) return;
      try {
        await upsertBudget(user.uid, categoryId, limit, existing);
        pushToast('success', t.toasts.budgetSaved, t.toasts.budgetUpdatedDesc);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleDeleteBudget = useCallback(
    async (budgetId: string) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
        pushToast('success', t.toasts.budgetRemoved);
        return;
      }
      if (!user) return;
      try {
        await removeBudget(user.uid, budgetId);
        pushToast('success', t.toasts.budgetRemoved);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveSubscription = useCallback(
    async (data: SubscriptionInput, existing?: Subscription | null) => {
      const t = getTranslations(activeLanguage);
      const isIncome = data.kind === 'income' || data.group === 'income';
      const resolvedCur =
        data.currency ??
        accounts.find((a) => a.id === data.accountId)?.currency ??
        existing?.currency ??
        activeCurrency;

      // Allow immediate auto-charge / auto-deposit evaluation if an edited schedule's date or account changed to today
      if (existing) {
        const prefix = `:${existing.id}:`;
        for (const key of Array.from(autoChargeAttemptedRef.current)) {
          if (key.includes(prefix)) {
            autoChargeAttemptedRef.current.delete(key);
          }
        }
      }

      if (isAutostartSandbox) {
        if (existing) {
          setSubscriptions((prev) =>
            prev.map((s) =>
              s.id === existing.id ? { ...s, ...data, currency: resolvedCur } : s
            )
          );
          pushToast('success', isIncome ? t.toasts.incomeUpdated : t.toasts.subUpdated, data.name);
        } else {
          setSubscriptions((prev) => [
            ...prev,
            { id: generateSafeId('sub'), uid: 'sandbox_user', ...data, currency: resolvedCur },
          ]);
          pushToast('success', isIncome ? t.toasts.incomeSaved : t.toasts.subSaved, data.name);
        }
        return;
      }
      if (!user) return;
      try {
        await saveSubscription(user.uid, { ...data, currency: resolvedCur }, existing);
        pushToast(
          'success',
          existing
            ? isIncome
              ? t.toasts.incomeUpdated
              : t.toasts.subUpdated
            : isIncome
              ? t.toasts.incomeSaved
              : t.toasts.subSaved,
          data.name
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleToggleSubscriptionActive = useCallback(
    async (sub: Subscription) => {
      const t = getTranslations(activeLanguage);
      const isIncome = sub.kind === 'income' || sub.group === 'income';
      const nextActive = !sub.active;
      if (nextActive) {
        const prefix = `:${sub.id}:`;
        for (const key of Array.from(autoChargeAttemptedRef.current)) {
          if (key.includes(prefix)) {
            autoChargeAttemptedRef.current.delete(key);
          }
        }
      }
      if (isAutostartSandbox) {
        setSubscriptions((prev) =>
          prev.map((s) => (s.id === sub.id ? { ...s, active: nextActive } : s))
        );
        pushToast(
          'success',
          nextActive
            ? isIncome
              ? t.toasts.incomeResumed
              : t.toasts.subResumed
            : isIncome
              ? t.toasts.incomePaused
              : t.toasts.subPaused,
          sub.name
        );
        return;
      }
      if (!user) return;
      try {
        await toggleSubscriptionActive(user.uid, sub.id, nextActive);
        pushToast(
          'success',
          nextActive
            ? isIncome
              ? t.toasts.incomeResumed
              : t.toasts.subResumed
            : isIncome
              ? t.toasts.incomePaused
              : t.toasts.subPaused,
          sub.name
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleDeleteSubscription = useCallback(
    async (subId: string) => {
      const t = getTranslations(activeLanguage);
      const target = subscriptions.find((s) => s.id === subId);
      const isIncome = target ? target.kind === 'income' || target.group === 'income' : false;
      if (isAutostartSandbox) {
        setSubscriptions((prev) => prev.filter((s) => s.id !== subId));
        pushToast('success', isIncome ? t.toasts.incomeRemoved : t.toasts.subRemoved);
        return;
      }
      if (!user) return;
      try {
        await deleteSubscription(user.uid, subId);
        pushToast('success', isIncome ? t.toasts.incomeRemoved : t.toasts.subRemoved);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, subscriptions, user, pushToast]
  );

  const handleSaveGoal = useCallback(
    async (data: GoalInput, existing?: Goal | null) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        const syncedAmount =
          data.syncWithAccount && data.linkedAccountId
            ? getEffectiveGoalCurrentAmount(
                { ...data, syncWithAccount: true },
                accounts,
                activeExchangeRates,
                activeCurrency
              )
            : data.currentAmount;
        const normalizedGoalData: GoalInput = {
          ...data,
          syncWithAccount: Boolean(data.syncWithAccount && data.linkedAccountId),
          currentAmount: syncedAmount,
        };
        if (existing) {
          setGoals((prev) =>
            prev.map((g) => (g.id === existing.id ? { ...g, ...normalizedGoalData } : g))
          );
          pushToast('success', t.toasts.goalUpdated, data.name);
        } else {
          setGoals((prev) => [
            ...prev,
            { id: generateSafeId('goal'), uid: 'sandbox_user', ...normalizedGoalData },
          ]);
          pushToast('success', t.toasts.goalSaved, data.name);
        }
        return;
      }
      if (!user) return;
      try {
        await saveGoal(user.uid, data, existing);
        pushToast('success', existing ? t.toasts.goalUpdated : t.toasts.goalSaved, data.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleContributeToGoal = useCallback(
    async (
      goal: Goal,
      addAmount: number,
      deductAccountId?: string,
      options?: GoalContributionOptions
    ) => {
      const t = getTranslations(activeLanguage);
      const mode = options?.mode ?? (deductAccountId ? 'expense' : 'adjust');
      if (isAutostartSandbox) {
        const sourceId =
          mode === 'transfer'
            ? (options?.sourceAccountId || deductAccountId || '').trim()
            : mode === 'expense'
              ? (deductAccountId || '').trim()
              : '';
        const destId = mode === 'transfer' ? (goal.linkedAccountId || '').trim() : '';

        let nextAccountsList = accounts;
        if (mode === 'transfer' && sourceId && destId && sourceId !== destId) {
          const srcAcc = accounts.find((a) => a.id === sourceId);
          const dstAcc = accounts.find((a) => a.id === destId);
          const srcCur = srcAcc?.currency ?? activeCurrency;
          const dstCur = dstAcc?.currency ?? activeCurrency;
          const debitSrc =
            Math.round(convertCurrency(addAmount, goal.currency, srcCur, activeExchangeRates) * 10000) /
            10000;
          const creditDst =
            Math.round(convertCurrency(addAmount, goal.currency, dstCur, activeExchangeRates) * 10000) /
            10000;
          nextAccountsList = accounts.map((acc) => {
            if (acc.id === sourceId) {
              return { ...acc, balance: Math.round((acc.balance - debitSrc) * 10000) / 10000 };
            }
            if (acc.id === destId) {
              return { ...acc, balance: Math.round((acc.balance + creditDst) * 10000) / 10000 };
            }
            return acc;
          });
          setAccounts(nextAccountsList);
          const newTx: Transaction = {
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: 'transfer',
            amount: debitSrc,
            currency: srcCur,
            categoryId: 'transfer',
            accountId: sourceId,
            toAccountId: destId,
            goalId: goal.id,
            date: options?.dateISO || getTodayISO(),
            merchant: goal.name,
            notes: options?.notes || 'Goal contribution',
            createdAtMs: Date.now(),
          };
          setTransactions((prev) => [newTx, ...prev]);
        } else if (mode === 'expense' && sourceId) {
          const fundingAcc = accounts.find((a) => a.id === sourceId);
          const accCur = fundingAcc?.currency ?? activeCurrency;
          const debitAmt =
            Math.round(
              convertCurrency(addAmount, goal.currency, accCur, activeExchangeRates) * 10000
            ) / 10000;
          nextAccountsList = accounts.map((acc) =>
            acc.id === sourceId
              ? { ...acc, balance: Math.round((acc.balance - debitAmt) * 10000) / 10000 }
              : acc
          );
          setAccounts(nextAccountsList);
          const newTx: Transaction = {
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: 'expense',
            amount: debitAmt,
            currency: accCur,
            categoryId: options?.categoryId || 'cat_housing',
            accountId: sourceId,
            toAccountId: '',
            goalId: goal.id,
            date: options?.dateISO || getTodayISO(),
            merchant: goal.name,
            notes: options?.notes || 'Goal contribution',
            createdAtMs: Date.now(),
          };
          setTransactions((prev) => [newTx, ...prev]);
        }

        setGoals((prev) => {
          const updatedPrimary = prev.map((g) =>
            g.id === goal.id
              ? { ...g, currentAmount: Math.round((g.currentAmount + addAmount) * 10000) / 10000 }
              : g
          );
          return syncLinkedGoalsList(updatedPrimary, nextAccountsList, activeExchangeRates, activeCurrency);
        });
        pushToast('success', t.toasts.goalContributed, goal.name);
        return;
      }
      if (!user) return;
      try {
        await contributeToGoalAtomic(
          user.uid,
          goal.id,
          addAmount,
          deductAccountId,
          options,
          syncedGoalIds
        );
        pushToast('success', t.toasts.goalContributed, goal.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const handleDeleteGoal = useCallback(
    async (goalId: string) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setGoals((prev) => prev.filter((g) => g.id !== goalId));
        pushToast('success', t.toasts.goalRemoved);
        return;
      }
      if (!user) return;
      try {
        await deleteGoal(user.uid, goalId);
        pushToast('success', t.toasts.goalRemoved);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveLoan = useCallback(
    async (data: LoanInput, existing?: Loan | null) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        const normalized: LoanInput = { ...data, autoPay: data.autoPay === true };
        if (existing) {
          setLoans((prev) => prev.map((l) => (l.id === existing.id ? { ...l, ...normalized } : l)));
          pushToast('success', t.toasts.loanUpdated, data.name);
        } else {
          setLoans((prev) => [
            ...prev,
            { id: generateSafeId('loan'), uid: 'sandbox_user', ...normalized },
          ]);
          pushToast('success', t.toasts.loanSaved, data.name);
        }
        return;
      }
      if (!user) return;
      try {
        await saveLoan(user.uid, data, existing);
        pushToast('success', existing ? t.toasts.loanUpdated : t.toasts.loanSaved, data.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleRecordLoanPayment = useCallback(
    async (
      loan: Loan,
      paymentAmount: number,
      dateISO: string,
      payFromAccountId?: string,
      categoryId = 'cat_housing'
    ) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setLoans((prev) =>
          prev.map((l) =>
            l.id === loan.id
              ? {
                  ...l,
                  remainingBalance: Math.max(
                    0,
                    Math.round((l.remainingBalance - paymentAmount) * 10000) / 10000
                  ),
                }
              : l
          )
        );
        if (payFromAccountId) {
          const targetAcc = accounts.find((a) => a.id === payFromAccountId);
          const accCur = targetAcc?.currency ?? activeCurrency;
          const debitAmt =
            Math.round(convertCurrency(paymentAmount, loan.currency, accCur, activeExchangeRates) * 10000) /
            10000;
          const nextAccountsList = accounts.map((acc) =>
            acc.id === payFromAccountId
              ? { ...acc, balance: Math.round((acc.balance - debitAmt) * 10000) / 10000 }
              : acc
          );
          setAccounts(nextAccountsList);
          setGoals((prevGoals) =>
            syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
          );
          const newTx: Transaction = {
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: 'expense',
            amount: debitAmt,
            currency: accCur,
            categoryId: categoryId || 'cat_housing',
            accountId: payFromAccountId,
            toAccountId: '',
            loanId: loan.id,
            date: dateISO,
            merchant: loan.name,
            notes: 'Loan payment',
            createdAtMs: Date.now(),
          };
          setTransactions((prev) => [newTx, ...prev]);
        }
        pushToast('success', t.toasts.loanPaymentRecorded, loan.name);
        return;
      }
      if (!user) return;
      try {
        await recordLoanPaymentAtomic(
          user.uid,
          loan.id,
          paymentAmount,
          dateISO,
          payFromAccountId,
          categoryId,
          syncedGoalIds
        );
        pushToast('success', t.toasts.loanPaymentRecorded, loan.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const handleDeleteLoan = useCallback(
    async (loanId: string) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setLoans((prev) => prev.filter((l) => l.id !== loanId));
        pushToast('success', t.toasts.loanRemoved);
        return;
      }
      if (!user) return;
      try {
        await deleteLoan(user.uid, loanId);
        pushToast('success', t.toasts.loanRemoved);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleImportBackup = useCallback(
    async (payload: BackupPayload) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setProfile({
          uid: 'sandbox_user',
          currency: payload.currency,
          language: payload.language ?? 'en',
          theme: payload.theme ?? 'dark',
          paydayDay: clampPaydayDay(payload.paydayDay),
          exchangeRates: resolveExchangeRates(payload.exchangeRates),
          initialized: true,
        });
        setAccounts(payload.accounts.map((a) => ({ ...a, uid: 'sandbox_user' })));
        setCategories(payload.categories.map((c) => ({ ...c, uid: 'sandbox_user' })));
        setTransactions(payload.transactions.map((tx) => ({ ...tx, uid: 'sandbox_user' })));
        setBudgets(payload.budgets.map((b) => ({ ...b, uid: 'sandbox_user' })));
        setSubscriptions(
          (payload.subscriptions ?? []).map((s) => ({ ...s, uid: 'sandbox_user' }))
        );
        setGoals((payload.goals ?? []).map((g) => ({ ...g, uid: 'sandbox_user' })));
        setLoans((payload.loans ?? []).map((l) => ({ ...l, uid: 'sandbox_user' })));
        if (payload.ventures) {
          setVentures(payload.ventures.map((v) => ({ ...v, uid: 'sandbox_user' })));
        }
        if (payload.invoices) {
          setInvoices(payload.invoices.map((inv) => ({ ...inv, uid: 'sandbox_user' })));
        }
        if (payload.businessExpenses) {
          setBusinessExpenses(payload.businessExpenses.map((be) => ({ ...be, uid: 'sandbox_user' })));
        }
        pushToast(
          'success',
          t.toasts.backupRestored,
          t.toasts.backupRestoredDesc(payload.transactions.length)
        );
        return;
      }
      if (!user) return;
      try {
        await importBackupAtomic(user.uid, payload);
        pushToast(
          'success',
          t.toasts.backupRestored,
          t.toasts.backupRestoredDesc(payload.transactions.length)
        );
      } catch {
        pushToast('error', t.toasts.importFailed);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveBusinessEntry = useCallback(
    async (
      data: {
        ventureId: string;
        type?: BusinessEntryType;
        accountId?: string;
        name: string;
        amount: number;
        currency: CurrencyCode;
        category: BusinessCategory;
        date: string;
        taxDeductible: boolean;
        mirrorToLedger?: boolean;
        notes: string;
      },
      existing?: BusinessExpense | null
    ) => {
      if (isAutostartSandbox) {
        const id = existing ? existing.id : generateSafeId(data.type === 'income' ? 'binc' : 'bexp');
        const entryType: BusinessEntryType = data.type === 'income' ? 'income' : 'expense';
        const cleanAccId = (data.accountId ?? '').trim();
        const oldAccId = (existing?.accountId ?? '').trim();
        const shouldMirror = Boolean(data.mirrorToLedger && cleanAccId);
        const mirrorTxId = `btx_${id}`.slice(0, 128);
        const mirrorCatId = entryType === 'income' ? 'cat_salary' : 'cat_food';

        const deltas: Record<string, number> = {};
        if (existing && oldAccId) {
          const oldAcc = accounts.find((a) => a.id === oldAccId);
          const oldAccCur = oldAcc?.currency ?? activeCurrency;
          const oldConverted = convertCurrency(existing.amount, existing.currency, oldAccCur, activeExchangeRates);
          deltas[oldAccId] = (deltas[oldAccId] ?? 0) + (existing.type === 'income' ? -oldConverted : oldConverted);
        }
        if (cleanAccId) {
          const newAcc = accounts.find((a) => a.id === cleanAccId);
          const newAccCur = newAcc?.currency ?? activeCurrency;
          const newConverted = convertCurrency(data.amount, data.currency, newAccCur, activeExchangeRates);
          deltas[cleanAccId] = (deltas[cleanAccId] ?? 0) + (entryType === 'income' ? newConverted : -newConverted);
        }

        const nextAccountsList = accounts.map((acc) => {
          const delta = deltas[acc.id] ?? 0;
          return delta === 0
            ? acc
            : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
        });
        setAccounts(nextAccountsList);
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );

        const nextEntry: BusinessExpense = {
          id,
          uid: 'sandbox_user',
          ventureId: data.ventureId || '',
          type: entryType,
          accountId: cleanAccId,
          name: data.name.trim().slice(0, 80),
          amount: Math.round(data.amount * 10000) / 10000,
          currency: data.currency,
          category: data.category,
          date: data.date,
          taxDeductible: Boolean(data.taxDeductible),
          mirrorToLedger: shouldMirror,
          notes: data.notes.trim().slice(0, 300),
          createdAtMs: existing?.createdAtMs ?? Date.now(),
        };
        setBusinessExpenses((prev) =>
          existing ? prev.map((b) => (b.id === existing.id ? nextEntry : b)) : [nextEntry, ...prev]
        );

        setTransactions((prev) => {
          const filtered = prev.filter((tx) => tx.id !== mirrorTxId);
          if (!shouldMirror) return filtered;
          const mirrorTx: Transaction = {
            id: mirrorTxId,
            uid: 'sandbox_user',
            type: entryType,
            amount: nextEntry.amount,
            currency: nextEntry.currency,
            categoryId: mirrorCatId,
            accountId: cleanAccId,
            toAccountId: '',
            businessEntryId: id,
            date: nextEntry.date,
            merchant: nextEntry.name,
            notes: nextEntry.notes,
            createdAtMs: Date.now(),
          };
          return [mirrorTx, ...filtered];
        });
        return;
      }

      if (!user) return;
      await saveBusinessExpense(user.uid, data, existing, syncedGoalIds);
    },
    [accounts, activeCurrency, activeExchangeRates, isAutostartSandbox, syncedGoalIds, user]
  );

  const handleDeleteBusinessEntry = useCallback(
    async (entryId: string) => {
      if (isAutostartSandbox) {
        const entry = businessExpenses.find((b) => b.id === entryId);
        const linkedAccId = (entry?.accountId ?? '').trim();
        let nextAccountsList = accounts;
        if (entry && linkedAccId) {
          const targetAcc = accounts.find((a) => a.id === linkedAccId);
          const accCur = targetAcc?.currency ?? activeCurrency;
          const conv = convertCurrency(entry.amount, entry.currency, accCur, activeExchangeRates);
          const rev = entry.type === 'income' ? -conv : conv;
          nextAccountsList = accounts.map((acc) =>
            acc.id === linkedAccId
              ? { ...acc, balance: Math.round((acc.balance + rev) * 10000) / 10000 }
              : acc
          );
          setAccounts(nextAccountsList);
        }
        setGoals((prevGoals) =>
          syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
        );
        const mirrorTxId = `btx_${entryId}`.slice(0, 128);
        setTransactions((prev) => prev.filter((tx) => tx.id !== mirrorTxId && tx.businessEntryId !== entryId));
        setBusinessExpenses((prev) => prev.filter((b) => b.id !== entryId));
        return;
      }
      if (!user) return;
      await deleteBusinessExpense(user.uid, entryId, syncedGoalIds);
    },
    [accounts, activeCurrency, activeExchangeRates, businessExpenses, isAutostartSandbox, syncedGoalIds, user]
  );

  const handleDeleteVentureWithCleanup = useCallback(
    async (ventureId: string, mode: VentureDeleteMode) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        if (mode === 'reassign') {
          setBusinessExpenses((prev) =>
            prev.map((item) => (item.ventureId === ventureId ? { ...item, ventureId: '' } : item))
          );
        } else {
          const linked = businessExpenses.filter((b) => b.ventureId === ventureId);
          const linkedEntryIds = new Set(linked.map((b) => b.id));
          const deltas: Record<string, number> = {};
          for (const item of linked) {
            if (!item.accountId) continue;
            const targetAcc = accounts.find((a) => a.id === item.accountId);
            const accCur = targetAcc?.currency ?? activeCurrency;
            const conv = convertCurrency(item.amount, item.currency, accCur, activeExchangeRates);
            const rev = item.type === 'income' ? -conv : conv;
            deltas[item.accountId] = Math.round(((deltas[item.accountId] ?? 0) + rev) * 10000) / 10000;
          }
          const nextAccountsList = accounts.map((acc) => {
            const delta = deltas[acc.id] ?? 0;
            return delta === 0
              ? acc
              : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
          });
          setAccounts(nextAccountsList);
          setGoals((prevGoals) =>
            syncLinkedGoalsList(prevGoals, nextAccountsList, activeExchangeRates, activeCurrency)
          );
          setTransactions((prev) =>
            prev.filter((tx) => !tx.businessEntryId || !linkedEntryIds.has(tx.businessEntryId))
          );
          setBusinessExpenses((prev) => prev.filter((item) => item.ventureId !== ventureId));
        }
        setInvoices((prev) => prev.filter((inv) => inv.ventureId !== ventureId));
        setVentures((prev) => prev.filter((v) => v.id !== ventureId));
        pushToast(
          'success',
          mode === 'reassign' ? t.toasts.ventureReassigned : t.toasts.ventureEntriesDeleted
        );
        return;
      }

      if (!user) return;
      try {
        await deleteVentureWithCleanup(user.uid, ventureId, mode, syncedGoalIds);
        pushToast(
          'success',
          mode === 'reassign' ? t.toasts.ventureReassigned : t.toasts.ventureEntriesDeleted
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [
      accounts,
      activeCurrency,
      activeExchangeRates,
      activeLanguage,
      businessExpenses,
      syncedGoalIds,
      isAutostartSandbox,
      user,
      pushToast,
    ]
  );

  const effectiveUser = isAutostartSandbox
    ? {
        uid: 'sandbox_user',
        displayName: 'Alex Morgan',
        email: 'alex.morgan@example.com',
        photoURL: null,
      }
    : user
      ? {
          uid: user.uid,
          displayName: user.displayName || 'Workspace User',
          email: user.email || '',
          photoURL: user.photoURL,
        }
      : null;

  return {
    authReady,
    user: effectiveUser,
    signingIn,
    authError,
    loadingData,
    currency: activeCurrency,
    language: activeLanguage,
    theme: activeTheme,
    paydayDay: activePaydayDay,
    exchangeRates: activeExchangeRates,
    fxAutoSync,
    fxSyncing,
    fxSyncMeta,
    accounts,
    categories,
    transactions,
    budgets,
    subscriptions,
    goals,
    loans,
    ventures,
    invoices,
    businessExpenses,
    toasts,
    pushToast,
    dismissToast,
    handleSignIn,
    handleSignOut,
    handleChangeCurrency,
    handleChangeLanguage,
    handleChangeTheme,
    handleChangePaydayDay,
    handleSaveExchangeRates,
    handleSyncLiveExchangeRates,
    handleToggleFxAutoSync,
    handleSaveTransaction,
    handleDeleteTransaction,
    handleImportTransactionsBatch,
    handleSaveAccount,
    handleToggleArchiveAccount,
    handleCreateCategory,
    handleUpdateCategory,
    handleDeleteCategory,
    handleSaveBudget,
    handleDeleteBudget,
    handleSaveSubscription,
    handleToggleSubscriptionActive,
    handleDeleteSubscription,
    handleSaveGoal,
    handleContributeToGoal,
    handleDeleteGoal,
    handleSaveLoan,
    handleRecordLoanPayment,
    handleDeleteLoan,
    handleSaveBusinessEntry,
    handleDeleteBusinessEntry,
    handleDeleteVentureWithCleanup,
    handleImportBackup,
  };
}
