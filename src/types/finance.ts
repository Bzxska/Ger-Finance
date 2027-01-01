export type CurrencyCode = 'USD' | 'MNT' | 'EUR' | 'CNY';

export type LanguageCode = 'en' | 'mn';

export type ThemeMode = 'dark' | 'light' | 'glass';

export type BankCode =
  | 'khan'
  | 'tdb'
  | 'golomt'
  | 'xac'
  | 'state'
  | 'mbank'
  | 'bogd'
  | 'capitron'
  | 'arig'
  | 'transbank'
  | 'other'
  | 'none';

export interface BankMeta {
  code: BankCode;
  nameEn: string;
  nameMn: string;
  color: string;
}

export const BANK_COLORS: Record<BankCode, string> = {
  khan: '#10B981',
  tdb: '#0EA5E9',
  golomt: '#3B82F6',
  xac: '#F59E0B',
  state: '#6366F1',
  mbank: '#14B8A6',
  bogd: '#8B5CF6',
  capitron: '#F97316',
  arig: '#F43F5E',
  transbank: '#64748B',
  other: '#94A3B8',
  none: '#64748B',
};

export const BANK_OPTIONS: BankMeta[] = [
  { code: 'khan', nameEn: 'Khan Bank', nameMn: 'Хаан Банк', color: BANK_COLORS.khan },
  {
    code: 'tdb',
    nameEn: 'Trade and Development Bank (TDB)',
    nameMn: 'Худалдаа хөгжлийн банк (ХХБ)',
    color: BANK_COLORS.tdb,
  },
  { code: 'golomt', nameEn: 'Golomt Bank', nameMn: 'Голомт Банк', color: BANK_COLORS.golomt },
  { code: 'xac', nameEn: 'XacBank', nameMn: 'ХасБанк', color: BANK_COLORS.xac },
  { code: 'state', nameEn: 'State Bank', nameMn: 'Төрийн Банк', color: BANK_COLORS.state },
  { code: 'mbank', nameEn: 'M Bank', nameMn: 'М Банк', color: BANK_COLORS.mbank },
  { code: 'bogd', nameEn: 'Bogd Bank', nameMn: 'Богд Банк', color: BANK_COLORS.bogd },
  { code: 'capitron', nameEn: 'Capitron Bank', nameMn: 'Капитрон Банк', color: BANK_COLORS.capitron },
  { code: 'arig', nameEn: 'Arig Bank', nameMn: 'Ариг Банк', color: BANK_COLORS.arig },
  {
    code: 'transbank',
    nameEn: 'TransBank',
    nameMn: 'Тээвэр хөгжлийн банк',
    color: BANK_COLORS.transbank,
  },
];

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  nameEn: string;
  nameMn: string;
  decimals: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'USD', symbol: '$', nameEn: 'US Dollar', nameMn: 'Америк доллар', decimals: 2 },
  { code: 'MNT', symbol: '₮', nameEn: 'Mongolian Tugrik', nameMn: 'Монгол төгрөг', decimals: 0 },
  { code: 'EUR', symbol: '€', nameEn: 'Euro', nameMn: 'Евро', decimals: 2 },
  { code: 'CNY', symbol: '¥', nameEn: 'Chinese Yuan', nameMn: 'Хятад юань', decimals: 2 },
];

export type AccountType = 'checking' | 'savings' | 'virtual_card' | 'credit' | 'cash' | 'investment';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  virtual_card: 'Virtual Card',
  credit: 'Credit Card',
  cash: 'Cash',
  investment: 'Investment',
};

export type CategoryType = 'income' | 'expense';
export type TransactionType = 'expense' | 'income' | 'transfer';
export type ViewTab =
  | 'today'
  | 'calendar'
  | 'tasks'
  | 'notes'
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'subscriptions'
  | 'recurring_income'
  | 'goals'
  | 'loans'
  | 'accounts'
  | 'business';

