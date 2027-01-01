import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import {
  Account,
  AccountType,
  BackupPayload,
  BANK_OPTIONS,
  BankCode,
  Budget,
  Category,
  CategoryType,
  CURRENCIES,
  CurrencyCode,
  DEFAULT_CATEGORIES,
  DEFAULT_USD_EXCHANGE_RATES,
  ExchangeRatesMap,
  Goal,
  GoalCategory,
  GoalInput,
  LanguageCode,
  Loan,
  LoanInput,
  LoanType,
  RecurringFrequency,
  RecurringGroup,
  RecurringKind,
  RecurringSubtype,
  Subscription,
  SubscriptionInput,
  ThemeMode,
  Transaction,
  TransactionInput,
  UserProfile,
  BusinessVenture,
  BusinessInvoice,
  BusinessExpense,
  BusinessCategory,
  BusinessEntryType,
  GoalContributionOptions,
  VentureDeleteMode,
} from '../types/finance';
import {
  clampPaydayDay,
  computeDeleteBalanceDeltas,
  computeLoanDueStatus,
  computeSubscriptionStatus,
  computeTransactionBalanceDeltas,
  convertCurrency,
  getEffectiveGoalCurrentAmount,
  getTodayISO,
  isLoanAutoPayEnabled,
  parseISODateLocal,
  resolveExchangeRates,
} from '../utils/finance';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

function toMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  return undefined;
}

const VALID_CURRENCY_SET = new Set<CurrencyCode>(CURRENCIES.map((c) => c.code));
const VALID_BANK_SET = new Set<BankCode>([
  'khan',
  'tdb',
  'golomt',
  'xac',
  'other',
  'none',
  'mbank',
  ...BANK_OPTIONS.map((b) => b.code),
]);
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

