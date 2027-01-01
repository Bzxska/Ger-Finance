import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Account,
  AccountType,
  BackupPayload,
  BANK_COLORS,
  BANK_OPTIONS,
  BankCode,
  Budget,
  BusinessExpense,
  BusinessInvoice,
  BusinessVenture,
  CURRENCIES,
  Category,
  CategoryType,
  CurrencyCode,
  DEFAULT_USD_EXCHANGE_RATES,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  Subscription,
  ThemeMode,
  Transaction,
} from '../types/finance';
import { PlannerEvent, PlannerHabit, PlannerNote, PlannerTask } from '../types/planner';
import {
  computeAccountRecurringCommitments,
  formatCurrency,
  formatNumberInput,
  getCurrencyMeta,
  maskAccountNumber,
} from '../utils/finance';
import {
  getTranslations,
  localizeAccountType,
  localizeBankName,
  localizeCategoryName,
  localizeCurrencyName,
} from '../utils/i18n';
import {
  ValidationErrors,
  validateAccountInput,
  validateCategoryInput,
  validateExchangeRatesInput,
} from '../utils/validation';
import {
  createBackupJSON,
  parseAndValidateBackupJSON,
  transactionsToCSV,
} from '../utils/export';
import { FxSyncMeta } from '../services/fxService';

