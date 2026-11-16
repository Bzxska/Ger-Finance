import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider, testFirestoreConnection } from '../lib/firebase';
import {
  contributeToGoalAtomic,
  createCustomCategory,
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
  saveGoal,
  saveLoan,
  saveSubscription,
  saveTransactionAtomic,
  setAccountArchived,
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
  BusinessVenture,
  BusinessInvoice,
  BusinessExpense,
  VentureDeleteMode,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  clampPaydayDay,
  computeDeleteBalanceDeltas,
  computeTransactionBalanceDeltas,
  convertCurrency,
  getMonthKey,
  getTodayISO,
  getUpcomingRenewalAlerts,
  resolveExchangeRates,
  shiftMonthKey,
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
}) {
  const onNavigateToSubscriptionsRef = useRef(options?.onNavigateToSubscriptions);
  onNavigateToSubscriptionsRef.current = options?.onNavigateToSubscriptions;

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
      return saved === 'light' ? 'light' : saved === 'glass' ? 'glass' : 'dark';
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

  // Synchronize HTML root light/dark/glass class and color-scheme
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
    const due = getUpcomingRenewalAlerts(subscriptions);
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
  }, [loadingData, subscriptions, activeLanguage, pushToast]);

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
        let gotVentures = false;
        let gotInvoices = false;
        let gotBusinessExpenses = false;

        const maybeFinishLoading = () => {
          if (
            gotAccounts &&
            gotCategories &&
            gotTransactions &&
            gotBudgets &&
            gotSubscriptions &&
            gotGoals &&
            gotLoans &&
            gotVentures &&
            gotInvoices &&
            gotBusinessExpenses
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
          onVentures: (list) => {
            setVentures(list);
            gotVentures = true;
            maybeFinishLoading();
          },
          onInvoices: (list) => {
            setInvoices(list);
            gotInvoices = true;
            maybeFinishLoading();
          },
          onBusinessExpenses: (list) => {
            setBusinessExpenses(list);
            gotBusinessExpenses = true;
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
        setAccounts((prev) =>
          prev.map((acc) => {
            const delta = deltas[acc.id] ?? 0;
            return delta === 0
              ? acc
              : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
          })
        );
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
                    loanId: input.loanId ?? item.loanId ?? '',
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
            loanId: input.loanId ?? '',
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
        await saveTransactionAtomic(user.uid, input, existingTx, categories);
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
        setAccounts((prev) =>
          prev.map((acc) => {
            const delta = deltas[acc.id] ?? 0;
            return delta === 0
              ? acc
              : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
          })
        );
        setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
        pushToast('success', t.toasts.txDeleted, t.toasts.txBalanceRestored);
        return;
      }

      if (!user) return;
      try {
        await deleteTransactionAtomic(user.uid, tx);
        pushToast('success', t.toasts.txDeleted, t.toasts.txBalanceRestored);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, isAutostartSandbox, user, pushToast]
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
        if (existingAccount) {
          setAccounts((prev) =>
            prev.map((a) => (a.id === existingAccount.id ? { ...a, ...data, currency: nextCur } : a))
          );
          pushToast('success', t.toasts.accUpdated, data.name);
        } else {
          setAccounts((prev) => [
            ...prev,
            {
              id: generateSafeId('acc'),
              uid: 'sandbox_user',
              bankName: data.bankName ?? 'none',
              customBankName: data.bankName === 'other' ? data.customBankName ?? '' : '',
              accountNumber: data.accountNumber ?? '',
              ...data,
              currency: nextCur,
              archived: false,
            },
          ]);
          pushToast('success', t.toasts.accCreated, data.name);
        }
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
    [activeCurrency, activeLanguage, isAutostartSandbox, user, pushToast]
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
          newTxs.push({
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: inp.type,
            amount: inp.amount,
            currency: resolvedCur,
            categoryId: inp.categoryId,
            accountId: inp.accountId,
            toAccountId: inp.toAccountId || '',
            recurringId: '',
            loanId: '',
            date: inp.date,
            merchant: inp.merchant,
            notes: inp.notes,
            createdAtMs: Date.now(),
          });
        }
        setAccounts((prev) =>
          prev.map((acc) => {
            const delta = netDeltas[acc.id] ?? 0;
            return delta === 0
              ? acc
              : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
          })
        );
        setTransactions((prev) => [...newTxs, ...prev]);
        pushToast('success', t.toasts.csvImported, t.toasts.csvImportedDesc(newTxs.length));
        return newTxs.length;
      }

      if (!user) return 0;
      try {
        const count = await importTransactionsBatchAtomic(user.uid, inputs);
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
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, isAutostartSandbox, user, pushToast]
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
      const resolvedCur =
        data.currency ??
        accounts.find((a) => a.id === data.accountId)?.currency ??
        existing?.currency ??
        activeCurrency;
      if (isAutostartSandbox) {
        if (existing) {
          setSubscriptions((prev) =>
            prev.map((s) =>
              s.id === existing.id ? { ...s, ...data, currency: resolvedCur } : s
            )
          );
          pushToast('success', t.toasts.subUpdated, data.name);
        } else {
          setSubscriptions((prev) => [
            ...prev,
            { id: generateSafeId('sub'), uid: 'sandbox_user', ...data, currency: resolvedCur },
          ]);
          pushToast('success', t.toasts.subSaved, data.name);
        }
        return;
      }
      if (!user) return;
      try {
        await saveSubscription(user.uid, { ...data, currency: resolvedCur }, existing);
        pushToast('success', existing ? t.toasts.subUpdated : t.toasts.subSaved, data.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleToggleSubscriptionActive = useCallback(
    async (sub: Subscription) => {
      const t = getTranslations(activeLanguage);
      const nextActive = !sub.active;
      if (isAutostartSandbox) {
        setSubscriptions((prev) =>
          prev.map((s) => (s.id === sub.id ? { ...s, active: nextActive } : s))
        );
        pushToast('success', nextActive ? t.toasts.subResumed : t.toasts.subPaused, sub.name);
        return;
      }
      if (!user) return;
      try {
        await toggleSubscriptionActive(user.uid, sub.id, nextActive);
        pushToast('success', nextActive ? t.toasts.subResumed : t.toasts.subPaused, sub.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleDeleteSubscription = useCallback(
    async (subId: string) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setSubscriptions((prev) => prev.filter((s) => s.id !== subId));
        pushToast('success', t.toasts.subRemoved);
        return;
      }
      if (!user) return;
      try {
        await deleteSubscription(user.uid, subId);
        pushToast('success', t.toasts.subRemoved);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleSaveGoal = useCallback(
    async (data: GoalInput, existing?: Goal | null) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        if (existing) {
          setGoals((prev) => prev.map((g) => (g.id === existing.id ? { ...g, ...data } : g)));
          pushToast('success', t.toasts.goalUpdated, data.name);
        } else {
          setGoals((prev) => [...prev, { id: generateSafeId('goal'), uid: 'sandbox_user', ...data }]);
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
    [activeLanguage, isAutostartSandbox, user, pushToast]
  );

  const handleContributeToGoal = useCallback(
    async (
      goal: Goal,
      addAmount: number,
      deductAccountId?: string,
      options?: GoalContributionOptions
    ) => {
      const t = getTranslations(activeLanguage);
      if (isAutostartSandbox) {
        setGoals((prev) =>
          prev.map((g) =>
            g.id === goal.id
              ? { ...g, currentAmount: Math.round((g.currentAmount + addAmount) * 10000) / 10000 }
              : g
          )
        );
        if (deductAccountId) {
          const fundingAcc = accounts.find((a) => a.id === deductAccountId);
          const accCur = fundingAcc?.currency ?? activeCurrency;
          const debitAmt =
            Math.round(
              convertCurrency(addAmount, goal.currency, accCur, activeExchangeRates) * 10000
            ) / 10000;
          setAccounts((prev) =>
            prev.map((acc) =>
              acc.id === deductAccountId
                ? { ...acc, balance: Math.round((acc.balance - debitAmt) * 10000) / 10000 }
                : acc
            )
          );
          const newTx: Transaction = {
            id: generateSafeId('tx'),
            uid: 'sandbox_user',
            type: 'expense',
            amount: debitAmt,
            currency: accCur,
            categoryId: options?.categoryId || 'cat_housing',
            accountId: deductAccountId,
            toAccountId: '',
            date: options?.dateISO || getTodayISO(),
            merchant: goal.name,
            notes: options?.notes || 'Goal contribution',
            createdAtMs: Date.now(),
          };
          setTransactions((prev) => [newTx, ...prev]);
        }
        pushToast('success', t.toasts.goalContributed, goal.name);
        return;
      }
      if (!user) return;
      try {
        await contributeToGoalAtomic(user.uid, goal.id, addAmount, deductAccountId, options);
        pushToast('success', t.toasts.goalContributed, goal.name);
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, isAutostartSandbox, user, pushToast]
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
        if (existing) {
          setLoans((prev) => prev.map((l) => (l.id === existing.id ? { ...l, ...data } : l)));
          pushToast('success', t.toasts.loanUpdated, data.name);
        } else {
          setLoans((prev) => [...prev, { id: generateSafeId('loan'), uid: 'sandbox_user', ...data }]);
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
          setAccounts((prev) =>
            prev.map((acc) =>
              acc.id === payFromAccountId
                ? { ...acc, balance: Math.round((acc.balance - debitAmt) * 10000) / 10000 }
                : acc
            )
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
          categoryId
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
          const deltas: Record<string, number> = {};
          for (const item of linked) {
            if (!item.accountId) continue;
            const targetAcc = accounts.find((a) => a.id === item.accountId);
            const accCur = targetAcc?.currency ?? activeCurrency;
            const conv = convertCurrency(item.amount, item.currency, accCur, activeExchangeRates);
            const rev = item.type === 'income' ? -conv : conv;
            deltas[item.accountId] = Math.round(((deltas[item.accountId] ?? 0) + rev) * 10000) / 10000;
          }
          setAccounts((prev) =>
            prev.map((acc) => {
              const delta = deltas[acc.id] ?? 0;
              return delta === 0
                ? acc
                : { ...acc, balance: Math.round((acc.balance + delta) * 10000) / 10000 };
            })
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
        await deleteVentureWithCleanup(user.uid, ventureId, mode);
        pushToast(
          'success',
          mode === 'reassign' ? t.toasts.ventureReassigned : t.toasts.ventureEntriesDeleted
        );
      } catch {
        pushToast('error', t.toasts.genericError);
      }
    },
    [accounts, activeCurrency, activeExchangeRates, activeLanguage, businessExpenses, isAutostartSandbox, user, pushToast]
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
    handleDeleteVentureWithCleanup,
    handleImportBackup,
  };
}