export async function ensureUserInitialized(uid: string): Promise<void> {
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists() && snap.data()?.initialized === true) {
      return;
    }

    let initialCurrency: CurrencyCode = 'USD';
    let initialTheme: ThemeMode = 'dark';
    let initialLanguage: LanguageCode = 'en';
    try {
      const storedCur = window.localStorage.getItem('ger_finance_currency');
      if (storedCur === 'USD' || storedCur === 'MNT' || storedCur === 'EUR' || storedCur === 'CNY') {
        initialCurrency = storedCur;
      }
      const storedTheme = window.localStorage.getItem('ger_finance_theme');
      if (storedTheme === 'glass' || storedTheme === 'dark') {
        initialTheme = storedTheme;
      }
      const storedLang = window.localStorage.getItem('ger_finance_lang');
      if (storedLang === 'mn' || storedLang === 'en') {
        initialLanguage = storedLang;
      }
    } catch {
      // ignore storage errors
    }

    const batch = writeBatch(db);
    if (!snap.exists()) {
      batch.set(userRef, {
        uid,
        currency: initialCurrency,
        language: initialLanguage,
        theme: initialTheme,
        paydayDay: 1,
        exchangeRates: { ...DEFAULT_USD_EXCHANGE_RATES },
        initialized: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(userRef, {
        initialized: true,
        updatedAt: serverTimestamp(),
      });
    }

    const mainCheckingRef = doc(db, 'users', uid, 'accounts', 'acc_main_checking');
    const existingChecking = await getDoc(mainCheckingRef);
    if (!existingChecking.exists()) {
      batch.set(mainCheckingRef, {
        uid,
        name: 'Main Checking',
        type: 'checking',
        currency: initialCurrency,
        bankName: 'none',
        customBankName: '',
        accountNumber: '',
        balance: 0,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const cat of DEFAULT_CATEGORIES) {
      const catRef = doc(db, 'users', uid, 'categories', cat.id);
      batch.set(catRef, {
        uid,
        name: cat.name,
        type: cat.type,
        color: cat.color,
        isDefault: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserWorkspace(
  uid: string,
  callbacks: {
    onProfile: (profile: UserProfile | null) => void;
    onAccounts: (accounts: Account[]) => void;
    onCategories: (categories: Category[]) => void;
    onTransactions: (transactions: Transaction[]) => void;
    onBudgets: (budgets: Budget[]) => void;
    onSubscriptions: (subscriptions: Subscription[]) => void;
    onGoals: (goals: Goal[]) => void;
    onLoans: (loans: Loan[]) => void;
    onVentures?: (ventures: BusinessVenture[]) => void;
    onInvoices?: (invoices: BusinessInvoice[]) => void;
    onBusinessExpenses?: (expenses: BusinessExpense[]) => void;
    onError: (error: Error) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const profilePath = `users/${uid}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onProfile(null);
          return;
        }
        const d = snap.data();
        const rawCur = d.currency as CurrencyCode;
        const currency: CurrencyCode = VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD';
        const language: LanguageCode = d.language === 'mn' ? 'mn' : 'en';
        const theme: ThemeMode =
          d.theme === 'glass' ? 'glass' : d.theme === 'light' ? 'light' : 'dark';
        const paydayDay = clampPaydayDay(d.paydayDay);
        const exchangeRates = resolveExchangeRates(d.exchangeRates as Partial<ExchangeRatesMap>);

        callbacks.onProfile({
          uid: d.uid,
          currency,
          language,
          theme,
          paydayDay,
          exchangeRates,
          initialized: Boolean(d.initialized),
          createdAtMs: toMillis(d.createdAt),
          updatedAtMs: toMillis(d.updatedAt),
        });
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, profilePath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const accountsPath = `users/${uid}/accounts`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'accounts'), where('uid', '==', uid), limit(60)),
      (snap) => {
        const items: Account[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawBank = d.bankName as BankCode;
          const bankName: BankCode = VALID_BANK_SET.has(rawBank) ? rawBank : 'none';
          const rawCur = d.currency as CurrencyCode;
          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            type: d.type as AccountType,
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : undefined,
            bankName,
            customBankName: typeof d.customBankName === 'string' ? d.customBankName : '',
            accountNumber: typeof d.accountNumber === 'string' ? d.accountNumber : '',
            balance: Number(d.balance ?? 0),
            archived: Boolean(d.archived),
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onAccounts(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, accountsPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const categoriesPath = `users/${uid}/categories`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'categories'), where('uid', '==', uid), limit(120)),
      (snap) => {
        const items: Category[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            type: d.type as CategoryType,
            color: d.color,
            isDefault: Boolean(d.isDefault),
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onCategories(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, categoriesPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const txPath = `users/${uid}/transactions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), where('uid', '==', uid), limit(1000)),
      (snap) => {
        const items: Transaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          return {
            id: docSnap.id,
            uid: d.uid,
            type: d.type,
            amount: Number(d.amount ?? 0),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : undefined,
            categoryId: d.categoryId,
            accountId: d.accountId,
            toAccountId: d.toAccountId ?? '',
            recurringId: typeof d.recurringId === 'string' ? d.recurringId : '',
            loanId: typeof d.loanId === 'string' ? d.loanId : '',
            goalId: typeof d.goalId === 'string' ? d.goalId : '',
            businessEntryId: typeof d.businessEntryId === 'string' ? d.businessEntryId : '',
            date: d.date,
            merchant: d.merchant,
            notes: d.notes ?? '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onTransactions(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, txPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const budgetsPath = `users/${uid}/budgets`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'budgets'), where('uid', '==', uid), limit(100)),
      (snap) => {
        const items: Budget[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            uid: d.uid,
            categoryId: d.categoryId,
            limit: Number(d.limit ?? 0),
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onBudgets(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, budgetsPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const subscriptionsPath = `users/${uid}/subscriptions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'subscriptions'), where('uid', '==', uid), limit(150)),
      (snap) => {
        const items: Subscription[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const kind: RecurringKind =
            d.kind === 'income' || d.group === 'income' ? 'income' : 'expense';
          const group: RecurringGroup =
            kind === 'income'
              ? 'income'
              : VALID_REC_GROUPS.has(d.group as RecurringGroup)
                ? (d.group as RecurringGroup)
                : 'subscriptions';
          const frequency: RecurringFrequency = VALID_REC_FREQS.has(d.frequency as RecurringFrequency)
            ? (d.frequency as RecurringFrequency)
            : 'monthly';
          const subtype: RecurringSubtype = VALID_REC_SUBTYPES.has(d.subtype as RecurringSubtype)
            ? (d.subtype as RecurringSubtype)
            : 'general';
          const rawWeekday = Number(d.billingDayOfWeek ?? 1);
          const billingDayOfWeek =
            Number.isInteger(rawWeekday) && rawWeekday >= 1 && rawWeekday <= 7 ? rawWeekday : 1;
          const rawTotalMonths = Number(d.totalMonths ?? 0);
          const totalMonths =
            frequency === 'weekly'
              ? 0
              : Number.isInteger(rawTotalMonths) && rawTotalMonths >= 1 && rawTotalMonths <= 120
                ? rawTotalMonths
                : 0;
          const autoPay = d.autoPay !== false;
          const rawCur = d.currency as CurrencyCode;

          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            kind,
            group,
            frequency,
            subtype,
            amount: Number(d.amount ?? 0),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : undefined,
            billingDay: Number(d.billingDay ?? 1),
            billingDayOfWeek,
            remindDaysBefore: Number(d.remindDaysBefore ?? 3),
            totalMonths,
            autoPay,
            categoryId: d.categoryId ?? '',
            accountId: d.accountId ?? '',
            active: Boolean(d.active),
            notes: d.notes ?? '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onSubscriptions(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, subscriptionsPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const goalsPath = `users/${uid}/goals`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'goals'), where('uid', '==', uid), limit(60)),
      (snap) => {
        const items: Goal[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          const rawCat = d.category as GoalCategory;
          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            category: VALID_GOAL_CATS.has(rawCat) ? rawCat : 'general',
            targetAmount: Number(d.targetAmount ?? 0),
            currentAmount: Number(d.currentAmount ?? 0),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD',
            targetDate: typeof d.targetDate === 'string' ? d.targetDate : '',
            linkedAccountId: typeof d.linkedAccountId === 'string' ? d.linkedAccountId : '',
            syncWithAccount: Boolean(d.syncWithAccount),
            notes: typeof d.notes === 'string' ? d.notes : '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onGoals(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, goalsPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const loansPath = `users/${uid}/loans`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'loans'), where('uid', '==', uid), limit(60)),
      (snap) => {
        const items: Loan[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          const rawType = d.loanType as LoanType;
          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            loanType: VALID_LOAN_TYPES.has(rawType) ? rawType : 'personal',
            principalAmount: Number(d.principalAmount ?? 0),
            remainingBalance: Number(d.remainingBalance ?? 0),
            interestRate: Number(d.interestRate ?? 0),
            monthlyPayment: Number(d.monthlyPayment ?? 0),
            dueDay: Number(d.dueDay ?? 1),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD',
            linkedAccountId: typeof d.linkedAccountId === 'string' ? d.linkedAccountId : '',
            autoPay: d.autoPay === true,
            notes: typeof d.notes === 'string' ? d.notes : '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onLoans(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, loansPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  if (callbacks.onVentures && callbacks.onInvoices && callbacks.onBusinessExpenses) {
    unsubs.push(
      subscribeBusinessWorkspace(uid, {
        onVentures: callbacks.onVentures,
        onInvoices: callbacks.onInvoices,
        onBusinessExpenses: callbacks.onBusinessExpenses,
        onError: callbacks.onError,
      })
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export function subscribeBusinessWorkspace(
  uid: string,
  callbacks: {
    onVentures: (ventures: BusinessVenture[]) => void;
    onInvoices: (invoices: BusinessInvoice[]) => void;
    onBusinessExpenses: (expenses: BusinessExpense[]) => void;
    onError: (error: Error) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const venturesPath = `users/${uid}/ventures`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'ventures'), where('uid', '==', uid), limit(100)),
      (snap) => {
        const items: BusinessVenture[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          const status = ['active', 'paused', 'completed'].includes(d.status) ? d.status : 'active';
          return {
            id: docSnap.id,
            uid: d.uid,
            name: d.name,
            description: typeof d.description === 'string' ? d.description : '',
            status,
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD',
            targetRevenue: Number(d.targetRevenue ?? 0),
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onVentures(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, venturesPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const invoicesPath = `users/${uid}/invoices`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'invoices'), where('uid', '==', uid), limit(250)),
      (snap) => {
        const items: BusinessInvoice[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          const status = ['draft', 'sent', 'paid', 'overdue'].includes(d.status) ? d.status : 'draft';
          return {
            id: docSnap.id,
            uid: d.uid,
            ventureId: typeof d.ventureId === 'string' ? d.ventureId : '',
            clientName: typeof d.clientName === 'string' ? d.clientName : '',
            title: typeof d.title === 'string' ? d.title : '',
            amount: Number(d.amount ?? 0),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD',
            status,
            dueDate: typeof d.dueDate === 'string' ? d.dueDate : '',
            issueDate: typeof d.issueDate === 'string' ? d.issueDate : '',
            notes: typeof d.notes === 'string' ? d.notes : '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onInvoices(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, invoicesPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  const businessExpensesPath = `users/${uid}/businessExpenses`;
  unsubs.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'businessExpenses'), where('uid', '==', uid), limit(400)),
      (snap) => {
        const validCategories = new Set<BusinessCategory>([
          'sales',
          'services',
          'consulting',
          'digital',
          'retainer',
          'software',
          'marketing',
          'supplies',
          'contractors',
          'other',
        ]);
        const items: BusinessExpense[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const rawCur = d.currency as CurrencyCode;
          const category: BusinessCategory = validCategories.has(d.category as BusinessCategory)
            ? (d.category as BusinessCategory)
            : 'other';
          const entryType: BusinessEntryType = d.type === 'income' ? 'income' : 'expense';
          return {
            id: docSnap.id,
            uid: d.uid,
            ventureId: typeof d.ventureId === 'string' ? d.ventureId : '',
            type: entryType,
            accountId: typeof d.accountId === 'string' ? d.accountId : '',
            name: typeof d.name === 'string' ? d.name : '',
            amount: Number(d.amount ?? 0),
            currency: VALID_CURRENCY_SET.has(rawCur) ? rawCur : 'USD',
            category,
            date: typeof d.date === 'string' ? d.date : '',
            taxDeductible: Boolean(d.taxDeductible),
            mirrorToLedger: Boolean(d.mirrorToLedger),
            notes: typeof d.notes === 'string' ? d.notes : '',
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        });
        callbacks.onBusinessExpenses(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, businessExpensesPath);
        } catch (err) {
          callbacks.onError(err as Error);
        }
      }
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function updateUserCurrency(uid: string, currency: CurrencyCode): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      currency,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserLanguage(uid: string, language: LanguageCode): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      language,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserTheme(uid: string, theme: ThemeMode): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      theme,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserPaydayDay(uid: string, paydayDay: number): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      paydayDay: clampPaydayDay(paydayDay),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserExchangeRates(
  uid: string,
  exchangeRates: ExchangeRatesMap
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      exchangeRates: resolveExchangeRates(exchangeRates),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTransactionAtomic(
  uid: string,
  input: TransactionInput,
  existingTx?: Transaction | null,
  existingCategories: Category[] = [],
  syncedGoalIds: string[] = []
): Promise<string> {
  const txId = existingTx ? existingTx.id : generateSafeId('tx');
  const txPath = `users/${uid}/transactions/${txId}`;

  const resolvedCatType: CategoryType = input.type === 'income' ? 'income' : 'expense';
  const trimmedInlineName = input.inlineCategoryName?.trim().slice(0, 50) ?? '';
  let resolvedCategoryId =
    input.type === 'transfer' ? input.categoryId || 'transfer' : input.categoryId;
  let newCategorySpec: {
    id: string;
    name: string;
    type: CategoryType;
    color: string;
  } | null = null;

  if (trimmedInlineName) {
    const existingMatch = existingCategories.find(
      (c) =>
        c.type === resolvedCatType &&
        c.name.trim().toLowerCase() === trimmedInlineName.toLowerCase()
    );
    if (existingMatch) {
      resolvedCategoryId = existingMatch.id;
    } else {
      const catId = generateSafeId('cat');
      resolvedCategoryId = catId;
      newCategorySpec = {
        id: catId,
        name: trimmedInlineName,
        type: resolvedCatType,
        color: input.inlineCategoryColor || '#38BDF8',
      };
    }
  }

  const oldLoanId = (existingTx?.loanId ?? '').trim();
  const newLoanId = (input.type === 'expense' ? (input.loanId ?? existingTx?.loanId ?? '') : '').trim();
  const touchedLoanIds = Array.from(new Set([oldLoanId, newLoanId].filter(Boolean)));

  const oldGoalId = (existingTx?.goalId ?? '').trim();
  const newGoalId = (input.type !== 'income' ? (input.goalId ?? existingTx?.goalId ?? '') : '').trim();
  const allGoalIds = Array.from(new Set([oldGoalId, newGoalId, ...syncedGoalIds].filter(Boolean)));

  const linkedBizId = (input.businessEntryId ?? existingTx?.businessEntryId ?? '').trim();

  try {
    await runTransaction(db, async (trx) => {
      const touchedAccountIds = Array.from(
        new Set(
          [
            input.accountId,
            input.type === 'transfer' && input.toAccountId ? input.toAccountId : '',
            existingTx?.accountId ?? '',
            existingTx?.type === 'transfer' && existingTx.toAccountId ? existingTx.toAccountId : '',
          ].filter(Boolean)
        )
      );

      // All reads first per Firestore transaction requirements
      const [userSnap, accountSnaps, loanSnaps, goalSnaps, bizSnap] = await Promise.all([
        trx.get(doc(db, 'users', uid)),
        Promise.all(touchedAccountIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))),
        Promise.all(touchedLoanIds.map((lId) => trx.get(doc(db, 'users', uid, 'loans', lId)))),
        Promise.all(allGoalIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
        linkedBizId ? trx.get(doc(db, 'users', uid, 'businessExpenses', linkedBizId)) : Promise.resolve(null),
      ]);

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const accountCurrencyMap: Record<string, CurrencyCode> = {};
      const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};
      for (let i = 0; i < touchedAccountIds.length; i++) {
        const accSnap = accountSnaps[i];
        const accId = touchedAccountIds[i];
        if (!accId || !accSnap || !accSnap.exists()) {
          throw new Error(`Referenced account (${accId ?? 'unknown'}) no longer exists.`);
        }
        const rawCur = accSnap.data().currency as CurrencyCode;
        accountCurrencyMap[accId] = VALID_CURRENCY_SET.has(rawCur) ? rawCur : profileCur;
      }

      const resolvedTxCurrency: CurrencyCode =
        input.currency ?? accountCurrencyMap[input.accountId] ?? profileCur;
      const roundedNewAmt = Math.round(input.amount * 10000) / 10000;

      const deltas = computeTransactionBalanceDeltas(
        { ...input, currency: resolvedTxCurrency },
        existingTx,
        accountCurrencyMap,
        rates,
        profileCur
      );

      for (let i = 0; i < touchedAccountIds.length; i++) {
        const accSnap = accountSnaps[i];
        const accId = touchedAccountIds[i];
        if (!accSnap || !accSnap.exists() || !accId) continue;
        const currentBalance = Number(accSnap.data().balance ?? 0);
        const delta = deltas[accId] ?? 0;
        const nextBalance = Math.round((currentBalance + delta) * 10000) / 10000;
        updatedAccountsMap[accId] = {
          balance: nextBalance,
          currency: accountCurrencyMap[accId] ?? profileCur,
        };
        trx.update(accSnap.ref, {
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      // Update linked loans (reverse old payment if any, apply new payment if any)
      if (touchedLoanIds.length > 0) {
        const loanDeltas: Record<string, number> = {};
        for (let i = 0; i < touchedLoanIds.length; i++) {
          const lId = touchedLoanIds[i];
          const lSnap = loanSnaps[i];
          if (!lId || !lSnap || !lSnap.exists()) continue;
          const lData = lSnap.data();
          const loanCur: CurrencyCode = VALID_CURRENCY_SET.has(lData.currency)
            ? lData.currency
            : profileCur;
          let delta = 0;
          if (existingTx && oldLoanId === lId && existingTx.type === 'expense') {
            const oldTxCur: CurrencyCode =
              existingTx.currency ?? accountCurrencyMap[existingTx.accountId] ?? profileCur;
            delta += convertCurrency(existingTx.amount, oldTxCur, loanCur, rates);
          }
          if (newLoanId === lId && input.type === 'expense') {
            delta -= convertCurrency(roundedNewAmt, resolvedTxCurrency, loanCur, rates);
          }
          loanDeltas[lId] = delta;
        }
        for (let i = 0; i < touchedLoanIds.length; i++) {
          const lId = touchedLoanIds[i];
          const lSnap = loanSnaps[i];
          if (!lId || !lSnap || !lSnap.exists()) continue;
          const delta = loanDeltas[lId] ?? 0;
          if (Math.abs(delta) < 0.00001) continue;
          const curRemaining = Number(lSnap.data().remainingBalance ?? 0);
          const nextRemaining = Math.max(0, Math.round((curRemaining + delta) * 10000) / 10000);
          trx.update(lSnap.ref, {
            remainingBalance: nextRemaining,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Update goals: synced goals reflect touched accounts; non-synced goalId reflects contribution edits
      for (let i = 0; i < allGoalIds.length; i++) {
        const gId = allGoalIds[i];
        const gSnap = goalSnaps[i];
        if (!gId || !gSnap || !gSnap.exists()) continue;
        const gData = gSnap.data();
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const linkedAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';

        if (gData.syncWithAccount && linkedAccId && updatedAccountsMap[linkedAccId]) {
          const accInfo = updatedAccountsMap[linkedAccId];
          const nextSynced = getEffectiveGoalCurrentAmount(
            {
              currentAmount: Number(gData.currentAmount ?? 0),
              currency: goalCur,
              linkedAccountId: linkedAccId,
              syncWithAccount: true,
            },
            [
              {
                id: linkedAccId,
                uid,
                name: '',
                type: 'checking',
                currency: accInfo.currency,
                balance: accInfo.balance,
                archived: false,
              },
            ],
            rates,
            profileCur
          );
          trx.update(gSnap.ref, {
            currentAmount: nextSynced,
            updatedAt: serverTimestamp(),
          });
          continue;
        }

        let goalDelta = 0;
        if (existingTx && oldGoalId === gId && existingTx.type !== 'income') {
          const oldTxCur: CurrencyCode =
            existingTx.currency ?? accountCurrencyMap[existingTx.accountId] ?? profileCur;
          goalDelta -= convertCurrency(existingTx.amount, oldTxCur, goalCur, rates);
        }
        if (newGoalId === gId && input.type !== 'income') {
          goalDelta += convertCurrency(roundedNewAmt, resolvedTxCurrency, goalCur, rates);
        }
        if (Math.abs(goalDelta) >= 0.00001) {
          const curAmt = Number(gData.currentAmount ?? 0);
          const nextAmt = Math.max(0, Math.round((curAmt + goalDelta) * 10000) / 10000);
          trx.update(gSnap.ref, {
            currentAmount: nextAmt,
            updatedAt: serverTimestamp(),
          });
        }
      }

      // Reverse-sync or unlink linked business entry if edited in Transactions
      let finalBizEntryId = linkedBizId;
      if (linkedBizId && bizSnap && bizSnap.exists()) {
        if (input.type === 'transfer') {
          finalBizEntryId = '';
          trx.update(bizSnap.ref, {
            mirrorToLedger: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          trx.update(bizSnap.ref, {
            type: input.type === 'income' ? 'income' : 'expense',
            accountId: input.accountId,
            name: (input.merchant.trim() || 'Business Entry').slice(0, 80),
            amount: roundedNewAmt,
            currency: resolvedTxCurrency,
            date: input.date,
            notes: input.notes.trim().slice(0, 300),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        finalBizEntryId = '';
      }

      if (newCategorySpec) {
        const catRef = doc(db, 'users', uid, 'categories', newCategorySpec.id);
        trx.set(catRef, {
          uid,
          name: newCategorySpec.name,
          type: newCategorySpec.type,
          color: newCategorySpec.color,
          isDefault: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const txRef = doc(db, 'users', uid, 'transactions', txId);
      const payload = {
        uid,
        type: input.type,
        amount: roundedNewAmt,
        currency: resolvedTxCurrency,
        categoryId: resolvedCategoryId,
        accountId: input.accountId,
        toAccountId: input.type === 'transfer' ? input.toAccountId : '',
        recurringId: input.recurringId ?? existingTx?.recurringId ?? '',
        loanId: input.type === 'expense' ? newLoanId : '',
        goalId: input.type !== 'income' ? newGoalId : '',
        businessEntryId: finalBizEntryId,
        date: input.date,
        merchant: input.merchant.trim().slice(0, 100),
        notes: input.notes.trim().slice(0, 500),
        updatedAt: serverTimestamp(),
      };

      if (existingTx) {
        trx.update(txRef, payload);
      } else {
        trx.set(txRef, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
    });

    return txId;
  } catch (error) {
    handleFirestoreError(error, existingTx ? OperationType.UPDATE : OperationType.CREATE, txPath);
  }
}

export async function deleteTransactionAtomic(
  uid: string,
  existingTx: Transaction,
  syncedGoalIds: string[] = []
): Promise<void> {
  const txPath = `users/${uid}/transactions/${existingTx.id}`;
  const linkedLoanId = (existingTx.loanId ?? '').trim();
  const linkedGoalId = (existingTx.goalId ?? '').trim();
  const linkedBizId = (existingTx.businessEntryId ?? '').trim();
  const allGoalIds = Array.from(new Set([linkedGoalId, ...syncedGoalIds].filter(Boolean)));

  try {
    await runTransaction(db, async (trx) => {
      const touchedAccountIds = Array.from(
        new Set(
          [
            existingTx.accountId,
            existingTx.type === 'transfer' && existingTx.toAccountId ? existingTx.toAccountId : '',
          ].filter(Boolean)
        )
      );

      const [userSnap, accountSnaps, loanSnap, goalSnaps, bizSnap] = await Promise.all([
        trx.get(doc(db, 'users', uid)),
        Promise.all(touchedAccountIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))),
        linkedLoanId ? trx.get(doc(db, 'users', uid, 'loans', linkedLoanId)) : Promise.resolve(null),
        Promise.all(allGoalIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
        linkedBizId ? trx.get(doc(db, 'users', uid, 'businessExpenses', linkedBizId)) : Promise.resolve(null),
      ]);

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const accountCurrencyMap: Record<string, CurrencyCode> = {};
      const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};
      for (let i = 0; i < touchedAccountIds.length; i++) {
        const accSnap = accountSnaps[i];
        const accId = touchedAccountIds[i];
        if (!accId || !accSnap || !accSnap.exists()) {
          throw new Error(`Referenced account (${accId ?? 'unknown'}) no longer exists.`);
        }
        const rawCur = accSnap.data().currency as CurrencyCode;
        accountCurrencyMap[accId] = VALID_CURRENCY_SET.has(rawCur) ? rawCur : profileCur;
      }

      const deltas = computeDeleteBalanceDeltas(
        existingTx,
        accountCurrencyMap,
        rates,
        profileCur
      );

      for (let i = 0; i < touchedAccountIds.length; i++) {
        const accSnap = accountSnaps[i];
        const accId = touchedAccountIds[i];
        if (!accSnap || !accSnap.exists() || !accId) continue;
        const currentBalance = Number(accSnap.data().balance ?? 0);
        const delta = deltas[accId] ?? 0;
        const nextBalance = Math.round((currentBalance + delta) * 10000) / 10000;
        updatedAccountsMap[accId] = {
          balance: nextBalance,
          currency: accountCurrencyMap[accId] ?? profileCur,
        };
        trx.update(accSnap.ref, {
          balance: nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      const oldTxCur: CurrencyCode =
        existingTx.currency ?? accountCurrencyMap[existingTx.accountId] ?? profileCur;

      if (linkedLoanId && loanSnap && loanSnap.exists() && existingTx.type === 'expense') {
        const lData = loanSnap.data();
        const loanCur: CurrencyCode = VALID_CURRENCY_SET.has(lData.currency)
          ? lData.currency
          : profileCur;
        const restored = convertCurrency(existingTx.amount, oldTxCur, loanCur, rates);
        const nextRemaining = Math.max(
          0,
          Math.round((Number(lData.remainingBalance ?? 0) + restored) * 10000) / 10000
        );
        trx.update(loanSnap.ref, {
          remainingBalance: nextRemaining,
          updatedAt: serverTimestamp(),
        });
      }

      for (let i = 0; i < allGoalIds.length; i++) {
        const gId = allGoalIds[i];
        const gSnap = goalSnaps[i];
        if (!gId || !gSnap || !gSnap.exists()) continue;
        const gData = gSnap.data();
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const linkedAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';

        if (gData.syncWithAccount && linkedAccId && updatedAccountsMap[linkedAccId]) {
          const accInfo = updatedAccountsMap[linkedAccId];
          const nextSynced = getEffectiveGoalCurrentAmount(
            {
              currentAmount: Number(gData.currentAmount ?? 0),
              currency: goalCur,
              linkedAccountId: linkedAccId,
              syncWithAccount: true,
            },
            [
              {
                id: linkedAccId,
                uid,
                name: '',
                type: 'checking',
                currency: accInfo.currency,
                balance: accInfo.balance,
                archived: false,
              },
            ],
            rates,
            profileCur
          );
          trx.update(gSnap.ref, {
            currentAmount: nextSynced,
            updatedAt: serverTimestamp(),
          });
        } else if (linkedGoalId === gId && existingTx.type !== 'income') {
          const reverted = convertCurrency(existingTx.amount, oldTxCur, goalCur, rates);
          const nextAmt = Math.max(
            0,
            Math.round((Number(gData.currentAmount ?? 0) - reverted) * 10000) / 10000
          );
          trx.update(gSnap.ref, {
            currentAmount: nextAmt,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (linkedBizId && bizSnap && bizSnap.exists()) {
        trx.update(bizSnap.ref, {
          mirrorToLedger: false,
          updatedAt: serverTimestamp(),
        });
      }

      trx.delete(doc(db, 'users', uid, 'transactions', existingTx.id));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, txPath);
  }
}

export async function saveAccount(
  uid: string,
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
): Promise<string> {
  const accId = existingAccount ? existingAccount.id : generateSafeId('acc');
  const path = `users/${uid}/accounts/${accId}`;

  const bankName: BankCode =
    data.bankName && VALID_BANK_SET.has(data.bankName) ? data.bankName : 'none';
  const customBankName =
    bankName === 'other' ? (data.customBankName ?? '').trim().slice(0, 60) : '';
  const accountNumber = (data.accountNumber ?? '').trim().replace(/\s+/g, ' ').slice(0, 34);
  const currency: CurrencyCode =
    data.currency && VALID_CURRENCY_SET.has(data.currency)
      ? data.currency
      : existingAccount?.currency ?? 'USD';

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'accounts', accId);
    if (existingAccount) {
      batch.update(ref, {
        name: data.name.trim().slice(0, 60),
        type: data.type,
        currency,
        bankName,
        customBankName,
        accountNumber,
        balance: Math.round(data.balance * 10000) / 10000,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        uid,
        name: data.name.trim().slice(0, 60),
        type: data.type,
        currency,
        bankName,
        customBankName,
        accountNumber,
        balance: Math.round(data.balance * 10000) / 10000,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return accId;
  } catch (error) {
    handleFirestoreError(error, existingAccount ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function setAccountArchived(
  uid: string,
  accountId: string,
  archived: boolean
): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'accounts', accountId), {
      archived,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCustomCategory(
  uid: string,
  data: { name: string; type: CategoryType; color: string }
): Promise<string> {
  const catId = generateSafeId('cat');
  const path = `users/${uid}/categories/${catId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'categories', catId), {
      uid,
      name: data.name.trim().slice(0, 50),
      type: data.type,
      color: data.color,
      isDefault: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return catId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomCategory(
  uid: string,
  categoryId: string,
  data: { name: string; type: CategoryType; color: string }
): Promise<void> {
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'categories', categoryId), {
      name: data.name.trim().slice(0, 50),
      type: data.type,
      color: data.color,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategoryWithReassign(
  uid: string,
  categoryId: string,
  replacementCategoryId: string
): Promise<void> {
  const path = `users/${uid}/categories/${categoryId}`;
  try {
    const [txSnap, subSnap, budSnap, replacementBudSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', uid, 'transactions'),
          where('uid', '==', uid),
          where('categoryId', '==', categoryId)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', uid, 'subscriptions'),
          where('uid', '==', uid),
          where('categoryId', '==', categoryId)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', uid, 'budgets'),
          where('uid', '==', uid),
          where('categoryId', '==', categoryId)
        )
      ),
      getDoc(doc(db, 'users', uid, 'budgets', replacementCategoryId)),
    ]);

    const txDocs = txSnap.docs;
    const TX_CHUNK = 140;
    for (let i = 0; i < txDocs.length; i += TX_CHUNK) {
      const chunk = txDocs.slice(i, i + TX_CHUNK);
      const batch = writeBatch(db);
      const touchedAccIds = new Set<string>();
      for (const d of chunk) {
        const txData = d.data();
        if (typeof txData.accountId === 'string' && txData.accountId) {
          touchedAccIds.add(txData.accountId);
        }
        if (txData.type === 'transfer' && typeof txData.toAccountId === 'string' && txData.toAccountId) {
          touchedAccIds.add(txData.toAccountId);
        }
        batch.update(d.ref, {
          categoryId: replacementCategoryId,
          updatedAt: serverTimestamp(),
        });
      }
      for (const accId of touchedAccIds) {
        batch.update(doc(db, 'users', uid, 'accounts', accId), {
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const batch = writeBatch(db);
    for (const subDoc of subSnap.docs) {
      batch.update(subDoc.ref, {
        categoryId: replacementCategoryId,
        updatedAt: serverTimestamp(),
      });
    }

    let transferredLimit = false;
    for (const bDoc of budSnap.docs) {
      const oldLimit = Number(bDoc.data()?.limit ?? 0);
      if (!transferredLimit && !replacementBudSnap.exists() && oldLimit > 0) {
        transferredLimit = true;
        batch.set(doc(db, 'users', uid, 'budgets', replacementCategoryId), {
          uid,
          categoryId: replacementCategoryId,
          limit: oldLimit,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.delete(bDoc.ref);
    }

    batch.delete(doc(db, 'users', uid, 'categories', categoryId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importTransactionsBatchAtomic(
  uid: string,
  inputs: TransactionInput[],
  syncedGoalIds: string[] = []
): Promise<number> {
  const path = `users/${uid}/transactions`;
  if (inputs.length === 0) return 0;

  try {
    const CHUNK = 200;
    let importedCount = 0;
    const cleanSyncedGoalIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));

    for (let i = 0; i < inputs.length; i += CHUNK) {
      const chunk = inputs.slice(i, i + CHUNK);
      await runTransaction(db, async (trx) => {
        const touchedAccountIds = Array.from(
          new Set(
            chunk
              .flatMap((inp) => [
                inp.accountId,
                inp.type === 'transfer' && inp.toAccountId ? inp.toAccountId : '',
              ])
              .filter(Boolean)
          )
        );
        const touchedLoanIds = Array.from(
          new Set(
            chunk
              .map((inp) => (inp.type === 'expense' ? (inp.loanId ?? '').trim() : ''))
              .filter(Boolean)
          )
        );

        const [userSnap, accountSnaps, loanSnaps, goalSnaps] = await Promise.all([
          trx.get(doc(db, 'users', uid)),
          Promise.all(touchedAccountIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))),
          Promise.all(touchedLoanIds.map((lId) => trx.get(doc(db, 'users', uid, 'loans', lId)))),
          Promise.all(cleanSyncedGoalIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
        ]);

        const userData = userSnap.exists() ? userSnap.data() : {};
        const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
          ? userData.currency
          : 'USD';
        const rates = resolveExchangeRates(userData?.exchangeRates);

        const accountCurrencyMap: Record<string, CurrencyCode> = {};
        const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};
        const netDeltas: Record<string, number> = {};

        for (let j = 0; j < touchedAccountIds.length; j++) {
          const accId = touchedAccountIds[j];
          const snap = accountSnaps[j];
          if (!accId || !snap || !snap.exists()) {
            throw new Error(`Referenced account (${accId ?? 'unknown'}) no longer exists.`);
          }
          const rawCur = snap.data().currency as CurrencyCode;
          accountCurrencyMap[accId] = VALID_CURRENCY_SET.has(rawCur) ? rawCur : profileCur;
          netDeltas[accId] = 0;
        }

        const loanPayments: Record<string, number> = {};
        for (const inp of chunk) {
          const resolvedCur: CurrencyCode =
            inp.currency ?? accountCurrencyMap[inp.accountId] ?? profileCur;
          const rowDeltas = computeTransactionBalanceDeltas(
            { ...inp, currency: resolvedCur },
            null,
            accountCurrencyMap,
            rates,
            profileCur
          );
          for (const [accId, d] of Object.entries(rowDeltas)) {
            netDeltas[accId] = Math.round(((netDeltas[accId] ?? 0) + d) * 10000) / 10000;
          }
          if (inp.type === 'expense' && inp.loanId?.trim()) {
            const lId = inp.loanId.trim();
            const lIdx = touchedLoanIds.indexOf(lId);
            const lSnap = lIdx >= 0 ? loanSnaps[lIdx] : null;
            if (lSnap && lSnap.exists()) {
              const lCur: CurrencyCode = VALID_CURRENCY_SET.has(lSnap.data().currency)
                ? lSnap.data().currency
                : profileCur;
              const convertedPay = convertCurrency(inp.amount, resolvedCur, lCur, rates);
              loanPayments[lId] = (loanPayments[lId] ?? 0) + convertedPay;
            }
          }
        }

        for (let j = 0; j < touchedAccountIds.length; j++) {
          const accId = touchedAccountIds[j];
          const snap = accountSnaps[j];
          if (!accId || !snap || !snap.exists()) continue;
          const curBal = Number(snap.data().balance ?? 0);
          const nextBal = Math.round((curBal + (netDeltas[accId] ?? 0)) * 10000) / 10000;
          updatedAccountsMap[accId] = {
            balance: nextBal,
            currency: accountCurrencyMap[accId] ?? profileCur,
          };
          trx.update(snap.ref, {
            balance: nextBal,
            updatedAt: serverTimestamp(),
          });
        }

        for (let j = 0; j < touchedLoanIds.length; j++) {
          const lId = touchedLoanIds[j];
          const lSnap = loanSnaps[j];
          if (!lId || !lSnap || !lSnap.exists()) continue;
          const pay = loanPayments[lId] ?? 0;
          if (pay <= 0) continue;
          const nextRemaining = Math.max(
            0,
            Math.round((Number(lSnap.data().remainingBalance ?? 0) - pay) * 10000) / 10000
          );
          trx.update(lSnap.ref, {
            remainingBalance: nextRemaining,
            updatedAt: serverTimestamp(),
          });
        }

        for (let j = 0; j < cleanSyncedGoalIds.length; j++) {
          const gSnap = goalSnaps[j];
          if (!gSnap || !gSnap.exists()) continue;
          const gData = gSnap.data();
          const linkedAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';
          if (!gData.syncWithAccount || !linkedAccId || !updatedAccountsMap[linkedAccId]) continue;
          const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
            ? gData.currency
            : profileCur;
          const accInfo = updatedAccountsMap[linkedAccId];
          const nextSynced = getEffectiveGoalCurrentAmount(
            {
              currentAmount: Number(gData.currentAmount ?? 0),
              currency: goalCur,
              linkedAccountId: linkedAccId,
              syncWithAccount: true,
            },
            [
              {
                id: linkedAccId,
                uid,
                name: '',
                type: 'checking',
                currency: accInfo.currency,
                balance: accInfo.balance,
                archived: false,
              },
            ],
            rates,
            profileCur
          );
          trx.update(gSnap.ref, {
            currentAmount: nextSynced,
            updatedAt: serverTimestamp(),
          });
        }

        for (const inp of chunk) {
          const txId = generateSafeId('tx');
          const resolvedCur: CurrencyCode =
            inp.currency ?? accountCurrencyMap[inp.accountId] ?? profileCur;
          const isInternalTransfer =
            inp.type === 'transfer' && Boolean(inp.toAccountId) && inp.toAccountId !== inp.accountId;
          const safeCategoryId = isInternalTransfer
            ? 'transfer'
            : inp.categoryId && inp.categoryId !== 'transfer'
              ? inp.categoryId
              : inp.type === 'income'
                ? 'cat_salary'
                : 'cat_food';
          const safeMerchant = inp.merchant.trim().slice(0, 100) || 'Bank Transaction';
          trx.set(doc(db, 'users', uid, 'transactions', txId), {
            uid,
            type: inp.type,
            amount: Math.round(inp.amount * 10000) / 10000,
            currency: resolvedCur,
            categoryId: safeCategoryId,
            accountId: inp.accountId,
            toAccountId: isInternalTransfer ? inp.toAccountId : '',
            recurringId: inp.recurringId ?? '',
            loanId: inp.type === 'expense' ? (inp.loanId ?? '') : '',
            goalId: inp.goalId ?? '',
            businessEntryId: inp.businessEntryId ?? '',
            date: inp.date,
            merchant: safeMerchant,
            notes: inp.notes.trim().slice(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
      importedCount += chunk.length;
    }

    return importedCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upsertBudget(
  uid: string,
  categoryId: string,
  limit: number,
  existingBudget?: Budget | null
): Promise<void> {
  const budgetId = existingBudget ? existingBudget.id : categoryId;
  const path = `users/${uid}/budgets/${budgetId}`;

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'budgets', budgetId);
    if (existingBudget) {
      batch.update(ref, {
        limit: Math.round(limit * 10000) / 10000,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        uid,
        categoryId,
        limit: Math.round(limit * 10000) / 10000,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, existingBudget ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'budgets', budgetId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSubscription(
  uid: string,
  data: SubscriptionInput,
  existingSub?: Subscription | null
): Promise<string> {
  const subId = existingSub ? existingSub.id : generateSafeId('sub');
  const path = `users/${uid}/subscriptions/${subId}`;

  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'subscriptions', subId);
    const currency: CurrencyCode =
      data.currency && VALID_CURRENCY_SET.has(data.currency)
        ? data.currency
        : existingSub?.currency ?? 'USD';

    const frequency: RecurringFrequency = VALID_REC_FREQS.has(data.frequency)
      ? data.frequency
      : 'monthly';
    const rawTotalMonths = Number(data.totalMonths ?? 0);
    const totalMonths =
      frequency === 'weekly'
        ? 0
        : Number.isInteger(rawTotalMonths) && rawTotalMonths >= 1 && rawTotalMonths <= 120
          ? rawTotalMonths
          : 0;

    const kind: RecurringKind =
      data.kind === 'income' || data.group === 'income' ? 'income' : 'expense';
    const payload = {
      uid,
      name: data.name.trim().slice(0, 80),
      kind,
      group:
        kind === 'income'
          ? 'income'
          : VALID_REC_GROUPS.has(data.group)
            ? data.group
            : 'subscriptions',
      frequency,
      subtype: VALID_REC_SUBTYPES.has(data.subtype) ? data.subtype : 'general',
      amount: Math.round(data.amount * 10000) / 10000,
      currency,
      billingDay: Math.max(1, Math.min(31, Math.trunc(data.billingDay || 1))),
      billingDayOfWeek: Math.max(1, Math.min(7, Math.trunc(data.billingDayOfWeek || 1))),
      remindDaysBefore: Math.trunc(data.remindDaysBefore),
      totalMonths,
      autoPay: data.autoPay !== false,
      categoryId: data.categoryId,
      accountId: data.accountId,
      active: Boolean(data.active),
      notes: data.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };

    if (existingSub) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return subId;
  } catch (error) {
    handleFirestoreError(error, existingSub ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function autoChargeSubscriptionAtomic(
  uid: string,
  sub: Subscription,
  chargeDateISO: string,
  accountId: string,
  categoryId: string,
  priorChargedCount: number,
  txNote: string,
  syncedGoalIds: string[] = []
): Promise<boolean> {
  const sanitizedSubId = sub.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const txId = `auto_${sanitizedSubId}_${chargeDateISO}`.slice(0, 128);
  const path = `users/${uid}/transactions/${txId}`;
  const cleanSyncedGoalIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));

  try {
    let didCharge = false;
    await runTransaction(db, async (trx) => {
      const userRef = doc(db, 'users', uid);
      const subRef = doc(db, 'users', uid, 'subscriptions', sub.id);
      const txRef = doc(db, 'users', uid, 'transactions', txId);
      const accRef = doc(db, 'users', uid, 'accounts', accountId);
      const catRef = doc(db, 'users', uid, 'categories', categoryId);

      // Perform all reads first per Firestore transaction requirements
      const [userSnap, subSnap, txSnap, accSnap, catSnap, ...goalSnaps] = await Promise.all([
        trx.get(userRef),
        trx.get(subRef),
        trx.get(txRef),
        trx.get(accRef),
        trx.get(catRef),
        ...cleanSyncedGoalIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId))),
      ]);

      if (txSnap.exists() || !subSnap.exists() || !accSnap.exists() || !catSnap.exists()) {
        return;
      }

      const subData = subSnap.data();
      if (!subData.active || subData.autoPay === false || subData.accountId !== accountId) {
        return;
      }
      if (accSnap.data()?.archived) {
        return;
      }

      const freq: RecurringFrequency = subData.frequency === 'weekly' ? 'weekly' : 'monthly';
      const rawMonths = Number(subData.totalMonths ?? 0);
      const totalMonths =
        freq === 'weekly'
          ? 0
          : Number.isInteger(rawMonths) && rawMonths >= 1 && rawMonths <= 120
            ? rawMonths
            : 0;
      if (totalMonths > 0 && priorChargedCount >= totalMonths) {
        return;
      }

      const subKind: RecurringKind =
        subData.kind === 'income' || subData.group === 'income' ? 'income' : 'expense';
      const latestSub: Subscription = {
        ...sub,
        name: typeof subData.name === 'string' ? subData.name : sub.name,
        kind: subKind,
        group: subKind === 'income' ? 'income' : sub.group,
        frequency: freq,
        amount: Number(subData.amount ?? sub.amount),
        billingDay: Number(subData.billingDay ?? sub.billingDay ?? 1),
        billingDayOfWeek: Number(subData.billingDayOfWeek ?? sub.billingDayOfWeek ?? 1),
        active: Boolean(subData.active),
        totalMonths,
        autoPay: subData.autoPay !== false,
      };
      const status = computeSubscriptionStatus(latestSub, parseISODateLocal(chargeDateISO));
      if (!status.isDueToday) {
        return;
      }

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const accData = accSnap.data();
      const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData?.currency)
        ? accData.currency
        : profileCur;
      const rawSubCur = subData.currency as CurrencyCode;
      const subCur: CurrencyCode = VALID_CURRENCY_SET.has(rawSubCur) ? rawSubCur : accCur;

      const rawAmount = Math.round(latestSub.amount * 10000) / 10000;
      if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
        return;
      }

      const amountInAccCur =
        subCur === accCur
          ? rawAmount
          : Math.round(convertCurrency(rawAmount, subCur, accCur, rates) * 10000) / 10000;
      const signedDelta = subKind === 'income' ? amountInAccCur : -amountInAccCur;
      const nextBal = Math.round((Number(accData?.balance ?? 0) + signedDelta) * 10000) / 10000;

      trx.update(accRef, {
        balance: nextBal,
        updatedAt: serverTimestamp(),
      });

      trx.set(txRef, {
        uid,
        type: subKind,
        amount: rawAmount,
        currency: subCur,
        categoryId,
        accountId,
        toAccountId: '',
        recurringId: sub.id,
        loanId: '',
        goalId: '',
        businessEntryId: '',
        date: chargeDateISO,
        merchant:
          latestSub.name.trim().slice(0, 100) ||
          (subKind === 'income' ? 'Recurring Income' : 'Recurring Expense'),
        notes: txNote.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const gSnap of goalSnaps) {
        if (!gSnap.exists()) continue;
        const gData = gSnap.data();
        if (!gData.syncWithAccount || gData.linkedAccountId !== accountId) continue;
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const nextSynced = getEffectiveGoalCurrentAmount(
          {
            currentAmount: Number(gData.currentAmount ?? 0),
            currency: goalCur,
            linkedAccountId: accountId,
            syncWithAccount: true,
          },
          [{ id: accountId, uid, name: '', type: 'checking', currency: accCur, balance: nextBal, archived: false }],
          rates,
          profileCur
        );
        trx.update(gSnap.ref, {
          currentAmount: nextSynced,
          updatedAt: serverTimestamp(),
        });
      }

      if (totalMonths > 0 && priorChargedCount + 1 >= totalMonths) {
        trx.update(subRef, {
          active: false,
          updatedAt: serverTimestamp(),
        });
      }

      didCharge = true;
    });
    return didCharge;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleSubscriptionActive(
  uid: string,
  subscriptionId: string,
  active: boolean
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subscriptionId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'subscriptions', subscriptionId), {
      active,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubscription(uid: string, subscriptionId: string): Promise<void> {
  const path = `users/${uid}/subscriptions/${subscriptionId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'subscriptions', subscriptionId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGoal(
  uid: string,
  data: GoalInput,
  existingGoal?: Goal | null
): Promise<string> {
  const goalId = existingGoal ? existingGoal.id : generateSafeId('goal');
  const path = `users/${uid}/goals/${goalId}`;
  const linkedAccountId = (data.linkedAccountId ?? '').trim();
  const syncWithAccount = Boolean(data.syncWithAccount && linkedAccountId);
  const goalCurrency: CurrencyCode = VALID_CURRENCY_SET.has(data.currency) ? data.currency : 'USD';

  try {
    let resolvedCurrentAmount = Math.round(Math.max(0, data.currentAmount) * 10000) / 10000;
    if (syncWithAccount && linkedAccountId) {
      const [userSnap, accSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid)),
        getDoc(doc(db, 'users', uid, 'accounts', linkedAccountId)),
      ]);
      if (accSnap.exists()) {
        const userData = userSnap.exists() ? userSnap.data() : {};
        const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
          ? userData.currency
          : 'USD';
        const rates = resolveExchangeRates(userData?.exchangeRates);
        const accData = accSnap.data();
        const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData?.currency)
          ? accData.currency
          : profileCur;
        resolvedCurrentAmount = getEffectiveGoalCurrentAmount(
          {
            currentAmount: resolvedCurrentAmount,
            currency: goalCurrency,
            linkedAccountId,
            syncWithAccount: true,
          },
          [
            {
              id: linkedAccountId,
              uid,
              name: '',
              type: 'checking',
              currency: accCur,
              balance: Number(accData?.balance ?? 0),
              archived: false,
            },
          ],
          rates,
          profileCur
        );
      }
    }

    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'goals', goalId);
    const payload = {
      uid,
      name: data.name.trim().slice(0, 80),
      category: VALID_GOAL_CATS.has(data.category) ? data.category : 'general',
      targetAmount: Math.round(data.targetAmount * 10000) / 10000,
      currentAmount: resolvedCurrentAmount,
      currency: goalCurrency,
      targetDate: data.targetDate ?? '',
      linkedAccountId,
      syncWithAccount,
      notes: data.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (existingGoal) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return goalId;
  } catch (error) {
    handleFirestoreError(error, existingGoal ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function contributeToGoalAtomic(
  uid: string,
  goalId: string,
  addAmount: number,
  deductAccountId?: string,
  options?: GoalContributionOptions,
  syncedGoalIds: string[] = []
): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  const mode = options?.mode ?? (deductAccountId ? 'expense' : 'adjust');
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter((id) => Boolean(id) && id !== goalId)));

  try {
    await runTransaction(db, async (trx) => {
      const userRef = doc(db, 'users', uid);
      const goalRef = doc(db, 'users', uid, 'goals', goalId);

      // Phase 1 read: user + primary goal (so we know goalData.linkedAccountId if transfer)
      const [userSnap, goalSnap] = await Promise.all([trx.get(userRef), trx.get(goalRef)]);
      if (!goalSnap.exists()) {
        throw new Error('Goal no longer exists.');
      }
      const goalData = goalSnap.data();

      const sourceAccId =
        mode === 'transfer'
          ? (options?.sourceAccountId || deductAccountId || '').trim()
          : mode === 'expense'
            ? (deductAccountId || '').trim()
            : '';
      const destAccId =
        mode === 'transfer'
          ? String(goalData.linkedAccountId ?? '').trim()
          : '';

      if (mode === 'transfer') {
        if (!sourceAccId || !destAccId || sourceAccId === destAccId) {
          throw new Error('Transfer requires distinct source and linked goal accounts.');
        }
      }

      const requestedCatId = (options?.categoryId || 'cat_housing').trim() || 'cat_housing';

      // Phase 2 reads: accounts, categories, sibling synced goals (all BEFORE any writes)
      const [sourceAccSnap, destAccSnap, catSnap, fallbackCatSnap, ...siblingGoalSnaps] =
        await Promise.all([
          sourceAccId ? trx.get(doc(db, 'users', uid, 'accounts', sourceAccId)) : Promise.resolve(null),
          destAccId ? trx.get(doc(db, 'users', uid, 'accounts', destAccId)) : Promise.resolve(null),
          mode === 'expense' ? trx.get(doc(db, 'users', uid, 'categories', requestedCatId)) : Promise.resolve(null),
          mode === 'expense' && requestedCatId !== 'cat_housing'
            ? trx.get(doc(db, 'users', uid, 'categories', 'cat_housing'))
            : Promise.resolve(null),
          ...cleanSyncedIds.map((id) => trx.get(doc(db, 'users', uid, 'goals', id))),
        ]);

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);
      const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(goalData.currency)
        ? goalData.currency
        : profileCur;

      const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};

      if (mode === 'transfer' && sourceAccSnap && destAccSnap && sourceAccId && destAccId) {
        if (!sourceAccSnap.exists() || !destAccSnap.exists()) {
          throw new Error('Selected transfer account no longer exists.');
        }
        const srcData = sourceAccSnap.data();
        const dstData = destAccSnap.data();
        const srcCur: CurrencyCode = VALID_CURRENCY_SET.has(srcData.currency)
          ? srcData.currency
          : profileCur;
        const dstCur: CurrencyCode = VALID_CURRENCY_SET.has(dstData.currency)
          ? dstData.currency
          : profileCur;

        const debitSrc = Math.round(convertCurrency(addAmount, goalCur, srcCur, rates) * 10000) / 10000;
        const creditDst = Math.round(convertCurrency(addAmount, goalCur, dstCur, rates) * 10000) / 10000;
        const nextSrcBal = Math.round((Number(srcData.balance ?? 0) - debitSrc) * 10000) / 10000;
        const nextDstBal = Math.round((Number(dstData.balance ?? 0) + creditDst) * 10000) / 10000;

        updatedAccountsMap[sourceAccId] = { balance: nextSrcBal, currency: srcCur };
        updatedAccountsMap[destAccId] = { balance: nextDstBal, currency: dstCur };

        trx.update(sourceAccSnap.ref, { balance: nextSrcBal, updatedAt: serverTimestamp() });
        trx.update(destAccSnap.ref, { balance: nextDstBal, updatedAt: serverTimestamp() });

        const txId = generateSafeId('tx');
        trx.set(doc(db, 'users', uid, 'transactions', txId), {
          uid,
          type: 'transfer',
          amount: debitSrc,
          currency: srcCur,
          categoryId: 'transfer',
          accountId: sourceAccId,
          toAccountId: destAccId,
          recurringId: '',
          loanId: '',
          goalId,
          businessEntryId: '',
          date: options?.dateISO || getTodayISO(),
          merchant: String(goalData.name ?? 'Savings Goal').slice(0, 100),
          notes: (options?.notes || 'Goal contribution').slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (mode === 'expense' && sourceAccSnap && sourceAccId) {
        if (!sourceAccSnap.exists()) {
          throw new Error('Selected funding account no longer exists.');
        }
        const accData = sourceAccSnap.data();
        const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData.currency)
          ? accData.currency
          : profileCur;
        const debitInAccCurrency =
          Math.round(convertCurrency(addAmount, goalCur, accCur, rates) * 10000) / 10000;
        const nextBal = Math.round((Number(accData.balance ?? 0) - debitInAccCurrency) * 10000) / 10000;

        updatedAccountsMap[sourceAccId] = { balance: nextBal, currency: accCur };
        trx.update(sourceAccSnap.ref, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });

        const resolvedCatId = catSnap?.exists()
          ? requestedCatId
          : fallbackCatSnap?.exists()
            ? 'cat_housing'
            : 'transfer';
        const txId = generateSafeId('tx');
        trx.set(doc(db, 'users', uid, 'transactions', txId), {
          uid,
          type: 'expense',
          amount: debitInAccCurrency,
          currency: accCur,
          categoryId: resolvedCatId,
          accountId: sourceAccId,
          toAccountId: '',
          recurringId: '',
          loanId: '',
          goalId,
          businessEntryId: '',
          date: options?.dateISO || getTodayISO(),
          merchant: String(goalData.name ?? 'Savings Goal').slice(0, 100),
          notes: (options?.notes || 'Goal contribution').slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const primaryLinkedId = typeof goalData.linkedAccountId === 'string' ? goalData.linkedAccountId : '';
      let nextGoalCurrent = Math.round((Number(goalData.currentAmount ?? 0) + addAmount) * 10000) / 10000;
      if (goalData.syncWithAccount && primaryLinkedId && updatedAccountsMap[primaryLinkedId]) {
        const accInfo = updatedAccountsMap[primaryLinkedId];
        nextGoalCurrent = getEffectiveGoalCurrentAmount(
          {
            currentAmount: nextGoalCurrent,
            currency: goalCur,
            linkedAccountId: primaryLinkedId,
            syncWithAccount: true,
          },
          [
            {
              id: primaryLinkedId,
              uid,
              name: '',
              type: 'checking',
              currency: accInfo.currency,
              balance: accInfo.balance,
              archived: false,
            },
          ],
          rates,
          profileCur
        );
      }

      trx.update(goalRef, {
        currentAmount: Math.max(0, nextGoalCurrent),
        updatedAt: serverTimestamp(),
      });

      for (const sSnap of siblingGoalSnaps) {
        if (!sSnap.exists()) continue;
        const sData = sSnap.data();
        const sLinkedId = typeof sData.linkedAccountId === 'string' ? sData.linkedAccountId : '';
        if (!sData.syncWithAccount || !sLinkedId || !updatedAccountsMap[sLinkedId]) continue;
        const sCur: CurrencyCode = VALID_CURRENCY_SET.has(sData.currency) ? sData.currency : profileCur;
        const accInfo = updatedAccountsMap[sLinkedId];
        const nextSibling = getEffectiveGoalCurrentAmount(
          {
            currentAmount: Number(sData.currentAmount ?? 0),
            currency: sCur,
            linkedAccountId: sLinkedId,
            syncWithAccount: true,
          },
          [
            {
              id: sLinkedId,
              uid,
              name: '',
              type: 'checking',
              currency: accInfo.currency,
              balance: accInfo.balance,
              archived: false,
            },
          ],
          rates,
          profileCur
        );
        trx.update(sSnap.ref, {
          currentAmount: nextSibling,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'goals', goalId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLoan(
  uid: string,
  data: LoanInput,
  existingLoan?: Loan | null
): Promise<string> {
  const loanId = existingLoan ? existingLoan.id : generateSafeId('loan');
  const path = `users/${uid}/loans/${loanId}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'loans', loanId);
    const payload = {
      uid,
      name: data.name.trim().slice(0, 80),
      loanType: VALID_LOAN_TYPES.has(data.loanType) ? data.loanType : 'personal',
      principalAmount: Math.round(data.principalAmount * 10000) / 10000,
      remainingBalance: Math.round(data.remainingBalance * 10000) / 10000,
      interestRate: Math.round(data.interestRate * 1000) / 1000,
      monthlyPayment: Math.round(data.monthlyPayment * 10000) / 10000,
      dueDay: Math.max(1, Math.min(31, Math.trunc(data.dueDay || 1))),
      currency: VALID_CURRENCY_SET.has(data.currency) ? data.currency : 'USD',
      linkedAccountId: data.linkedAccountId ?? '',
      autoPay: data.autoPay === true,
      notes: data.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (existingLoan) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return loanId;
  } catch (error) {
    handleFirestoreError(error, existingLoan ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function recordLoanPaymentAtomic(
  uid: string,
  loanId: string,
  paymentAmount: number,
  dateISO: string,
  payFromAccountId?: string,
  categoryId = 'cat_housing',
  syncedGoalIds: string[] = []
): Promise<void> {
  const path = `users/${uid}/loans/${loanId}`;
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));
  try {
    await runTransaction(db, async (trx) => {
      const userRef = doc(db, 'users', uid);
      const loanRef = doc(db, 'users', uid, 'loans', loanId);
      const accRef = payFromAccountId ? doc(db, 'users', uid, 'accounts', payFromAccountId) : null;

      const [userSnap, loanSnap, accSnap, ...goalSnaps] = await Promise.all([
        trx.get(userRef),
        trx.get(loanRef),
        accRef ? trx.get(accRef) : Promise.resolve(null),
        ...cleanSyncedIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId))),
      ]);

      if (!loanSnap.exists()) {
        throw new Error('Loan no longer exists.');
      }

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const loanData = loanSnap.data();
      const loanCur: CurrencyCode = VALID_CURRENCY_SET.has(loanData.currency)
        ? loanData.currency
        : profileCur;
      const nextRemaining = Math.max(
        0,
        Math.round((Number(loanData.remainingBalance ?? 0) - paymentAmount) * 10000) / 10000
      );

      trx.update(loanRef, {
        remainingBalance: nextRemaining,
        updatedAt: serverTimestamp(),
      });

      if (accRef && accSnap && payFromAccountId) {
        if (!accSnap.exists()) {
          throw new Error('Selected payment account no longer exists.');
        }
        const accData = accSnap.data();
        const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData.currency)
          ? accData.currency
          : profileCur;
        const debitAmount =
          Math.round(convertCurrency(paymentAmount, loanCur, accCur, rates) * 10000) / 10000;
        const nextBal = Math.round((Number(accData.balance ?? 0) - debitAmount) * 10000) / 10000;

        trx.update(accRef, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });

        const txId = generateSafeId('tx');
        trx.set(doc(db, 'users', uid, 'transactions', txId), {
          uid,
          type: 'expense',
          amount: debitAmount,
          currency: accCur,
          categoryId: categoryId || 'cat_housing',
          accountId: payFromAccountId,
          toAccountId: '',
          recurringId: '',
          loanId,
          goalId: '',
          businessEntryId: '',
          date: dateISO,
          merchant: String(loanData.name ?? 'Loan Payment').slice(0, 100),
          notes: 'Loan payment',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        for (const gSnap of goalSnaps) {
          if (!gSnap.exists()) continue;
          const gData = gSnap.data();
          if (!gData.syncWithAccount || gData.linkedAccountId !== payFromAccountId) continue;
          const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
            ? gData.currency
            : profileCur;
          const nextSynced = getEffectiveGoalCurrentAmount(
            {
              currentAmount: Number(gData.currentAmount ?? 0),
              currency: goalCur,
              linkedAccountId: payFromAccountId,
              syncWithAccount: true,
            },
            [{ id: payFromAccountId, uid, name: '', type: 'checking', currency: accCur, balance: nextBal, archived: false }],
            rates,
            profileCur
          );
          trx.update(gSnap.ref, {
            currentAmount: nextSynced,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function autoPayLoanAtomic(
  uid: string,
  loan: Loan,
  chargeDateISO: string,
  accountId: string,
  categoryId: string,
  txNote: string,
  syncedGoalIds: string[] = []
): Promise<boolean> {
  const sanitizedLoanId = loan.id.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const txId = `autoloan_${sanitizedLoanId}_${chargeDateISO}`.slice(0, 128);
  const path = `users/${uid}/transactions/${txId}`;
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));

  try {
    let didPay = false;
    await runTransaction(db, async (trx) => {
      const userRef = doc(db, 'users', uid);
      const loanRef = doc(db, 'users', uid, 'loans', loan.id);
      const txRef = doc(db, 'users', uid, 'transactions', txId);
      const accRef = doc(db, 'users', uid, 'accounts', accountId);
      const catRef = doc(db, 'users', uid, 'categories', categoryId);

      const [userSnap, loanSnap, txSnap, accSnap, catSnap, ...goalSnaps] = await Promise.all([
        trx.get(userRef),
        trx.get(loanRef),
        trx.get(txRef),
        trx.get(accRef),
        trx.get(catRef),
        ...cleanSyncedIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId))),
      ]);

      if (txSnap.exists() || !loanSnap.exists() || !accSnap.exists() || !catSnap.exists()) {
        return;
      }

      const loanData = loanSnap.data();
      if (!isLoanAutoPayEnabled({ autoPay: loanData.autoPay === true }) || loanData.linkedAccountId !== accountId) {
        return;
      }
      if (accSnap.data()?.archived) {
        return;
      }

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const latestLoan: Loan = {
        ...loan,
        name: typeof loanData.name === 'string' ? loanData.name : loan.name,
        remainingBalance: Number(loanData.remainingBalance ?? 0),
        monthlyPayment: Number(loanData.monthlyPayment ?? 0),
        dueDay: Number(loanData.dueDay ?? 1),
        currency: VALID_CURRENCY_SET.has(loanData.currency) ? loanData.currency : profileCur,
        linkedAccountId: typeof loanData.linkedAccountId === 'string' ? loanData.linkedAccountId : '',
        autoPay: loanData.autoPay === true,
      };

      const dueStatus = computeLoanDueStatus(latestLoan, parseISODateLocal(chargeDateISO));
      if (!dueStatus.isDueToday || latestLoan.remainingBalance <= 0 || latestLoan.monthlyPayment <= 0) {
        return;
      }

      const paymentInLoanCur =
        Math.round(Math.min(latestLoan.monthlyPayment, latestLoan.remainingBalance) * 10000) / 10000;
      const nextRemaining = Math.max(
        0,
        Math.round((latestLoan.remainingBalance - paymentInLoanCur) * 10000) / 10000
      );

      const accData = accSnap.data();
      const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData?.currency)
        ? accData.currency
        : profileCur;
      const debitInAccCur =
        latestLoan.currency === accCur
          ? paymentInLoanCur
          : Math.round(convertCurrency(paymentInLoanCur, latestLoan.currency, accCur, rates) * 10000) / 10000;
      const nextBal = Math.round((Number(accData?.balance ?? 0) - debitInAccCur) * 10000) / 10000;

      trx.update(accRef, {
        balance: nextBal,
        updatedAt: serverTimestamp(),
      });
      trx.update(loanRef, {
        remainingBalance: nextRemaining,
        updatedAt: serverTimestamp(),
      });
      trx.set(txRef, {
        uid,
        type: 'expense',
        amount: debitInAccCur,
        currency: accCur,
        categoryId,
        accountId,
        toAccountId: '',
        recurringId: '',
        loanId: loan.id,
        goalId: '',
        businessEntryId: '',
        date: chargeDateISO,
        merchant: latestLoan.name.trim().slice(0, 100) || 'Loan Payment',
        notes: txNote.trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const gSnap of goalSnaps) {
        if (!gSnap.exists()) continue;
        const gData = gSnap.data();
        if (!gData.syncWithAccount || gData.linkedAccountId !== accountId) continue;
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const nextSynced = getEffectiveGoalCurrentAmount(
          {
            currentAmount: Number(gData.currentAmount ?? 0),
            currency: goalCur,
            linkedAccountId: accountId,
            syncWithAccount: true,
          },
          [{ id: accountId, uid, name: '', type: 'checking', currency: accCur, balance: nextBal, archived: false }],
          rates,
          profileCur
        );
        trx.update(gSnap.ref, {
          currentAmount: nextSynced,
          updatedAt: serverTimestamp(),
        });
      }

      didPay = true;
    });
    return didPay;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLoan(uid: string, loanId: string): Promise<void> {
  const path = `users/${uid}/loans/${loanId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'loans', loanId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importBackupAtomic(
  uid: string,
  payload: BackupPayload
): Promise<void> {
  const basePath = `users/${uid}`;
  try {
    const setupBatch = writeBatch(db);
    setupBatch.update(doc(db, 'users', uid), {
      currency: payload.currency,
      language: payload.language ?? 'en',
      theme: payload.theme ?? 'dark',
      paydayDay: clampPaydayDay(payload.paydayDay),
      exchangeRates: resolveExchangeRates(payload.exchangeRates),
      initialized: true,
      updatedAt: serverTimestamp(),
    });

    for (const acc of payload.accounts) {
      setupBatch.set(doc(db, 'users', uid, 'accounts', acc.id), {
        uid,
        name: acc.name,
        type: acc.type,
        currency: acc.currency ?? payload.currency,
        bankName: acc.bankName ?? 'none',
        customBankName: acc.bankName === 'other' ? (acc.customBankName ?? '') : '',
        accountNumber: acc.accountNumber ?? '',
        balance: acc.balance,
        archived: acc.archived,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const cat of payload.categories) {
      setupBatch.set(doc(db, 'users', uid, 'categories', cat.id), {
        uid,
        name: cat.name,
        type: cat.type,
        color: cat.color,
        isDefault: cat.isDefault,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const bud of payload.budgets) {
      setupBatch.set(doc(db, 'users', uid, 'budgets', bud.id), {
        uid,
        categoryId: bud.categoryId,
        limit: bud.limit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const sub of payload.subscriptions ?? []) {
      const freq: RecurringFrequency = sub.frequency === 'weekly' ? 'weekly' : 'monthly';
      const rawMonths = Number(sub.totalMonths ?? 0);
      const totalMonths =
        freq === 'weekly'
          ? 0
          : Number.isInteger(rawMonths) && rawMonths >= 1 && rawMonths <= 120
            ? rawMonths
            : 0;
      const subKind: RecurringKind =
        sub.kind === 'income' || sub.group === 'income' ? 'income' : 'expense';
      setupBatch.set(doc(db, 'users', uid, 'subscriptions', sub.id), {
        uid,
        name: sub.name,
        kind: subKind,
        group: subKind === 'income' ? 'income' : (sub.group ?? 'subscriptions'),
        frequency: freq,
        subtype: sub.subtype ?? 'general',
        amount: sub.amount,
        currency: sub.currency ?? payload.currency,
        billingDay: sub.billingDay,
        billingDayOfWeek: sub.billingDayOfWeek ?? 1,
        remindDaysBefore: sub.remindDaysBefore,
        totalMonths,
        autoPay: sub.autoPay !== false,
        categoryId: sub.categoryId,
        accountId: sub.accountId,
        active: sub.active,
        notes: sub.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const goal of payload.goals ?? []) {
      setupBatch.set(doc(db, 'users', uid, 'goals', goal.id), {
        uid,
        name: goal.name,
        category: goal.category ?? 'general',
        targetAmount: goal.targetAmount,
        currentAmount: goal.currentAmount,
        currency: goal.currency,
        targetDate: goal.targetDate ?? '',
        linkedAccountId: goal.linkedAccountId ?? '',
        syncWithAccount: Boolean(goal.syncWithAccount),
        notes: goal.notes ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const loan of payload.loans ?? []) {
      setupBatch.set(doc(db, 'users', uid, 'loans', loan.id), {
        uid,
        name: loan.name,
        loanType: loan.loanType,
        principalAmount: loan.principalAmount,
        remainingBalance: loan.remainingBalance,
        interestRate: loan.interestRate,
        monthlyPayment: loan.monthlyPayment,
        dueDay: loan.dueDay,
        currency: loan.currency,
        linkedAccountId: loan.linkedAccountId ?? '',
        autoPay: loan.autoPay === true,
        notes: loan.notes ?? '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setupBatch.commit();

    const CHUNK_SIZE = 250;
    for (let i = 0; i < payload.transactions.length; i += CHUNK_SIZE) {
      const chunk = payload.transactions.slice(i, i + CHUNK_SIZE);
      const txBatch = writeBatch(db);
      const touchedAccIds = new Set<string>();

      for (const tx of chunk) {
        touchedAccIds.add(tx.accountId);
        if (tx.type === 'transfer' && tx.toAccountId) {
          touchedAccIds.add(tx.toAccountId);
        }
        txBatch.set(doc(db, 'users', uid, 'transactions', tx.id), {
          uid,
          type: tx.type,
          amount: tx.amount,
          currency: tx.currency ?? payload.currency,
          categoryId: tx.type === 'transfer' ? (tx.categoryId || 'transfer') : tx.categoryId,
          accountId: tx.accountId,
          toAccountId: tx.type === 'transfer' ? tx.toAccountId : '',
          recurringId: tx.recurringId ?? '',
          loanId: tx.loanId ?? '',
          goalId: tx.goalId ?? '',
          businessEntryId: tx.businessEntryId ?? '',
          date: tx.date,
          merchant: tx.merchant,
          notes: tx.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const accId of touchedAccIds) {
        txBatch.update(doc(db, 'users', uid, 'accounts', accId), {
          updatedAt: serverTimestamp(),
        });
      }

      await txBatch.commit();
    }

    // Restore Business Ventures, Invoices, and Business Entries if present in v4 backup
    if (Array.isArray(payload.ventures) && payload.ventures.length > 0) {
      const venBatch = writeBatch(db);
      for (const ven of payload.ventures.slice(0, 100)) {
        venBatch.set(doc(db, 'users', uid, 'ventures', ven.id), {
          uid,
          name: ven.name.trim().slice(0, 80),
          description: (ven.description ?? '').trim().slice(0, 300),
          status: ven.status,
          currency: ven.currency,
          targetRevenue: Math.max(0, ven.targetRevenue),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await venBatch.commit();
    }

    if (Array.isArray(payload.invoices) && payload.invoices.length > 0) {
      const invBatch = writeBatch(db);
      for (const inv of payload.invoices.slice(0, 250)) {
        invBatch.set(doc(db, 'users', uid, 'invoices', inv.id), {
          uid,
          ventureId: inv.ventureId ?? '',
          clientName: inv.clientName.trim().slice(0, 80),
          title: inv.title.trim().slice(0, 100),
          amount: inv.amount,
          currency: inv.currency,
          status: inv.status,
          dueDate: inv.dueDate ?? '',
          issueDate: inv.issueDate ?? '',
          notes: (inv.notes ?? '').trim().slice(0, 300),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await invBatch.commit();
    }

    if (Array.isArray(payload.businessExpenses) && payload.businessExpenses.length > 0) {
      for (let i = 0; i < payload.businessExpenses.length; i += 250) {
        const chunk = payload.businessExpenses.slice(i, i + 250);
        const beBatch = writeBatch(db);
        for (const be of chunk) {
          beBatch.set(doc(db, 'users', uid, 'businessExpenses', be.id), {
            uid,
            ventureId: be.ventureId ?? '',
            type: be.type === 'income' ? 'income' : 'expense',
            accountId: be.accountId ?? '',
            mirrorToLedger: Boolean(be.mirrorToLedger),
            name: be.name.trim().slice(0, 80),
            amount: be.amount,
            currency: be.currency,
            category: be.category,
            date: be.date,
            taxDeductible: Boolean(be.taxDeductible),
            notes: (be.notes ?? '').trim().slice(0, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await beBatch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, basePath);
  }
}

export async function saveVenture(
  uid: string,
  data: { name: string; description: string; status: 'active' | 'paused' | 'completed'; currency: CurrencyCode; targetRevenue: number },
  existing?: BusinessVenture | null
): Promise<string> {
  const id = existing ? existing.id : generateSafeId('ven');
  const path = `users/${uid}/ventures/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'ventures', id);
    const payload = {
      uid,
      name: data.name.trim().slice(0, 80),
      description: data.description.trim().slice(0, 300),
      status: data.status,
      currency: VALID_CURRENCY_SET.has(data.currency) ? data.currency : 'USD',
      targetRevenue: Math.round(data.targetRevenue * 10000) / 10000,
      updatedAt: serverTimestamp(),
    };
    if (existing) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, { ...payload, createdAt: serverTimestamp() });
    }
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteVenture(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/ventures/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'ventures', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteVentureWithCleanup(
  uid: string,
  ventureId: string,
  mode: VentureDeleteMode,
  syncedGoalIds: string[] = []
): Promise<void> {
  const path = `users/${uid}/ventures/${ventureId}`;
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));
  try {
    const [expSnap, invSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', uid, 'businessExpenses'),
          where('uid', '==', uid),
          where('ventureId', '==', ventureId)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', uid, 'invoices'),
          where('uid', '==', uid),
          where('ventureId', '==', ventureId)
        )
      ),
    ]);

    const expDocs = expSnap.docs;

    if (mode === 'reassign') {
      const CHUNK = 350;
      for (let i = 0; i < expDocs.length; i += CHUNK) {
        const chunk = expDocs.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const d of chunk) {
          batch.update(d.ref, {
            ventureId: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    } else {
      const CHUNK = 150;
      for (let i = 0; i < expDocs.length; i += CHUNK) {
        const chunk = expDocs.slice(i, i + CHUNK);
        await runTransaction(db, async (trx) => {
          const mirrorTxRefs = chunk.map((d) =>
            doc(db, 'users', uid, 'transactions', `btx_${d.id}`.slice(0, 128))
          );

          const [userSnap, mirrorSnaps, goalSnaps] = await Promise.all([
            trx.get(doc(db, 'users', uid)),
            Promise.all(mirrorTxRefs.map((ref) => trx.get(ref))),
            Promise.all(cleanSyncedIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
          ]);

          const touchedAccountIds = Array.from(
            new Set(
              [
                ...chunk.map((d) => {
                  const acc = d.data()?.accountId;
                  return typeof acc === 'string' ? acc.trim() : '';
                }),
                ...mirrorSnaps.map((ms) => {
                  if (!ms.exists()) return '';
                  const acc = ms.data()?.accountId;
                  return typeof acc === 'string' ? acc.trim() : '';
                }),
              ].filter(Boolean)
            )
          );

          const accSnaps = await Promise.all(
            touchedAccountIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))
          );

          const userData = userSnap.exists() ? userSnap.data() : {};
          const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
            ? userData.currency
            : 'USD';
          const rates = resolveExchangeRates(userData?.exchangeRates);

          const accSnapMap = new Map<string, (typeof accSnaps)[number]>();
          const accCurMap: Record<string, CurrencyCode> = {};
          const deltas: Record<string, number> = {};
          const mirrorDeletedAccIds = new Set<string>();

          for (const ms of mirrorSnaps) {
            if (ms.exists() && typeof ms.data()?.accountId === 'string' && ms.data().accountId) {
              mirrorDeletedAccIds.add(ms.data().accountId);
            }
          }

          for (let j = 0; j < touchedAccountIds.length; j++) {
            const accId = touchedAccountIds[j];
            const snap = accSnaps[j];
            if (!accId || !snap || !snap.exists()) continue;
            accSnapMap.set(accId, snap);
            const rawCur = snap.data().currency as CurrencyCode;
            accCurMap[accId] = VALID_CURRENCY_SET.has(rawCur) ? rawCur : profileCur;
            deltas[accId] = 0;
          }

          for (const d of chunk) {
            const expData = d.data();
            const linkedAccId =
              typeof expData.accountId === 'string' ? expData.accountId.trim() : '';
            if (linkedAccId && accSnapMap.has(linkedAccId)) {
              const accCur = accCurMap[linkedAccId] ?? profileCur;
              const expCur: CurrencyCode = VALID_CURRENCY_SET.has(expData.currency)
                ? expData.currency
                : profileCur;
              const expAmt = Number(expData.amount ?? 0);
              const expType: BusinessEntryType = expData.type === 'income' ? 'income' : 'expense';
              const convertedAmt = convertCurrency(expAmt, expCur, accCur, rates);
              const reversalDelta = expType === 'income' ? -convertedAmt : convertedAmt;
              deltas[linkedAccId] =
                Math.round(((deltas[linkedAccId] ?? 0) + reversalDelta) * 10000) / 10000;
            }
          }

          const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};
          for (const [accId, snap] of accSnapMap.entries()) {
            const delta = deltas[accId] ?? 0;
            if (delta === 0 && !mirrorDeletedAccIds.has(accId)) continue;
            const nextBal = Math.round((Number(snap.data()?.balance ?? 0) + delta) * 10000) / 10000;
            updatedAccountsMap[accId] = {
              balance: nextBal,
              currency: accCurMap[accId] ?? profileCur,
            };
            trx.update(snap.ref, {
              balance: nextBal,
              updatedAt: serverTimestamp(),
            });
          }

          for (const gSnap of goalSnaps) {
            if (!gSnap.exists()) continue;
            const gData = gSnap.data();
            const linkedAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';
            if (!gData.syncWithAccount || !linkedAccId || !updatedAccountsMap[linkedAccId]) continue;
            const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
              ? gData.currency
              : profileCur;
            const accInfo = updatedAccountsMap[linkedAccId];
            const nextSynced = getEffectiveGoalCurrentAmount(
              {
                currentAmount: Number(gData.currentAmount ?? 0),
                currency: goalCur,
                linkedAccountId: linkedAccId,
                syncWithAccount: true,
              },
              [{ id: linkedAccId, uid, name: '', type: 'checking', currency: accInfo.currency, balance: accInfo.balance, archived: false }],
              rates,
              profileCur
            );
            trx.update(gSnap.ref, {
              currentAmount: nextSynced,
              updatedAt: serverTimestamp(),
            });
          }

          for (const ms of mirrorSnaps) {
            if (ms.exists()) {
              trx.delete(ms.ref);
            }
          }

          for (const d of chunk) {
            trx.delete(d.ref);
          }
        });
      }
    }

    const finalBatch = writeBatch(db);
    for (const invDoc of invSnap.docs) {
      finalBatch.delete(invDoc.ref);
    }
    finalBatch.delete(doc(db, 'users', uid, 'ventures', ventureId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveInvoice(
  uid: string,
  data: { ventureId: string; clientName: string; title: string; amount: number; currency: CurrencyCode; status: 'draft' | 'sent' | 'paid' | 'overdue'; dueDate: string; issueDate: string; notes: string },
  existing?: BusinessInvoice | null
): Promise<string> {
  const id = existing ? existing.id : generateSafeId('inv');
  const path = `users/${uid}/invoices/${id}`;
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'users', uid, 'invoices', id);
    const payload = {
      uid,
      ventureId: data.ventureId,
      clientName: data.clientName.trim().slice(0, 80),
      title: data.title.trim().slice(0, 100),
      amount: Math.round(data.amount * 10000) / 10000,
      currency: VALID_CURRENCY_SET.has(data.currency) ? data.currency : 'USD',
      status: data.status,
      dueDate: data.dueDate,
      issueDate: data.issueDate,
      notes: data.notes.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    };
    if (existing) {
      batch.update(ref, payload);
    } else {
      batch.set(ref, { ...payload, createdAt: serverTimestamp() });
    }
    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteInvoice(uid: string, id: string): Promise<void> {
  const path = `users/${uid}/invoices/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', uid, 'invoices', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveBusinessExpense(
  uid: string,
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
  existing?: BusinessExpense | null,
  syncedGoalIds: string[] = []
): Promise<string> {
  const id = existing ? existing.id : generateSafeId(data.type === 'income' ? 'binc' : 'bexp');
  const path = `users/${uid}/businessExpenses/${id}`;
  const cleanAccountId = (data.accountId ?? '').trim().slice(0, 128);
  const oldAccountId = (existing?.accountId ?? '').trim().slice(0, 128);
  const entryType: BusinessEntryType = data.type === 'income' ? 'income' : 'expense';
  const entryCur: CurrencyCode = VALID_CURRENCY_SET.has(data.currency) ? data.currency : 'USD';
  const roundedAmount = Math.round(data.amount * 10000) / 10000;
  const shouldMirror = Boolean(data.mirrorToLedger && cleanAccountId);
  const mirrorTxId = `btx_${id}`.slice(0, 128);
  const mirrorCatId = entryType === 'income' ? 'cat_salary' : 'cat_food';
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));

  try {
    await runTransaction(db, async (trx) => {
      const mirrorTxRef = doc(db, 'users', uid, 'transactions', mirrorTxId);
      const mirrorCatRef = doc(db, 'users', uid, 'categories', mirrorCatId);

      // Phase 1 reads: user, existing mirror tx (to check its accountId), category, and synced goals
      const [userSnap, existingMirrorSnap, mirrorCatSnap, goalSnaps] = await Promise.all([
        trx.get(doc(db, 'users', uid)),
        trx.get(mirrorTxRef),
        shouldMirror ? trx.get(mirrorCatRef) : Promise.resolve(null),
        Promise.all(cleanSyncedIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
      ]);

      const mirrorOldAccId = existingMirrorSnap.exists()
        ? String(existingMirrorSnap.data()?.accountId ?? '').trim()
        : '';

      const touchedAccountIds = Array.from(
        new Set([cleanAccountId, oldAccountId, mirrorOldAccId].filter(Boolean))
      );

      // Phase 2 reads: all touched accounts (still strictly before any writes!)
      const accountSnaps = await Promise.all(
        touchedAccountIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))
      );

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const accountSnapMap = new Map<string, (typeof accountSnaps)[number]>();
      const accountCurMap: Record<string, CurrencyCode> = {};

      for (let i = 0; i < touchedAccountIds.length; i++) {
        const accId = touchedAccountIds[i];
        const snap = accountSnaps[i];
        if (!accId || !snap || !snap.exists()) {
          if (accId === cleanAccountId) {
            throw new Error(`Selected bank account (${accId}) no longer exists.`);
          }
          continue;
        }
        accountSnapMap.set(accId, snap);
        const rawCur = snap.data().currency as CurrencyCode;
        accountCurMap[accId] = VALID_CURRENCY_SET.has(rawCur) ? rawCur : profileCur;
      }

      const deltas: Record<string, number> = {};
      const addAccDelta = (accId: string, delta: number) => {
        if (!accId || delta === 0) return;
        deltas[accId] = Math.round(((deltas[accId] ?? 0) + delta) * 10000) / 10000;
      };

      // 1. Reverse previous entry's balance impact if editing an existing entry with an accountId
      if (existing && oldAccountId && accountSnapMap.has(oldAccountId)) {
        const oldAccCur = accountCurMap[oldAccountId] ?? profileCur;
        const oldEntryCur: CurrencyCode = VALID_CURRENCY_SET.has(existing.currency)
          ? existing.currency
          : profileCur;
        const oldConverted = convertCurrency(existing.amount, oldEntryCur, oldAccCur, rates);
        const oldType: BusinessEntryType = existing.type === 'income' ? 'income' : 'expense';
        addAccDelta(oldAccountId, oldType === 'income' ? -oldConverted : oldConverted);
      }

      // 2. Apply new entry's balance impact if a bank account is linked
      if (cleanAccountId && accountSnapMap.has(cleanAccountId)) {
        const newAccCur = accountCurMap[cleanAccountId] ?? profileCur;
        const newConverted = convertCurrency(roundedAmount, entryCur, newAccCur, rates);
        addAccDelta(cleanAccountId, entryType === 'income' ? newConverted : -newConverted);
      }

      // Must touch updatedAt on any account referenced by a transaction write/delete (per Firestore rules)
      const mustTouchForTx = new Set<string>();
      if (shouldMirror) {
        mustTouchForTx.add(cleanAccountId);
      }
      if (existingMirrorSnap.exists() && mirrorOldAccId) {
        mustTouchForTx.add(mirrorOldAccId);
      }

      // 3. Apply atomic balance / timestamp updates to touched accounts
      const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};
      for (const [accId, snap] of accountSnapMap.entries()) {
        const delta = deltas[accId] ?? 0;
        if (delta === 0 && !mustTouchForTx.has(accId)) continue;
        const currentBal = Number(snap.data()?.balance ?? 0);
        const nextBal = Math.round((currentBal + delta) * 10000) / 10000;
        updatedAccountsMap[accId] = {
          balance: nextBal,
          currency: accountCurMap[accId] ?? profileCur,
        };
        trx.update(snap.ref, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Sync linked goals whose account changed
      for (const gSnap of goalSnaps) {
        if (!gSnap.exists()) continue;
        const gData = gSnap.data();
        const linkedAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';
        if (!gData.syncWithAccount || !linkedAccId || !updatedAccountsMap[linkedAccId]) continue;
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const accInfo = updatedAccountsMap[linkedAccId];
        const nextSynced = getEffectiveGoalCurrentAmount(
          {
            currentAmount: Number(gData.currentAmount ?? 0),
            currency: goalCur,
            linkedAccountId: linkedAccId,
            syncWithAccount: true,
          },
          [{ id: linkedAccId, uid, name: '', type: 'checking', currency: accInfo.currency, balance: accInfo.balance, archived: false }],
          rates,
          profileCur
        );
        trx.update(gSnap.ref, {
          currentAmount: nextSynced,
          updatedAt: serverTimestamp(),
        });
      }

      // 5. Mirror to or clean up deterministic main-ledger transaction (btx_${id})
      if (shouldMirror) {
        if (mirrorCatSnap && !mirrorCatSnap.exists()) {
          const defCat = DEFAULT_CATEGORIES.find((c) => c.id === mirrorCatId);
          trx.set(mirrorCatRef, {
            uid,
            name: defCat?.name ?? (entryType === 'income' ? 'Salary' : 'Food & Dining'),
            type: entryType,
            color: defCat?.color ?? (entryType === 'income' ? '#34D399' : '#38BDF8'),
            isDefault: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const mirrorPayload = {
          uid,
          type: entryType,
          amount: roundedAmount,
          currency: entryCur,
          categoryId: mirrorCatId,
          accountId: cleanAccountId,
          toAccountId: '',
          recurringId: '',
          loanId: '',
          goalId: '',
          businessEntryId: id,
          date: data.date,
          merchant: (data.name.trim() || 'Business Entry').slice(0, 100),
          notes: data.notes.trim().slice(0, 500),
          updatedAt: serverTimestamp(),
        };
        if (existingMirrorSnap.exists()) {
          trx.update(mirrorTxRef, mirrorPayload);
        } else {
          trx.set(mirrorTxRef, {
            ...mirrorPayload,
            createdAt: serverTimestamp(),
          });
        }
      } else if (existingMirrorSnap.exists()) {
        trx.delete(mirrorTxRef);
      }

      // 6. Write the businessExpense document
      const ref = doc(db, 'users', uid, 'businessExpenses', id);
      const payload = {
        uid,
        ventureId: data.ventureId || '',
        type: entryType,
        accountId: cleanAccountId,
        name: data.name.trim().slice(0, 80),
        amount: roundedAmount,
        currency: entryCur,
        category: data.category,
        date: data.date,
        taxDeductible: Boolean(data.taxDeductible),
        mirrorToLedger: shouldMirror,
        notes: data.notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      };
      if (existing) {
        trx.update(ref, payload);
      } else {
        trx.set(ref, { ...payload, createdAt: serverTimestamp() });
      }
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteBusinessExpense(
  uid: string,
  id: string,
  syncedGoalIds: string[] = []
): Promise<void> {
  const path = `users/${uid}/businessExpenses/${id}`;
  const mirrorTxId = `btx_${id}`.slice(0, 128);
  const cleanSyncedIds = Array.from(new Set(syncedGoalIds.filter(Boolean)));

  try {
    await runTransaction(db, async (trx) => {
      const expRef = doc(db, 'users', uid, 'businessExpenses', id);
      const mirrorTxRef = doc(db, 'users', uid, 'transactions', mirrorTxId);
      const userRef = doc(db, 'users', uid);

      const [userSnap, expSnap, mirrorSnap, goalSnaps] = await Promise.all([
        trx.get(userRef),
        trx.get(expRef),
        trx.get(mirrorTxRef),
        Promise.all(cleanSyncedIds.map((gId) => trx.get(doc(db, 'users', uid, 'goals', gId)))),
      ]);
      if (!expSnap.exists()) {
        return;
      }

      const expData = expSnap.data();
      const linkedAccId =
        typeof expData.accountId === 'string' ? expData.accountId.trim() : '';
      const mirrorAccId = mirrorSnap.exists()
        ? String(mirrorSnap.data()?.accountId ?? '').trim()
        : '';

      const touchedAccIds = Array.from(new Set([linkedAccId, mirrorAccId].filter(Boolean)));
      const accSnaps = await Promise.all(
        touchedAccIds.map((accId) => trx.get(doc(db, 'users', uid, 'accounts', accId)))
      );

      const userData = userSnap.exists() ? userSnap.data() : {};
      const profileCur: CurrencyCode = VALID_CURRENCY_SET.has(userData?.currency)
        ? userData.currency
        : 'USD';
      const rates = resolveExchangeRates(userData?.exchangeRates);

      const updatedAccountsMap: Record<string, { balance: number; currency: CurrencyCode }> = {};

      for (let i = 0; i < touchedAccIds.length; i++) {
        const accId = touchedAccIds[i];
        const accSnap = accSnaps[i];
        if (!accId || !accSnap || !accSnap.exists()) continue;

        const accData = accSnap.data();
        const accCur: CurrencyCode = VALID_CURRENCY_SET.has(accData.currency)
          ? accData.currency
          : profileCur;

        let reversalDelta = 0;
        if (accId === linkedAccId) {
          const expCur: CurrencyCode = VALID_CURRENCY_SET.has(expData.currency)
            ? expData.currency
            : profileCur;
          const expAmt = Number(expData.amount ?? 0);
          const expType: BusinessEntryType = expData.type === 'income' ? 'income' : 'expense';
          const convertedAmt = convertCurrency(expAmt, expCur, accCur, rates);
          reversalDelta = expType === 'income' ? -convertedAmt : convertedAmt;
        }

        const nextBal =
          Math.round((Number(accData.balance ?? 0) + reversalDelta) * 10000) / 10000;

        updatedAccountsMap[accId] = { balance: nextBal, currency: accCur };
        trx.update(accSnap.ref, {
          balance: nextBal,
          updatedAt: serverTimestamp(),
        });
      }

      for (const gSnap of goalSnaps) {
        if (!gSnap.exists()) continue;
        const gData = gSnap.data();
        const linkedGoalAccId = typeof gData.linkedAccountId === 'string' ? gData.linkedAccountId : '';
        if (!gData.syncWithAccount || !linkedGoalAccId || !updatedAccountsMap[linkedGoalAccId]) continue;
        const goalCur: CurrencyCode = VALID_CURRENCY_SET.has(gData.currency)
          ? gData.currency
          : profileCur;
        const accInfo = updatedAccountsMap[linkedGoalAccId];
        const nextSynced = getEffectiveGoalCurrentAmount(
          {
            currentAmount: Number(gData.currentAmount ?? 0),
            currency: goalCur,
            linkedAccountId: linkedGoalAccId,
            syncWithAccount: true,
          },
          [{ id: linkedGoalAccId, uid, name: '', type: 'checking', currency: accInfo.currency, balance: accInfo.balance, archived: false }],
          rates,
          profileCur
        );
        trx.update(gSnap.ref, {
          currentAmount: nextSynced,
          updatedAt: serverTimestamp(),
        });
      }

      if (mirrorSnap.exists()) {
        trx.delete(mirrorTxRef);
      }
      trx.delete(expRef);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