interface AccountsSettingsViewProps {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  subscriptions: Subscription[];
  goals: Goal[];
  loans: Loan[];
  ventures?: BusinessVenture[];
  invoices?: BusinessInvoice[];
  businessExpenses?: BusinessExpense[];
  plannerEvents?: PlannerEvent[];
  plannerTasks?: PlannerTask[];
  plannerNotes?: PlannerNote[];
  plannerHabits?: PlannerHabit[];
  currency: CurrencyCode;
  language: LanguageCode;
  theme: ThemeMode;
  paydayDay: number;
  exchangeRates: ExchangeRatesMap;
  fxAutoSync: boolean;
  fxSyncing: boolean;
  fxSyncMeta: FxSyncMeta | null;
  userDisplayName: string;
  userEmail: string;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onChangeLanguage: (language: LanguageCode) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangePaydayDay: (day: number) => Promise<void>;
  onSaveExchangeRates: (
    rates: ExchangeRatesMap,
    options?: { pauseAutoSync?: boolean }
  ) => Promise<void>;
  onSyncLiveRates: () => Promise<void>;
  onToggleFxAutoSync: (enabled: boolean) => Promise<void>;
  onSaveAccount: (
    data: {
      name: string;
      type: AccountType;
      currency?: CurrencyCode;
      bankName?: BankCode;
      customBankName?: string;
      accountNumber?: string;
      balance: number;
    },
    existing?: Account | null
  ) => Promise<void>;
  onToggleArchiveAccount: (account: Account) => Promise<void>;
  onQuickTopUpAccount?: (account: Account, suggestedAmount: number) => void;
  onCreateCategory: (data: {
    name: string;
    type: CategoryType;
    color: string;
  }) => Promise<void>;
  onUpdateCategory?: (
    categoryId: string,
    data: { name: string; type: CategoryType; color: string }
  ) => Promise<void>;
  onDeleteCategory?: (categoryId: string, replacementCategoryId: string) => Promise<void>;
  onRequestImportBackup: (payload: BackupPayload) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const COLOR_PRESETS = [
  '#38BDF8',
  '#34D399',
  '#E2E8F0',
  '#818CF8',
  '#A78BFA',
  '#FBBF24',
  '#F87171',
  '#94A3B8',
];

const ACCOUNT_TYPES: AccountType[] = [
  'checking',
  'savings',
  'virtual_card',
  'credit',
  'cash',
  'investment',
];

function downloadBlob(filename: string, content: string, mimeType: string) {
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

export function AccountsSettingsView({
  accounts,
  categories,
  transactions,
  budgets,
  subscriptions,
  goals,
  loans,
  ventures = [],
  invoices = [],
  businessExpenses = [],
  plannerEvents = [],
  plannerTasks = [],
  plannerNotes = [],
  plannerHabits = [],
  currency,
  language,
  theme,
  paydayDay,
  exchangeRates,
  fxAutoSync,
  fxSyncing,
  fxSyncMeta,
  userDisplayName,
  userEmail,
  onChangeCurrency,
  onChangeLanguage,
  onChangeTheme,
  onChangePaydayDay,
  onSaveExchangeRates,
  onSyncLiveRates,
  onToggleFxAutoSync,
  onSaveAccount,
  onToggleArchiveAccount,
  onQuickTopUpAccount,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onRequestImportBackup,
  onNotify,
}: AccountsSettingsViewProps) {
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('checking');
  const [accCurrency, setAccCurrency] = useState<CurrencyCode>(currency);
  const [accBank, setAccBank] = useState<BankCode>('khan');
  const [accCustomBankName, setAccCustomBankName] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [accBalanceRaw, setAccBalanceRaw] = useState('0');
  const [accErrors, setAccErrors] = useState<ValidationErrors>({});
  const [savingAcc, setSavingAcc] = useState(false);

  const [revealedAccIds, setRevealedAccIds] = useState<Set<string>>(() => new Set());
  const [copiedAccId, setCopiedAccId] = useState<string | null>(null);

  const [ratesRaw, setRatesRaw] = useState<Record<CurrencyCode, string>>({
    USD: '1',
    MNT: formatNumberInput(exchangeRates.MNT),
    EUR: formatNumberInput(exchangeRates.EUR),
    CNY: formatNumberInput(exchangeRates.CNY),
  });
  const [ratesErrors, setRatesErrors] = useState<ValidationErrors>({});
  const [savingRates, setSavingRates] = useState(false);

  useEffect(() => {
    setRatesRaw({
      USD: '1',
      MNT: formatNumberInput(exchangeRates.MNT),
      EUR: formatNumberInput(exchangeRates.EUR),
      CNY: formatNumberInput(exchangeRates.CNY),
    });
  }, [exchangeRates]);

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<CategoryType>('expense');
  const [catColor, setCatColor] = useState('#38BDF8');
  const [catErrors, setCatErrors] = useState<ValidationErrors>({});
  const [savingCat, setSavingCat] = useState(false);

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [replacementCatId, setReplacementCatId] = useState('');
  const [deletingCatBusy, setDeletingCatBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const tAll = getTranslations(language);
  const t = tAll.accounts;

  const activeAccounts = accounts.filter((a) => !a.archived);
  const archivedAccounts = accounts.filter((a) => a.archived);
  const accCurrencyMeta = getCurrencyMeta(accCurrency);
  const recurringCommitments = computeAccountRecurringCommitments(
    accounts,
    subscriptions,
    transactions,
    currency,
    exchangeRates
  );

  const toggleRevealAccount = (accId: string) => {
    setRevealedAccIds((prev) => {
      const next = new Set(prev);
      if (next.has(accId)) next.delete(accId);
      else next.add(accId);
      return next;
    });
  };

  const handleCopyAccountNumber = async (acc: Account) => {
    const rawNum = (acc.accountNumber ?? '').trim();
    if (!rawNum) return;
    try {
      await navigator.clipboard.writeText(rawNum);
    } catch {
      // ignore clipboard fallback
    }
    setCopiedAccId(acc.id);
    onNotify('success', t.accountNumberCopied, `${acc.name} · ${rawNum}`);
    window.setTimeout(() => {
      setCopiedAccId((prev) => (prev === acc.id ? null : prev));
    }, 1800);
  };

  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccName('');
    setAccType('checking');
    setAccCurrency(currency);
    setAccBank('khan');
    setAccCustomBankName('');
    setAccNumber('');
    setAccBalanceRaw('0');
    setAccErrors({});
    setAccountModalOpen(true);
  };

  const openCreateMongolianBankAccount = () => {
    setEditingAccount(null);
    setAccName('');
    setAccType('checking');
    setAccCurrency('MNT');
    setAccBank('khan');
    setAccCustomBankName('');
    setAccNumber('');
    setAccBalanceRaw('0');
    setAccErrors({});
    setAccountModalOpen(true);
  };

  const openEditAccount = (account: Account) => {
    setEditingAccount(account);
    setAccName(account.name);
    setAccType(account.type);
    setAccCurrency(account.currency ?? currency);
    setAccBank(account.bankName && account.bankName !== 'none' ? account.bankName : 'khan');
    setAccCustomBankName(account.customBankName ?? '');
    setAccNumber(account.accountNumber ?? '');
    setAccBalanceRaw(formatNumberInput(account.balance, { allowNegative: true }));
    setAccErrors({});
    setAccountModalOpen(true);
  };

  const handleAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateAccountInput(
      {
        name: accName,
        type: accType,
        currency: accCurrency,
        bankName: accBank,
        customBankName: accCustomBankName,
        accountNumber: accNumber,
        balanceRaw: accBalanceRaw,
        isCreate: !editingAccount,
      },
      language
    );
    if (!res.valid) {
      setAccErrors(res.errors);
      return;
    }
    setSavingAcc(true);
    try {
      await onSaveAccount(
        {
          name: accName.trim(),
          type: accType,
          currency: accCurrency,
          bankName: accBank,
          customBankName: res.cleanCustomBankName,
          accountNumber: res.cleanAccountNumber,
          balance: res.parsedBalance,
        },
        editingAccount
      );
      setAccountModalOpen(false);
    } finally {
      setSavingAcc(false);
    }
  };

  const handleRatesSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateExchangeRatesInput(ratesRaw, language);
    if (!res.valid) {
      setRatesErrors(res.errors);
      return;
    }
    setRatesErrors({});
    setSavingRates(true);
    try {
      await onSaveExchangeRates(res.parsedRates, { pauseAutoSync: true });
    } finally {
      setSavingRates(false);
    }
  };