export interface BusinessVenture {
  id: string;
  uid: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'completed';
  currency: CurrencyCode;
  targetRevenue: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface BusinessInvoice {
  id: string;
  uid: string;
  ventureId: string;
  clientName: string;
  title: string;
  amount: number;
  currency: CurrencyCode;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  dueDate: string;
  issueDate: string;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type BusinessEntryType = 'income' | 'expense';

export type BusinessCategory =
  | 'sales'
  | 'services'
  | 'consulting'
  | 'digital'
  | 'retainer'
  | 'software'
  | 'marketing'
  | 'supplies'
  | 'contractors'
  | 'other';

export interface BusinessExpense {
  id: string;
  uid: string;
  ventureId: string;
  type?: BusinessEntryType;
  accountId?: string;
  mirrorToLedger?: boolean;
  name: string;
  amount: number;
  currency: CurrencyCode;
  category: BusinessCategory;
  date: string;
  taxDeductible: boolean;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type ExchangeRatesMap = Record<CurrencyCode, number>;

export const DEFAULT_USD_EXCHANGE_RATES: ExchangeRatesMap = {
  USD: 1,
  MNT: 3400,
  EUR: 0.92,
  CNY: 7.25,
};

export interface UserProfile {
  uid: string;
  currency: CurrencyCode;
  language: LanguageCode;
  theme?: ThemeMode;
  paydayDay?: number; // 1..28
  exchangeRates?: ExchangeRatesMap;
  initialized: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Account {
  id: string;
  uid: string;
  name: string;
  type: AccountType;
  currency?: CurrencyCode;
  bankName?: BankCode;
  customBankName?: string;
  accountNumber?: string;
  balance: number;
  archived: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Category {
  id: string;
  uid: string;
  name: string;
  type: CategoryType;
  color: string;
  isDefault: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type RecurringKind = 'expense' | 'income';
export type RecurringGroup = 'income' | 'subscriptions' | 'memberships' | 'housing_utilities';
export type RecurringFrequency = 'monthly' | 'weekly';
export type RecurringSubtype =
  | 'general'
  | 'rent'
  | 'electricity'
  | 'water'
  | 'internet'
  | 'phone'
  | 'fitness'
  | 'software'
  | 'salary'
  | 'business'
  | 'freelance'
  | 'rental'
  | 'allowance';
export type PeriodMode = 'weekly' | 'monthly';
export type DashboardPeriodMode = 'weekly' | 'monthly' | 'yearly' | 'all';

export interface RecurringUtilityPreset {
  subtype: RecurringSubtype;
  kind?: RecurringKind;
  group: RecurringGroup;
  defaultNameEn: string;
  defaultNameMn: string;
  defaultCategoryId: string;
}

export const RECURRING_PRESETS: RecurringUtilityPreset[] = [
  {
    subtype: 'rent',
    kind: 'expense',
    group: 'housing_utilities',
    defaultNameEn: 'Rent',
    defaultNameMn: 'Байрны түрээс',
    defaultCategoryId: 'cat_housing',
  },
  {
    subtype: 'electricity',
    kind: 'expense',
    group: 'housing_utilities',
    defaultNameEn: 'Electricity Bill',
    defaultNameMn: 'Цахилгааны төлбөр',
    defaultCategoryId: 'cat_utilities',
  },
  {
    subtype: 'water',
    kind: 'expense',
    group: 'housing_utilities',
    defaultNameEn: 'Water Bill',
    defaultNameMn: 'Усны төлбөр',
    defaultCategoryId: 'cat_utilities',
  },
  {
    subtype: 'internet',
    kind: 'expense',
    group: 'housing_utilities',
    defaultNameEn: 'Internet Bill',
    defaultNameMn: 'Интернэтийн төлбөр',
    defaultCategoryId: 'cat_utilities',
  },
  {
    subtype: 'phone',
    kind: 'expense',
    group: 'housing_utilities',
    defaultNameEn: 'Phone Bill',
    defaultNameMn: 'Утасны төлбөр',
    defaultCategoryId: 'cat_utilities',
  },
  {
    subtype: 'fitness',
    kind: 'expense',
    group: 'memberships',
    defaultNameEn: 'Gym Membership',
    defaultNameMn: 'Фитнесийн гишүүнчлэл',
    defaultCategoryId: 'cat_healthcare',
  },
  {
    subtype: 'software',
    kind: 'expense',
    group: 'subscriptions',
    defaultNameEn: 'Cloud & Software',
    defaultNameMn: 'Програм ба Үүлэн үйлчилгээ',
    defaultCategoryId: 'cat_utilities',
  },
];

export const RECURRING_INCOME_PRESETS: RecurringUtilityPreset[] = [
  {
    subtype: 'salary',
    kind: 'income',
    group: 'income',
    defaultNameEn: 'Monthly Salary',
    defaultNameMn: 'Сарын цалин',
    defaultCategoryId: 'cat_salary',
  },
  {
    subtype: 'business',
    kind: 'income',
    group: 'income',
    defaultNameEn: 'Business Income',
    defaultNameMn: 'Бизнесийн орлого',
    defaultCategoryId: 'cat_freelance',
  },
  {
    subtype: 'freelance',
    kind: 'income',
    group: 'income',
    defaultNameEn: 'Freelance Retainer',
    defaultNameMn: 'Тогтмол гэрээт орлого',
    defaultCategoryId: 'cat_freelance',
  },
  {
    subtype: 'rental',
    kind: 'income',
    group: 'income',
    defaultNameEn: 'Rental Income',
    defaultNameMn: 'Түрээсийн орлого',
    defaultCategoryId: 'cat_investments',
  },
  {
    subtype: 'allowance',
    kind: 'income',
    group: 'income',
    defaultNameEn: 'Stipend / Allowance',
    defaultNameMn: 'Тэтгэлэг / Нэмэгдэл',
    defaultCategoryId: 'cat_salary',
  },
];

export interface Transaction {
  id: string;
  uid: string;
  type: TransactionType;
  amount: number;
  currency?: CurrencyCode;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  recurringId?: string;
  loanId?: string;
  goalId?: string;
  businessEntryId?: string;
  date: string; // YYYY-MM-DD
  merchant: string;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Budget {
  id: string;
  uid: string;
  categoryId: string;
  limit: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Subscription {
  id: string;
  uid: string;
  name: string;
  kind?: RecurringKind; // default 'expense'; 'income' for recurring salary/retainers
  group?: RecurringGroup;
  frequency?: RecurringFrequency;
  subtype?: RecurringSubtype;
  amount: number;
  currency?: CurrencyCode;
  billingDay: number; // 1..31
  billingDayOfWeek?: number; // 1 (Mon) .. 7 (Sun)
  remindDaysBefore: number; // 0..14
  categoryId: string;
  accountId: string;
  active: boolean;
  totalMonths?: number; // 0 or undefined = ongoing, 1..120 = fixed monthly cycles
  autoPay?: boolean; // default true: automatically log transaction on scheduled date
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface SubscriptionInput {
  name: string;
  kind?: RecurringKind;
  group: RecurringGroup;
  frequency: RecurringFrequency;
  subtype: RecurringSubtype;
  amount: number;
  currency?: CurrencyCode;
  billingDay: number;
  billingDayOfWeek: number;
  remindDaysBefore: number;
  categoryId: string;
  accountId: string;
  active: boolean;
  totalMonths?: number;
  autoPay?: boolean;
  notes: string;
}

export type GoalCategory = 'emergency' | 'housing' | 'travel' | 'education' | 'general';

export interface Goal {
  id: string;
  uid: string;
  name: string;
  category?: GoalCategory;
  targetAmount: number;
  currentAmount: number;
  currency: CurrencyCode;
  targetDate: string; // YYYY-MM-DD or ''
  linkedAccountId: string;
  syncWithAccount?: boolean;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface GoalInput {
  name: string;
  category: GoalCategory;
  targetAmount: number;
  currentAmount: number;
  currency: CurrencyCode;
  targetDate: string;
  linkedAccountId: string;
  syncWithAccount?: boolean;
  notes: string;
}

export type LoanType = 'mortgage' | 'auto' | 'personal' | 'installment';

export interface Loan {
  id: string;
  uid: string;
  name: string;
  loanType: LoanType;
  principalAmount: number;
  remainingBalance: number;
  interestRate: number; // Annual percentage e.g. 8
  monthlyPayment: number;
  dueDay: number; // 1..31
  currency: CurrencyCode;
  linkedAccountId: string;
  autoPay?: boolean;
  notes: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface LoanInput {
  name: string;
  loanType: LoanType;
  principalAmount: number;
  remainingBalance: number;
  interestRate: number;
  monthlyPayment: number;
  dueDay: number;
  currency: CurrencyCode;
  linkedAccountId: string;
  autoPay?: boolean;
  notes: string;
}

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  currency?: CurrencyCode;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  recurringId?: string;
  loanId?: string;
  goalId?: string;
  businessEntryId?: string;
  date: string;
  merchant: string;
  notes: string;
  inlineCategoryName?: string;
  inlineCategoryColor?: string;
}

export type DateMatchMode = 'on' | 'from';
export type VentureDeleteMode = 'reassign' | 'delete_entries';

export interface GoalContributionOptions {
  mode?: 'transfer' | 'expense' | 'adjust';
  sourceAccountId?: string;
  categoryId?: string;
  dateISO?: string;
  notes?: string;
}

export interface TransactionFilters {
  search: string;
  type: 'all' | TransactionType;
  categoryId: string;
  accountId: string;
  startDate: string;
  endDate: string;
  dateMatchMode?: DateMatchMode;
  periodStartISO?: string;
  periodEndISO?: string;
}

export interface DefaultCategorySeed {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  { id: 'cat_salary', name: 'Salary', type: 'income', color: '#38BDF8' },
  { id: 'cat_freelance', name: 'Freelance', type: 'income', color: '#34D399' },
  { id: 'cat_investments', name: 'Investments', type: 'income', color: '#818CF8' },
  { id: 'cat_housing', name: 'Housing', type: 'expense', color: '#E2E8F0' },
  { id: 'cat_food', name: 'Food & Dining', type: 'expense', color: '#38BDF8' },
  { id: 'cat_transport', name: 'Transport', type: 'expense', color: '#94A3B8' },
  { id: 'cat_utilities', name: 'Utilities', type: 'expense', color: '#64748B' },
  { id: 'cat_entertainment', name: 'Entertainment', type: 'expense', color: '#A78BFA' },
  { id: 'cat_shopping', name: 'Shopping', type: 'expense', color: '#FBBF24' },
  { id: 'cat_healthcare', name: 'Healthcare', type: 'expense', color: '#34D399' },
];

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface BackupPayload {
  version: 1 | 2 | 3 | 4;
  exportedAt: string;
  currency: CurrencyCode;
  language?: LanguageCode;
  theme?: ThemeMode;
  paydayDay?: number;
  exchangeRates?: ExchangeRatesMap;
  accounts: Array<{
    id: string;
    name: string;
    type: AccountType;
    currency?: CurrencyCode;
    bankName?: BankCode;
    customBankName?: string;
    accountNumber?: string;
    balance: number;
    archived: boolean;
  }>;
  categories: Array<{
    id: string;
    name: string;
    type: CategoryType;
    color: string;
    isDefault: boolean;
  }>;
  transactions: Array<{
    id: string;
    type: TransactionType;
    amount: number;
    currency?: CurrencyCode;
    categoryId: string;
    accountId: string;
    toAccountId: string;
    recurringId?: string;
    loanId?: string;
    goalId?: string;
    businessEntryId?: string;
    date: string;
    merchant: string;
    notes: string;
  }>;
  budgets: Array<{
    id: string;
    categoryId: string;
    limit: number;
  }>;
  subscriptions?: Array<{
    id: string;
    name: string;
    kind?: RecurringKind;
    group?: RecurringGroup;
    frequency?: RecurringFrequency;
    subtype?: RecurringSubtype;
    amount: number;
    currency?: CurrencyCode;
    billingDay: number;
    billingDayOfWeek?: number;
    remindDaysBefore: number;
    categoryId: string;
    accountId: string;
    active: boolean;
    totalMonths?: number;
    autoPay?: boolean;
    notes: string;
  }>;
  goals?: Array<{
    id: string;
    name: string;
    category?: GoalCategory;
    targetAmount: number;
    currentAmount: number;
    currency: CurrencyCode;
    targetDate: string;
    linkedAccountId: string;
    syncWithAccount?: boolean;
    notes: string;
  }>;
  loans?: Array<{
    id: string;
    name: string;
    loanType: LoanType;
    principalAmount: number;
    remainingBalance: number;
    interestRate: number;
    monthlyPayment: number;
    dueDay: number;
    currency: CurrencyCode;
    linkedAccountId: string;
    autoPay?: boolean;
    notes: string;
  }>;
  ventures?: Array<{
    id: string;
    name: string;
    description: string;
    status: 'active' | 'paused' | 'completed';
    currency: CurrencyCode;
    targetRevenue: number;
  }>;
  invoices?: Array<{
    id: string;
    ventureId: string;
    clientName: string;
    title: string;
    amount: number;
    currency: CurrencyCode;
    status: 'draft' | 'sent' | 'paid' | 'overdue';
    dueDate: string;
    issueDate: string;
    notes: string;
  }>;
  businessExpenses?: Array<{
    id: string;
    ventureId: string;
    type?: BusinessEntryType;
    accountId?: string;
    mirrorToLedger?: boolean;
    name: string;
    amount: number;
    currency: CurrencyCode;
    category: BusinessCategory;
    date: string;
    taxDeductible: boolean;
    notes: string;
  }>;
  plannerEvents?: Array<{
    id: string;
    title: string;
    date: string;
    endDate: string;
    startTime: string;
    endTime: string;
    allDay: boolean;
    calendar: 'personal' | 'work' | 'focus' | 'health' | 'finance' | 'social';
    repeat: 'none' | 'daily' | 'weekly' | 'monthly';
    location: string;
    notes: string;
    linkedNoteId: string;
    linkedTaskId: string;
    completed: boolean;
  }>;
  plannerTasks?: Array<{
    id: string;
    title: string;
    description: string;
    status: 'todo' | 'in_progress' | 'done';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    dueDate: string;
    dueTime: string;
    project: string;
    tags: string[];
    checklist: Array<{ id: string; text: string; done: boolean }>;
    linkedNoteId: string;
    order: number;
  }>;
  plannerNotes?: Array<{
    id: string;
    title: string;
    icon: string;
    folder: 'general' | 'projects' | 'meetings' | 'journal' | 'finance' | 'wiki';
    parentId: string;
    pinned: boolean;
    archived: boolean;
    tags: string[];
    linkedDate: string;
    blocks: Array<{
      id: string;
      type:
        | 'paragraph'
        | 'h1'
        | 'h2'
        | 'h3'
        | 'todo'
        | 'bullet'
        | 'numbered'
        | 'callout'
        | 'quote'
        | 'code'
        | 'divider';
      content: string;
      checked?: boolean;
    }>;
  }>;
  plannerHabits?: Array<{
    id: string;
    title: string;
    color: string;
    targetDaysPerWeek: number;
    completedDates: string[];
    archived: boolean;
    order: number;
  }>;
}