  const handleResetRates = async () => {
    setRatesErrors({});
    setSavingRates(true);
    try {
      await onSaveExchangeRates(
        { ...DEFAULT_USD_EXCHANGE_RATES },
        { pauseAutoSync: true }
      );
    } finally {
      setSavingRates(false);
    }
  };

  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setCatName('');
    setCatType('expense');
    setCatColor('#38BDF8');
    setCatErrors({});
    setCatModalOpen(true);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(localizeCategoryName(cat, language));
    setCatType(cat.type);
    setCatColor(cat.color);
    setCatErrors({});
    setCatModalOpen(true);
  };

  const openDeleteCategoryModal = (cat: Category) => {
    const candidates = categories
      .filter((c) => c.id !== cat.id)
      .sort((a, b) => {
        if (a.type === cat.type && b.type !== cat.type) return -1;
        if (a.type !== cat.type && b.type === cat.type) return 1;
        return 0;
      });
    setDeletingCategory(cat);
    setReplacementCatId(candidates[0]?.id ?? '');
  };

  const handleCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateCategoryInput({ name: catName, color: catColor }, language);
    if (!res.valid) {
      setCatErrors(res.errors);
      return;
    }
    setSavingCat(true);
    try {
      if (editingCategory && onUpdateCategory) {
        await onUpdateCategory(editingCategory.id, {
          name: catName.trim(),
          type: catType,
          color: catColor,
        });
      } else {
        await onCreateCategory({ name: catName.trim(), type: catType, color: catColor });
      }
      setCatModalOpen(false);
      setEditingCategory(null);
      setCatName('');
    } finally {
      setSavingCat(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategory || !onDeleteCategory || !replacementCatId) return;
    setDeletingCatBusy(true);
    try {
      await onDeleteCategory(deletingCategory.id, replacementCatId);
      setDeletingCategory(null);
    } finally {
      setDeletingCatBusy(false);
    }
  };

  const handleExportCSV = () => {
    const csv = transactionsToCSV(transactions, accounts, categories, currency);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(`ger-finance-transactions-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
    onNotify(
      'success',
      tAll.toasts.csvExported,
      tAll.toasts.csvExportedDesc(transactions.length)
    );
  };

  const handleExportJSON = () => {
    const payload = createBackupJSON(
      currency,
      accounts,
      categories,
      transactions,
      budgets,
      subscriptions,
      language,
      theme,
      {
        paydayDay,
        exchangeRates,
        goals,
        loans,
        ventures,
        invoices,
        businessExpenses,
        plannerEvents,
        plannerTasks,
        plannerNotes,
        plannerHabits,
      }
    );
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(
      `ger-finance-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onNotify('success', tAll.toasts.jsonExported, tAll.toasts.jsonExportedDesc);
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackupJSON(text);
      if (!parsed.ok) {
        onNotify('error', tAll.toasts.invalidBackup, parsed.error);
        return;
      }
      onRequestImportBackup(parsed.data);
    } catch {
      onNotify('error', tAll.toasts.importFailed);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ger-muted)]">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={openCreateAccount}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.newAccount}</span>
        </button>
      </div>

      {/* Archived Accounts */}
      {archivedAccounts.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold text-[var(--ger-muted)]">{t.archivedAccounts}</h2>
          <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] divide-y divide-[var(--ger-border)]">
            {archivedAccounts.map((acc) => {
              const isRevealed = revealedAccIds.has(acc.id);
              const hasAccNumber = Boolean(acc.accountNumber && acc.accountNumber.trim());
              const bankDisplay = localizeBankName(acc.bankName, language, acc.customBankName);
              const accCur = acc.currency ?? currency;
              return (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ger-ink-secondary)]">
                      {acc.name}
                    </p>
                    <p className="text-xs text-[var(--ger-muted)] flex flex-wrap items-center gap-1.5">
                      <span>
                        {bankDisplay ? `${bankDisplay} · ` : ''}
                        {localizeAccountType(acc.type, language)} · {accCur}
                      </span>
                      {hasAccNumber ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-num tabular-nums">
                            {isRevealed ? acc.accountNumber : maskAccountNumber(acc.accountNumber)}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleRevealAccount(acc.id)}
                            aria-label={isRevealed ? t.hideAccountNumber : t.showAccountNumber}
                            className="rounded p-0.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)]"
                          >
                            {isRevealed ? (
                              <EyeOff className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3 w-3" aria-hidden="true" />
                            )}
                          </button>
                        </>
                      ) : null}
                      <span aria-hidden="true">·</span>
                      <span className="font-num tabular-nums">
                        {formatCurrency(acc.balance, accCur)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleArchiveAccount(acc)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                  >
                    <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.restore}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Mongolian Bank Accounts & Numbers + Categories */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Mongolian Bank Accounts & Numbers */}
        <section className="lg:col-span-6 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--ger-border)] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                {t.bankDirectoryTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                {t.bankDirectoryCount(activeAccounts.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateMongolianBankAccount}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.addBankAccountBtn}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 max-h-80 overflow-y-auto pr-1">
            {activeAccounts.map((acc) => {
              const bankCode: BankCode = acc.bankName ?? 'none';
              const bankColor = BANK_COLORS[bankCode] ?? BANK_COLORS.none;
              const bankLabel = localizeBankName(bankCode, language, acc.customBankName);
              const hasNumber = Boolean(acc.accountNumber && acc.accountNumber.trim());
              const isCopied = copiedAccId === acc.id;
              const accCur = acc.currency ?? currency;
              const comm = recurringCommitments[acc.id];

              return (
                <div
                  key={`bank-dir-${acc.id}`}
                  className="flex flex-col gap-2 rounded-xl bg-[var(--ger-recessed)]/75 px-3.5 py-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: bankColor }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="truncate font-semibold text-[var(--ger-ink)]">
                            {acc.name}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--ger-muted)] shrink-0">
                            · {accCur}
                          </span>
                          {acc.type === 'virtual_card' ? (
                            <span className="text-[11px] font-medium text-[var(--ger-accent)] shrink-0">
                              · {localizeAccountType(acc.type, language)}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                          {bankLabel || t.noBankOption} · {formatCurrency(acc.balance, accCur)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {hasNumber ? (
                        <>
                          <span className="px-1.5 font-num tabular-nums font-medium text-[var(--ger-ink-secondary)]">
                            {acc.accountNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyAccountNumber(acc)}
                            aria-label={t.copyAccountNumber}
                            title={t.copyAccountNumber}
                            className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-[var(--ger-positive)]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditAccount(acc)}
                          className="rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-surface)]/70 px-2.5 py-1 text-[11px] font-medium text-[var(--ger-muted)] hover:border-[var(--ger-accent)] hover:text-[var(--ger-ink)] transition-colors"
                        >
                          {t.setBankAndNumberBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        aria-label={`${tAll.transactions.editBtn} ${acc.name}`}
                        title={tAll.transactions.editBtn}
                        className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {activeAccounts.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onToggleArchiveAccount(acc)}
                          aria-label={language === 'mn' ? `Архивлах: ${acc.name}` : `Archive ${acc.name}`}
                          title={language === 'mn' ? `Архивлах: ${acc.name}` : `Archive ${acc.name}`}
                          className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-warning)] transition-colors"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {comm && comm.recurringCount > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ger-border)]/60 pt-2 pl-5 text-[11px] font-num tabular-nums">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[var(--ger-muted)]">
                        <span>
                          {t.recurringCommitmentsLabel(
                            comm.recurringCount,
                            formatCurrency(comm.monthlyTotal, accCur)
                          )}
                        </span>
                        {comm.remainingDueInMonth > 0 ? (
                          <span className="text-[var(--ger-ink-secondary)]">
                            · {t.dueThisMonthLabel(formatCurrency(comm.remainingDueInMonth, accCur))}
                          </span>
                        ) : null}
                        {comm.shortfall > 0 ? (
                          <span className="font-medium text-[var(--ger-warning)]">
                            · {t.shortfallWarning(formatCurrency(comm.shortfall, accCur))}
                          </span>
                        ) : null}
                      </div>

                      {comm.shortfall > 0 && onQuickTopUpAccount && activeAccounts.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onQuickTopUpAccount(acc, comm.shortfall)}
                          className="rounded-md border border-[var(--ger-warning)]/40 bg-[var(--ger-warning)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--ger-warning)] hover:bg-[var(--ger-warning)]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.topUpBtn}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>

        {/* Categories */}
        <section className="lg:col-span-6 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--ger-border)] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">{t.categoriesTitle}</h2>
              <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                {t.categoriesCount(categories.length)}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateCategoryModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.addCategory}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ger-recessed)]/75 px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-[var(--ger-ink)]">
                    {localizeCategoryName(cat, language)}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[var(--ger-muted)] mr-1">
                    {cat.type === 'income' ? tAll.transactions.income : tAll.transactions.expense}
                  </span>
                  {onUpdateCategory ? (
                    <button
                      type="button"
                      onClick={() => openEditCategoryModal(cat)}
                      aria-label={`${t.editCategoryBtn} ${localizeCategoryName(cat, language)}`}
                      title={t.editCategoryBtn}
                      className="rounded p-1 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : null}
                  {onDeleteCategory && !cat.isDefault ? (
                    <button
                      type="button"
                      onClick={() => openDeleteCategoryModal(cat)}
                      aria-label={`${t.deleteCategoryBtn} ${localizeCategoryName(cat, language)}`}
                      title={t.deleteCategoryBtn}
                      className="rounded p-1 text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/15 hover:text-[var(--ger-negative)] transition-colors"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Currency, Language, Theme & Data Portability */}
        <section className="lg:col-span-12 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-5">
          <div className="border-b border-[var(--ger-border)] pb-4">
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
              {t.workspaceTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
              {t.signedInAs(userDisplayName, userEmail)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-currency-select"
                className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
              >
                {t.preferredCurrency}
              </label>
              <select
                id="settings-currency-select"
                value={currency}
                onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol}) — {localizeCurrencyName(c, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {t.preferredLanguage}
              </span>
              <div
                role="group"
                aria-label={t.preferredLanguage}
                className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    language === 'en'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('mn')}
                  aria-pressed={language === 'mn'}
                  className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    language === 'mn'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  Монгол
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                {t.preferredTheme}
              </span>
              <div
                role="group"
                aria-label={t.preferredTheme}
                className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tAll.nav.darkMode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    theme === 'light'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tAll.nav.lightMode}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('glass')}
                  aria-pressed={theme === 'glass'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    theme === 'glass'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tAll.nav.glassMode}</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-payday-select"
                className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
              >
                {t.paydayCycleLabel}
              </label>
              <select
                id="settings-payday-select"
                value={String(paydayDay)}
                onChange={(e) => onChangePaydayDay(Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
              >
                {Array.from({ length: 31 }, (_, idx) => idx + 1).map((dayNum) => (
                  <option key={dayNum} value={String(dayNum)}>
                    {t.paydayDayOption(dayNum)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[var(--ger-subtle)]">
                {t.paydayCycleHint}
                {paydayDay >= 29 ? ` ${tAll.subscriptions.billingDayHint}` : ''}
              </p>
            </div>
          </div>

          {/* Exchange Rates Configuration */}
          <form
            onSubmit={handleRatesSubmit}
            className="space-y-3 border-t border-[var(--ger-border)] pt-4"
            noValidate
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--ger-ink)]">
                  {t.exchangeRatesTitle}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ger-muted)]">
                  {t.exchangeRatesSubtitle}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={fxAutoSync}
                disabled={fxSyncing}
                onClick={() => void onToggleFxAutoSync(!fxAutoSync)}
                className="inline-flex items-center gap-2 self-start rounded-lg px-1 py-1 text-xs font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ger-accent)]"
              >
                <span>{t.fxAutoSyncLabel}</span>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-5 w-9 items-center rounded-full border transition-colors ${
                    fxAutoSync
                      ? 'border-[var(--ger-accent)] bg-[var(--ger-accent)]'
                      : 'border-[var(--ger-border)] bg-[var(--ger-recessed)]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-2xs transition-transform ${
                      fxAutoSync ? 'translate-x-4' : 'translate-x-0.5'
                    }`}
                  />
                </span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['MNT', 'EUR', 'CNY'] as const).map((code) => (
                <div key={code}>
                  <label
                    htmlFor={`rate-${code}`}
                    className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1"
                  >
                    1 USD → {code}
                  </label>
                  <input
                    id={`rate-${code}`}
                    type="text"
                    inputMode="decimal"
                    value={ratesRaw[code]}
                    onChange={(e) =>
                      setRatesRaw((prev) => ({
                        ...prev,
                        [code]: formatNumberInput(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 py-2 text-xs text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {ratesErrors[code] ? (
                    <p className="mt-1 text-[11px] text-[var(--ger-negative)]">
                      {ratesErrors[code]}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={savingRates || fxSyncing}
                className="rounded-lg bg-[var(--ger-btn-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60 whitespace-nowrap"
              >
                {t.saveRatesBtn}
              </button>
              <button
                type="button"
                onClick={() => void onSyncLiveRates()}
                disabled={savingRates || fxSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3 w-3 ${fxSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{fxSyncing ? t.syncingRatesBtn : t.syncRatesBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleResetRates}
                disabled={savingRates || fxSyncing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] disabled:opacity-60 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{t.resetRatesBtn}</span>
              </button>
            </div>
            {fxSyncMeta ? (
              <p className="text-[11px] text-[var(--ger-subtle)] font-num tabular-nums">
                {t.fxSyncedStatus(fxSyncMeta.updatedDateISO, fxSyncMeta.providerName)}
              </p>
            ) : !fxAutoSync ? (
              <p className="text-[11px] text-[var(--ger-subtle)]">{t.fxManualModeHint}</p>
            ) : null}
          </form>

          <div className="space-y-3 border-t border-[var(--ger-border)] pt-4">
            <p className="text-xs font-medium text-[var(--ger-muted)]">{t.portabilityTitle}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 text-[var(--ger-accent)]" aria-hidden="true" />
                <span className="truncate">{t.exportCsv}</span>
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-[var(--ger-positive)]" aria-hidden="true" />
                <span className="truncate">{t.exportJson}</span>
              </button>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFileChange}
                className="hidden"
                aria-label={t.importJson}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 py-2.5 text-xs font-medium text-[var(--ger-muted)] hover:border-[var(--ger-accent)]/50 hover:text-[var(--ger-ink)] transition-colors"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{t.importJson}</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Create / Edit Account Modal */}
      {accountModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="account-modal-title" className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                {editingAccount ? t.editAccountTitle : t.createAccountTitle}
              </h2>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                disabled={savingAcc}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAccountSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="acc-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {t.accountNameLabel}
                </label>
                <input
                  id="acc-name"
                  type="text"
                  maxLength={60}
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder={t.accountNamePlaceholder}
                  className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {accErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{accErrors.name}</p>
                ) : null}
              </div>

              <div className="rounded-xl bg-[var(--ger-recessed)]/75 p-3.5 space-y-3">
                <div>
                  <span className="block text-xs font-medium text-[var(--ger-muted)] mb-2">
                    {t.bankLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label={t.bankLabel}>
                    {BANK_OPTIONS.map((bank) => {
                      const active = accBank === bank.code;
                      return (
                        <button
                          key={bank.code}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setAccBank(bank.code);
                            setAccErrors((prev) => ({ ...prev, customBankName: '' }));
                          }}
                          className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-[var(--ger-accent)] bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                              : 'border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                          }`}
                        >
                          <span
                            className="h-2 w-2 rounded-xs shrink-0"
                            style={{ backgroundColor: bank.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{localizeBankName(bank.code, language)}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={accBank === 'other'}
                      onClick={() => {
                        setAccBank('other');
                        setAccErrors((prev) => ({ ...prev, customBankName: '' }));
                      }}
                      className={`rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        accBank === 'other'
                          ? 'border-[var(--ger-accent)] bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                          : 'border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                      }`}
                    >
                      {t.customBankOption}
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={accBank === 'none'}
                      onClick={() => {
                        setAccBank('none');
                        setAccErrors((prev) => ({ ...prev, customBankName: '' }));
                      }}
                      className={`rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        accBank === 'none'
                          ? 'border-[var(--ger-accent)] bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                          : 'border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                      }`}
                    >
                      {t.noBankOption}
                    </button>
                  </div>
                </div>

                {accBank === 'other' ? (
                  <div>
                    <label
                      htmlFor="acc-custom-bank"
                      className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                    >
                      {t.customBankLabel}
                    </label>
                    <input
                      id="acc-custom-bank"
                      type="text"
                      maxLength={60}
                      value={accCustomBankName}
                      onChange={(e) => setAccCustomBankName(e.target.value)}
                      placeholder={t.customBankPlaceholder}
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                    {accErrors.customBankName ? (
                      <p className="mt-1 text-xs text-[var(--ger-negative)]">{accErrors.customBankName}</p>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <label
                    htmlFor="acc-number"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {t.accountNumberLabel}
                  </label>
                  <input
                    id="acc-number"
                    type="text"
                    maxLength={34}
                    value={accNumber}
                    onChange={(e) => setAccNumber(e.target.value)}
                    placeholder={t.accountNumberPlaceholder}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-2 text-sm text-[var(--ger-ink)] font-num tabular-nums placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {accErrors.accountNumber ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{accErrors.accountNumber}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="acc-type"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {t.accountTypeLabel}
                  </label>
                  <select
                    id="acc-type"
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as AccountType)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {ACCOUNT_TYPES.map((accT) => (
                      <option key={accT} value={accT}>
                        {localizeAccountType(accT, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="acc-currency"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {t.accountCurrencyLabel}
                  </label>
                  <select
                    id="acc-currency"
                    value={accCurrency}
                    onChange={(e) => setAccCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {localizeCurrencyName(c, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {accType === 'virtual_card' ? (
                <p className="text-[11px] leading-relaxed text-[var(--ger-accent)]">
                  {t.virtualCardHint}
                </p>
              ) : null}

              <div>
                <label
                  htmlFor="acc-balance"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {editingAccount
                    ? t.currentBalanceLabel(accCurrencyMeta.code)
                    : t.startingBalanceLabel(accCurrencyMeta.code)}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                    {accCurrencyMeta.symbol}
                  </span>
                  <input
                    id="acc-balance"
                    type="text"
                    inputMode="decimal"
                    value={accBalanceRaw}
                    onChange={(e) =>
                      setAccBalanceRaw(
                        formatNumberInput(e.target.value, { allowNegative: Boolean(editingAccount) })
                      )
                    }
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                </div>
                {accErrors.balance ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{accErrors.balance}</p>
                ) : null}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  disabled={savingAcc}
                  className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingAcc}
                  className="inline-flex h-9 items-center rounded-xl bg-[var(--ger-btn-bg)] px-5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingAcc
                    ? tAll.txModal.saving
                    : editingAccount
                      ? tAll.txModal.saveChanges
                      : t.createAccountBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Create / Edit Category Modal */}
      {catModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="cat-modal-title" className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                {editingCategory ? t.editCategoryTitle : t.newCategoryTitle}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCatModalOpen(false);
                  setEditingCategory(null);
                }}
                disabled={savingCat}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCategorySubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="cat-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {t.categoryNameLabel}
                </label>
                <input
                  id="cat-name"
                  type="text"
                  maxLength={50}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder={t.categoryNamePlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {catErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{catErrors.name}</p>
                ) : null}
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--ger-muted)] mb-2">
                  {t.categoryTypeLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1">
                  {(['expense', 'income'] as CategoryType[]).map((catT) => (
                    <button
                      key={catT}
                      type="button"
                      onClick={() => setCatType(catT)}
                      className={`rounded-md py-2 text-xs font-medium transition-colors ${
                        catType === catT
                          ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                          : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                      }`}
                    >
                      {catT === 'income' ? tAll.transactions.income : tAll.transactions.expense}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--ger-muted)] mb-2">
                  {t.chartColorLabel}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCatColor(hex)}
                      aria-label={`Color ${hex}`}
                      className={`h-7 w-7 rounded-md border transition-transform ${
                        catColor === hex
                          ? 'border-[var(--ger-ink)] scale-110'
                          : 'border-[var(--ger-border)]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  disabled={savingCat}
                  className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="inline-flex h-9 items-center rounded-xl bg-[var(--ger-btn-bg)] px-5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingCat
                    ? t.creating
                    : editingCategory
                      ? t.saveCategoryBtn
                      : t.createCategoryBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Category & Reassign Modal */}
      {deletingCategory ? (
        (() => {
          const affectedTxCount = transactions.filter(
            (tx) => tx.categoryId === deletingCategory.id
          ).length;
          const affectedSubCount = subscriptions.filter(
            (s) => s.categoryId === deletingCategory.id
          ).length;
          const affectedBudgetCount = budgets.filter(
            (b) => b.categoryId === deletingCategory.id
          ).length;
          const replacementOptions = categories
            .filter((c) => c.id !== deletingCategory.id)
            .sort((a, b) => {
              if (a.type === deletingCategory.type && b.type !== deletingCategory.type) return -1;
              if (a.type !== deletingCategory.type && b.type === deletingCategory.type) return 1;
              return 0;
            });

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
              style={{ backgroundColor: 'var(--ger-overlay)' }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-cat-modal-title"
            >
              <div className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-3">
                  <h2
                    id="delete-cat-modal-title"
                    className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ger-ink)]"
                  >
                    {t.deleteCategoryTitle}
                  </h2>
                  <button
                    type="button"
                    onClick={() => !deletingCatBusy && setDeletingCategory(null)}
                    disabled={deletingCatBusy}
                    aria-label={tAll.txModal.cancel}
                    className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ger-muted)]">
                  {t.deleteCategoryDesc(
                    localizeCategoryName(deletingCategory, language),
                    affectedTxCount,
                    affectedSubCount,
                    affectedBudgetCount
                  )}
                </p>

                <div>
                  <label
                    htmlFor="reassign-cat-select"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {t.reassignCategoryLabel}
                  </label>
                  <select
                    id="reassign-cat-select"
                    value={replacementCatId}
                    onChange={(e) => setReplacementCatId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {replacementOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {localizeCategoryName(c, language)} (
                        {c.type === 'income' ? tAll.transactions.income : tAll.transactions.expense})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => setDeletingCategory(null)}
                    disabled={deletingCatBusy}
                    className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                  >
                    {tAll.txModal.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleConfirmDeleteCategory()}
                    disabled={deletingCatBusy || !replacementCatId}
                    className="inline-flex h-9 items-center rounded-xl bg-[var(--ger-negative)] px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {deletingCatBusy ? t.deleting : t.confirmDeleteCategoryBtn}
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      ) : null}
    </div>
  );
}
