import { ChangeEvent, DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Account,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  Loan,
  PeriodMode,
  Subscription,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionType,
} from '../types/finance';
import {
  CsvColumnMapping,
  ParsedCsvImportRow,
  ParsedCsvTable,
  buildImportPreviewRows,
  detectColumnMapping,
  normalizeMerchantKey,
  parseBankStatementFile,
  parseCSVText,
  previewRowsToTransactionInputs,
} from '../utils/csvImport';
import { transactionsToCSV } from '../utils/export';
import { DatePicker } from './DatePicker';
import {
  buildAccountCurrencyMap,
  computePeriodDaysInfo,
  convertCurrency,
  filterTransactions,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  formatNumberInput,
  formatWeekRangeLabel,
  getPeriodDateRange,
  getTodayISO,
  getTransactionCurrency,
  isCountedExpenseTransaction,
  normalizeISODateToMonthDays,
  parseFormattedNumber,
  shiftMonthKey,
  shiftWeekStartISO,
} from '../utils/finance';
import {
  formatPeriodDaysBadge,
  getTranslations,
  localizeCategoryName,
} from '../utils/i18n';

interface TransactionsViewProps {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  subscriptions?: Subscription[];
  loans?: Loan[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  paydayDay: number;
  language: LanguageCode;
  periodMode: PeriodMode;
  selectedMonth: string;
  selectedWeekStartISO: string;
  externalFilterRequest?: {
    key: number;
    filters: Partial<TransactionFilters>;
    periodScope?: 'all' | PeriodMode;
  } | null;
  onChangePeriodMode: (mode: PeriodMode) => void;
  onChangeMonth: (monthKey: string) => void;
  onChangeWeekStartISO: (weekStartISO: string) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestDeleteTransaction: (tx: Transaction) => void;
  onImportTransactionsBatch?: (inputs: TransactionInput[]) => Promise<number>;
  onNotify?: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const INITIAL_FILTERS: TransactionFilters = {
  search: '',
  type: 'all',
  categoryId: '',
  accountId: '',
  startDate: '',
  endDate: '',
  dateMatchMode: 'on',
};

interface CsvRowOverride {
  include?: boolean;
  categoryId?: string;
  type?: TransactionType;
  toAccountId?: string;
}

export function TransactionsView({
  accounts,
  categories,
  transactions,
  subscriptions = [],
  loans = [],
  currency,
  exchangeRates,
  paydayDay,
  language,
  periodMode,
  selectedMonth,
  selectedWeekStartISO,
  externalFilterRequest,
  onChangePeriodMode,
  onChangeMonth,
  onChangeWeekStartISO,
  onAddTransaction,
  onEditTransaction,
  onRequestDeleteTransaction,
  onImportTransactionsBatch,
  onNotify,
}: TransactionsViewProps) {
  const [filters, setFilters] = useState<TransactionFilters>(INITIAL_FILTERS);
  const [periodScope, setPeriodScope] = useState<'all' | PeriodMode>('all');
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [csvRawText, setCsvRawText] = useState('');
  const [uploadedTable, setUploadedTable] = useState<ParsedCsvTable | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [csvEndingBalanceRaw, setCsvEndingBalanceRaw] = useState('');
  const [csvMapping, setCsvMapping] = useState<CsvColumnMapping>({
    dateCol: 0,
    merchantCol: 1,
    amountCol: 2,
    debitCol: -1,
    creditCol: -1,
    typeCol: -1,
    notesCol: -1,
    categoryCol: -1,
  });
  const [csvAccountId, setCsvAccountId] = useState('');
  const [csvSkipDuplicates, setCsvSkipDuplicates] = useState(true);
  const [csvAutoApplySameMerchant, setCsvAutoApplySameMerchant] = useState(true);
  const [csvBulkCategoryId, setCsvBulkCategoryId] = useState('');
  const [csvUploadError, setCsvUploadError] = useState('');
  const [csvDragActive, setCsvDragActive] = useState(false);
  const [csvRowOverrides, setCsvRowOverrides] = useState<Record<number, CsvRowOverride>>({});
  const [importingCsv, setImportingCsv] = useState(false);
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  const tAll = getTranslations(language);
  const t = tAll.transactions;
  const td = tAll.dashboard;

  useEffect(() => {
    if (!externalFilterRequest) return;
    setFilters({
      ...INITIAL_FILTERS,
      ...externalFilterRequest.filters,
    });
    if (externalFilterRequest.periodScope) {
      setPeriodScope(externalFilterRequest.periodScope);
    }
  }, [externalFilterRequest]);

  const activeAccounts = useMemo(() => {
    const nonArchived = accounts.filter((a) => !a.archived);
    return nonArchived.length > 0 ? nonArchived : accounts;
  }, [accounts]);

  useEffect(() => {
    if (!csvAccountId && activeAccounts.length > 0) {
      setCsvAccountId(activeAccounts[0].id);
    }
  }, [activeAccounts, csvAccountId]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );
  const accountCurrencies = useMemo(
    () => buildAccountCurrencyMap(accounts, currency),
    [accounts, currency]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const effectiveFilters = useMemo<TransactionFilters>(() => {
    if (periodScope === 'all') return filters;
    const range = getPeriodDateRange(periodScope, selectedMonth, selectedWeekStartISO, paydayDay);
    return {
      ...filters,
      periodStartISO: range.startISO,
      periodEndISO: range.endISO,
    };
  }, [filters, periodScope, selectedMonth, selectedWeekStartISO, paydayDay]);

  const filtered = useMemo(
    () => filterTransactions(transactions, effectiveFilters, categories, accounts, language),
    [transactions, effectiveFilters, categories, accounts, language]
  );

  const hasActiveFilters =
    periodScope !== 'all' ||
    filters.search !== '' ||
    filters.type !== 'all' ||
    filters.categoryId !== '' ||
    filters.accountId !== '' ||
    filters.startDate !== '' ||
    (filters.dateMatchMode ?? 'on') !== 'on';

  const handleResetFilters = () => {
    setPeriodScope('all');
    setFilters(INITIAL_FILTERS);
  };

  const handleSelectPeriodScope = (scope: 'all' | PeriodMode) => {
    setPeriodScope(scope);
    if (scope === 'weekly' || scope === 'monthly') {
      onChangePeriodMode(scope);
    }
  };

  const handleStepPeriod = (delta: number) => {
    if (periodScope === 'weekly') {
      onChangeWeekStartISO(shiftWeekStartISO(selectedWeekStartISO, delta));
    } else if (periodScope === 'monthly') {
      onChangeMonth(shiftMonthKey(selectedMonth, delta));
    }
  };

  const handleExportFilteredCsv = () => {
    const csv = transactionsToCSV(filtered, accounts, categories, currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ger-finance-transactions-${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify?.('success', tAll.toasts.csvExported, tAll.toasts.csvExportedDesc(filtered.length));
  };

  // CSV & Excel Import parsing & preview
  const parsedCsv = useMemo(
    () => uploadedTable ?? parseCSVText(csvRawText),
    [uploadedTable, csvRawText]
  );

  const handleLoadCsvText = (raw: string) => {
    setUploadedTable(null);
    setUploadedFileName('');
    setCsvUploadError('');
    setCsvRawText(raw);
    const table = parseCSVText(raw);
    if (table.headers.length > 0) {
      setCsvMapping(detectColumnMapping(table.headers, table.rows));
    }
    setCsvRowOverrides({});
  };

  const processBankFile = async (file: File) => {
    setCsvUploadError('');
    try {
      const { table, rawTextPreview } = await parseBankStatementFile(file);
      if (table.rows.length === 0) {
        setUploadedTable(null);
        setUploadedFileName(file.name);
        setCsvRawText(rawTextPreview);
        setCsvUploadError(t.csvParseEmptyError);
        setCsvRowOverrides({});
        return;
      }
      setUploadedTable(table);
      setUploadedFileName(file.name);
      setCsvRawText(rawTextPreview);
      if (table.headers.length > 0) {
        setCsvMapping(detectColumnMapping(table.headers, table.rows));
      }
      setCsvRowOverrides({});
    } catch {
      setUploadedTable(null);
      setUploadedFileName(file.name);
      setCsvUploadError(t.csvParseReadError);
      onNotify?.('error', tAll.toasts.importFailed, t.csvParseReadError);
    }
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await processBankFile(file);
    } finally {
      e.target.value = '';
    }
  };

  const handleCsvDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setCsvDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processBankFile(file);
    }
  };

  const resolvedCsvAccountId =
    csvAccountId && accounts.some((a) => a.id === csvAccountId)
      ? csvAccountId
      : activeAccounts[0]?.id ?? '';
  const resolvedCsvCurrency = accountCurrencies[resolvedCsvAccountId] ?? currency;

  const basePreviewRows = useMemo(() => {
    if (parsedCsv.rows.length === 0 || !resolvedCsvAccountId) return [];
    return buildImportPreviewRows({
      rows: parsedCsv.rows,
      mapping: csvMapping,
      accountId: resolvedCsvAccountId,
      accountCurrency: resolvedCsvCurrency,
      categories,
      existingTransactions: transactions,
      subscriptions,
      loans,
      accounts,
    });
  }, [
    parsedCsv.rows,
    csvMapping,
    resolvedCsvAccountId,
    resolvedCsvCurrency,
    categories,
    transactions,
    subscriptions,
    loans,
    accounts,
  ]);

  const previewRows = useMemo(() => {
    const defaultOtherAccId =
      activeAccounts.find((a) => a.id !== resolvedCsvAccountId)?.id ?? '';
    return basePreviewRows.map((row) => {
      const override = csvRowOverrides[row.rowIndex];
      const nextType: TransactionType = override?.type ?? row.type;
      const nextToAccountId =
        nextType === 'transfer'
          ? override?.toAccountId !== undefined
            ? override.toAccountId
            : row.toAccountId ?? defaultOtherAccId
          : '';
      const catPoolType = nextType === 'income' ? 'income' : 'expense';
      const typeCats = categories.filter((c) => c.type === catPoolType);
      const overrideCatValid =
        override?.categoryId && typeCats.some((c) => c.id === override.categoryId);
      const baseCatValid = typeCats.some((c) => c.id === row.categoryId);
      const nextCategoryId =
        nextType === 'transfer' && nextToAccountId
          ? 'transfer'
          : overrideCatValid
            ? (override!.categoryId as string)
            : baseCatValid
              ? row.categoryId
              : typeCats[0]?.id ?? 'cat_food';

      const merged: ParsedCsvImportRow = {
        ...row,
        type: nextType,
        toAccountId: nextToAccountId || undefined,
        categoryId: nextCategoryId,
      };
      const defaultInclude = merged.valid && (!csvSkipDuplicates || !merged.isDuplicate);
      const included = override?.include !== undefined ? override.include && merged.valid : defaultInclude;
      return { row: merged, included };
    });
  }, [basePreviewRows, csvRowOverrides, categories, csvSkipDuplicates, activeAccounts, resolvedCsvAccountId]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'income'),
    [categories]
  );

  useEffect(() => {
    if (!csvBulkCategoryId && expenseCategories.length > 0) {
      const preferred =
        expenseCategories.find((c) =>
          /^(other|general|misc|shopping|бусад|ерөнхий)$/i.test(c.name.trim())
        ) ?? expenseCategories[0];
      setCsvBulkCategoryId(preferred.id);
    }
  }, [csvBulkCategoryId, expenseCategories]);

  const readyRows = useMemo(
    () => previewRows.filter((item) => item.included).map((item) => item.row),
    [previewRows]
  );
  const validPreviewItems = useMemo(
    () => previewRows.filter((item) => item.row.valid),
    [previewRows]
  );
  const allValidSelected = useMemo(
    () => validPreviewItems.length > 0 && validPreviewItems.every((item) => item.included),
    [validPreviewItems]
  );
  const autoCategorizedCount = useMemo(
    () =>
      previewRows.filter(
        ({ row }) =>
          row.valid &&
          (Boolean(csvRowOverrides[row.rowIndex]?.categoryId) ||
            (row.categorySource !== undefined && row.categorySource !== 'fallback'))
      ).length,
    [previewRows, csvRowOverrides]
  );
  const fallbackExpenseRows = useMemo(
    () =>
      previewRows.filter(
        ({ row }) =>
          row.valid &&
          row.type === 'expense' &&
          row.categorySource === 'fallback' &&
          !csvRowOverrides[row.rowIndex]?.categoryId
      ),
    [previewRows, csvRowOverrides]
  );
  const dupesCount = useMemo(
    () => previewRows.filter((item) => item.row.valid && item.row.isDuplicate).length,
    [previewRows]
  );
  const invalidCount = useMemo(
    () => previewRows.filter((item) => !item.row.valid).length,
    [previewRows]
  );

  const handleRowCategoryChange = (targetRow: ParsedCsvImportRow, nextCategoryId: string) => {
    setCsvRowOverrides((prev) => {
      const next: Record<number, CsvRowOverride> = {
        ...prev,
        [targetRow.rowIndex]: {
          ...prev[targetRow.rowIndex],
          categoryId: nextCategoryId,
        },
      };
      if (csvAutoApplySameMerchant) {
        const targetNorm = normalizeMerchantKey(targetRow.merchant);
        if (targetNorm.length >= 2) {
          for (const item of previewRows) {
            const candidate = item.row;
            if (!candidate.valid || candidate.rowIndex === targetRow.rowIndex) continue;
            if (candidate.type !== targetRow.type) continue;
            if (normalizeMerchantKey(candidate.merchant) === targetNorm) {
              next[candidate.rowIndex] = {
                ...next[candidate.rowIndex],
                categoryId: nextCategoryId,
              };
            }
          }
        }
      }
      return next;
    });
  };

  const handleBulkAssignFallbackExpenses = () => {
    if (!csvBulkCategoryId || fallbackExpenseRows.length === 0) return;
    setCsvRowOverrides((prev) => {
      const next = { ...prev };
      for (const { row } of fallbackExpenseRows) {
        next[row.rowIndex] = {
          ...next[row.rowIndex],
          categoryId: csvBulkCategoryId,
        };
      }
      return next;
    });
  };

  const handleToggleAllValidRows = (checked: boolean) => {
    setCsvRowOverrides((prev) => {
      const next = { ...prev };
      for (const { row } of validPreviewItems) {
        next[row.rowIndex] = {
          ...next[row.rowIndex],
          include: checked,
        };
      }
      return next;
    });
  };

  const handleConfirmCsvImport = async () => {
    if (!onImportTransactionsBatch || !resolvedCsvAccountId || readyRows.length === 0) return;
    const inputs = previewRowsToTransactionInputs(
      readyRows,
      resolvedCsvAccountId,
      resolvedCsvCurrency,
      expenseCategories[0]?.id ?? 'cat_food',
      incomeCategories[0]?.id ?? 'cat_salary'
    );
    if (inputs.length === 0) return;

    if (csvEndingBalanceRaw.trim()) {
      const parsedEnding = parseFormattedNumber(csvEndingBalanceRaw);
      const targetAcc = accounts.find((a) => a.id === resolvedCsvAccountId);
      if (targetAcc && Number.isFinite(parsedEnding)) {
        const netBatchDelta = inputs.reduce(
          (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
          0
        );
        const projectedBalance = targetAcc.balance + netBatchDelta;
        const diff = Math.round((parsedEnding - projectedBalance) * 100) / 100;
        if (Math.abs(diff) >= 0.01) {
          const isAdjIncome = diff > 0;
          const adjCatId =
            categories.find((c) => c.type === (isAdjIncome ? 'income' : 'expense'))?.id ??
            (isAdjIncome ? 'cat_salary' : 'cat_food');
          const latestDate =
            readyRows.reduce(
              (maxD, r) => (r.date && r.date > maxD ? r.date : maxD),
              ''
            ) || getTodayISO();
          inputs.push({
            type: isAdjIncome ? 'income' : 'expense',
            amount: Math.abs(diff),
            currency: resolvedCsvCurrency,
            categoryId: adjCatId,
            accountId: resolvedCsvAccountId,
            toAccountId: '',
            date: latestDate,
            merchant: t.syncEndingAdjustmentNote,
            notes: tAll.toasts.balanceReconciledNote,
          });
        }
      }
    }

    setImportingCsv(true);
    try {
      await onImportTransactionsBatch(inputs);
      setCsvModalOpen(false);
      setCsvRawText('');
      setUploadedTable(null);
      setUploadedFileName('');
      setCsvUploadError('');
      setCsvEndingBalanceRaw('');
      setCsvRowOverrides({});
    } finally {
      setImportingCsv(false);
    }
  };

  const activePeriodLabel =
    periodScope === 'weekly'
      ? formatWeekRangeLabel(selectedWeekStartISO, language)
      : periodScope === 'monthly'
        ? formatMonthLabel(selectedMonth, false, language, paydayDay)
        : '';
  const periodDaysInfo =
    periodScope !== 'all'
      ? computePeriodDaysInfo(periodScope, selectedMonth, selectedWeekStartISO, paydayDay)
      : null;
  const periodDaysBadge = periodDaysInfo
    ? formatPeriodDaysBadge(periodDaysInfo, language)
    : '';

  const totalShownVolume = filtered.reduce((acc, tx) => {
    const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
    const amt = convertCurrency(tx.amount, txCur, currency, exchangeRates);
    if (tx.type === 'income') return acc + amt;
    if (isCountedExpenseTransaction(tx)) return acc - amt;
    return acc;
  }, 0);

  const typeLabelMap: Record<'all' | TransactionType, string> = {
    all: t.all,
    expense: t.expense,
    income: t.income,
    transfer: t.transfer,
  };

  const dateMatchMode = filters.dateMatchMode ?? 'on';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[var(--ger-muted)] font-num tabular-nums">
            {t.subtitle(
              filtered.length,
              transactions.length,
              formatCurrency(totalShownVolume, currency, { showSign: true })
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {/* Period Scope Switcher: All | Weekly | Monthly */}
          <div
            role="group"
            aria-label={t.periodFilterLabel}
            className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
          >
            {(
              [
                { id: 'all', label: t.periodAll },
                { id: 'weekly', label: t.periodWeekly },
                { id: 'monthly', label: t.periodMonthly },
              ] as const
            ).map((opt) => {
              const active =
                periodScope === opt.id &&
                (opt.id === 'all' || periodMode === opt.id || periodScope === opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectPeriodScope(opt.id)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {periodScope !== 'all' ? (
            <div className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)]">
              <button
                type="button"
                onClick={() => handleStepPeriod(-1)}
                aria-label={periodScope === 'weekly' ? td.prevWeek : td.prevMonth}
                className="flex h-full items-center px-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-l-xl transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="px-3 text-center min-w-[148px] whitespace-nowrap font-num tabular-nums leading-tight">
                <div className="text-xs font-medium text-[var(--ger-ink)]">{activePeriodLabel}</div>
                {periodDaysBadge ? (
                  <div className="text-[10px] text-[var(--ger-muted)]">{periodDaysBadge}</div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => handleStepPeriod(1)}
                aria-label={periodScope === 'weekly' ? td.nextWeek : td.nextMonth}
                className="flex h-full items-center px-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-r-xl transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleExportFilteredCsv}
            disabled={filtered.length === 0}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.exportFilteredCsvBtn}</span>
          </button>

          {onImportTransactionsBatch ? (
            <button
              type="button"
              onClick={() => setCsvModalOpen(true)}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.importCsvBtn}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tAll.nav.addTransaction}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        aria-label={t.title}
        className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 sm:p-5 space-y-3 no-print"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ger-subtle)]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label={t.searchPlaceholder}
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder={t.searchPlaceholder}
              className="h-9 w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] pl-9 pr-3 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label={tAll.txModal.typeLabel}
            className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1 shrink-0 overflow-x-auto"
          >
            {(['all', 'expense', 'income', 'transfer'] as Array<'all' | TransactionType>).map(
              (txType) => {
                const active = filters.type === txType;
                return (
                  <button
                    key={txType}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, type: txType }))}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                    }`}
                  >
                    {typeLabelMap[txType]}
                  </button>
                );
              }
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="filter-category" className="block text-[11px] text-[var(--ger-muted)] mb-1">
              {t.category}
            </label>
            <select
              id="filter-category"
              value={filters.categoryId}
              onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
              className="h-9 w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
            >
              <option value="">{t.allCategories}</option>
              <option value="transfer">{t.transfersOption}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {localizeCategoryName(c, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-account" className="block text-[11px] text-[var(--ger-muted)] mb-1">
              {t.account}
            </label>
            <select
              id="filter-account"
              value={filters.accountId}
              onChange={(e) => setFilters((f) => ({ ...f, accountId: e.target.value }))}
              className="h-9 w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
            >
              <option value="">{t.allAccounts}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label htmlFor="filter-start-date" className="block text-[11px] text-[var(--ger-muted)]">
                {t.fromDate}
              </label>
              <div
                role="group"
                aria-label={t.fromDate}
                className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5"
              >
                {(['on', 'from'] as const).map((mode) => {
                  const active = dateMatchMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setFilters((f) => ({ ...f, dateMatchMode: mode }))}
                      aria-pressed={active}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                          : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                      }`}
                    >
                      {mode === 'on' ? t.dateModeOn : t.dateModeFrom}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <DatePicker
                id="filter-start-date"
                value={filters.startDate}
                onChange={(nextIso) =>
                  setFilters((f) => ({
                    ...f,
                    startDate: nextIso ? normalizeISODateToMonthDays(nextIso) : '',
                  }))
                }
                language={language}
                size="sm"
                clearable
                className="flex-1 min-w-0"
              />
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  aria-label={t.resetFilters}
                  title={t.resetFilters}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Ledger Content */}
      <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[var(--ger-ink-secondary)]">
              {transactions.length === 0 ? t.emptyTitle : t.noMatchTitle}
            </p>
            <p className="mt-1 text-xs text-[var(--ger-muted)]">
              {transactions.length === 0 ? t.emptyHint : t.noMatchHint}
            </p>
            {transactions.length === 0 ? (
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tAll.dashboard.logFirstTransaction}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
              >
                {t.clearFilters}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ger-border)] text-xs font-medium text-[var(--ger-muted)]">
                    <th className="py-3.5 pl-6 pr-4">{t.colDate}</th>
                    <th className="py-3.5 px-4">{t.colMerchantNotes}</th>
                    <th className="py-3.5 px-4">{t.colCategory}</th>
                    <th className="py-3.5 px-4">{t.colAccount}</th>
                    <th className="py-3.5 px-4 text-right">{t.colAmount}</th>
                    <th className="py-3.5 pl-4 pr-6 text-right no-print">{t.colActions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ger-border)] text-sm">
                  {filtered.map((tx) => {
                    const cat = categoryMap.get(tx.categoryId);
                    const catLabel =
                      tx.type === 'transfer'
                        ? tx.categoryId !== 'transfer' && cat
                          ? `${tAll.dashboard.transferLabel} · ${localizeCategoryName(cat, language)}`
                          : tAll.dashboard.transferLabel
                        : cat
                          ? localizeCategoryName(cat, language)
                          : tAll.dashboard.uncategorized;
                    const accName = accountMap.get(tx.accountId) ?? '—';
                    const toAccName = tx.toAccountId
                      ? accountMap.get(tx.toAccountId) ?? ''
                      : '';
                    const accDisplay =
                      tx.type === 'transfer'
                        ? toAccName
                          ? `${accName} -> ${toAccName}`
                          : `${accName} -> ${t.externalRecipient}`
                        : accName;

                    const isDebit = isCountedExpenseTransaction(tx);
                    const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
                    const amountColor =
                      tx.type === 'income'
                        ? 'text-[var(--ger-positive)]'
                        : isDebit
                          ? 'text-[var(--ger-negative)]'
                          : 'text-[var(--ger-ink-secondary)]';
                    const formattedAmt =
                      tx.type === 'income'
                        ? formatCurrency(tx.amount, txCur, { showSign: true })
                        : isDebit
                          ? formatCurrency(-tx.amount, txCur)
                          : formatCurrency(tx.amount, txCur);
                    const convertedSigned =
                      txCur !== currency
                        ? formatCurrency(
                            convertCurrency(
                              tx.type === 'income'
                                ? tx.amount
                                : isDebit
                                  ? -tx.amount
                                  : tx.amount,
                              txCur,
                              currency,
                              exchangeRates
                            ),
                            currency,
                            { showSign: tx.type === 'income' }
                          )
                        : '';

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-[var(--ger-hover)]/60 transition-colors"
                      >
                        <td className="py-3 pl-6 pr-4 text-xs text-[var(--ger-muted)] font-num tabular-nums whitespace-nowrap">
                          {formatDisplayDate(tx.date, language)}
                        </td>
                        <td className="py-3 px-4 max-w-[260px]">
                          <p className="truncate font-medium text-[var(--ger-ink)]">{tx.merchant}</p>
                          {tx.notes ? (
                            <p className="truncate text-xs text-[var(--ger-muted)]">{tx.notes}</p>
                          ) : null}
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--ger-ink-secondary)] whitespace-nowrap">
                          {catLabel}
                        </td>
                        <td className="py-3 px-4 text-xs text-[var(--ger-muted)] whitespace-nowrap">
                          {accDisplay}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold font-num tabular-nums whitespace-nowrap ${amountColor}`}
                        >
                          <div>{formattedAmt}</div>
                          {convertedSigned ? (
                            <div className="text-[11px] font-normal text-[var(--ger-subtle)]">
                              {tAll.accounts.convertedApprox(convertedSigned)}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-3 pl-4 pr-6 text-right whitespace-nowrap no-print">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              aria-label={`${t.editBtn} ${tx.merchant}`}
                              className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteTransaction(tx)}
                              aria-label={`${t.deleteBtn} ${tx.merchant}`}
                              className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/15 hover:text-[var(--ger-negative)] transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="md:hidden divide-y divide-[var(--ger-border)]">
              {filtered.map((tx) => {
                const cat = categoryMap.get(tx.categoryId);
                const catLabel =
                  tx.type === 'transfer'
                    ? tx.categoryId !== 'transfer' && cat
                      ? `${tAll.dashboard.transferLabel} · ${localizeCategoryName(cat, language)}`
                      : tAll.dashboard.transferLabel
                    : cat
                      ? localizeCategoryName(cat, language)
                      : tAll.dashboard.uncategorized;
                const accName = accountMap.get(tx.accountId) ?? '—';
                const toAccName = tx.toAccountId
                  ? accountMap.get(tx.toAccountId) ?? ''
                  : '';
                const accDisplay =
                  tx.type === 'transfer'
                    ? toAccName
                      ? `${accName} -> ${toAccName}`
                      : `${accName} -> ${t.externalRecipient}`
                    : accName;
                const isDebit = isCountedExpenseTransaction(tx);
                const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
                const amountColor =
                  tx.type === 'income'
                    ? 'text-[var(--ger-positive)]'
                    : isDebit
                      ? 'text-[var(--ger-negative)]'
                      : 'text-[var(--ger-ink-secondary)]';
                const formattedAmt =
                  tx.type === 'income'
                    ? formatCurrency(tx.amount, txCur, { showSign: true })
                    : isDebit
                      ? formatCurrency(-tx.amount, txCur)
                      : formatCurrency(tx.amount, txCur);
                const convertedSigned =
                  txCur !== currency
                    ? formatCurrency(
                        convertCurrency(
                          tx.type === 'income'
                            ? tx.amount
                            : isDebit
                              ? -tx.amount
                              : tx.amount,
                          txCur,
                          currency,
                          exchangeRates
                        ),
                        currency,
                        { showSign: tx.type === 'income' }
                      )
                    : '';

                return (
                  <div key={tx.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--ger-ink)]">
                          {tx.merchant}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                          {catLabel} · {accDisplay}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`text-sm font-semibold font-num tabular-nums ${amountColor}`}
                        >
                          {formattedAmt}
                        </span>
                        {convertedSigned ? (
                          <p className="text-[11px] text-[var(--ger-subtle)] font-num tabular-nums">
                            {tAll.accounts.convertedApprox(convertedSigned)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {tx.notes ? (
                      <p className="text-xs text-[var(--ger-muted)] line-clamp-2">{tx.notes}</p>
                    ) : null}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-[var(--ger-subtle)] font-num tabular-nums">
                        {formatDisplayDate(tx.date, language)}
                      </span>
                      <div className="flex items-center gap-2 no-print">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`${t.editBtn} ${tx.merchant}`}
                          className="rounded-lg border border-[var(--ger-border)] px-2.5 py-1 text-xs text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                        >
                          {t.editBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTransaction(tx)}
                          aria-label={`${t.deleteBtn} ${tx.merchant}`}
                          className="rounded-lg border border-[var(--ger-border)] px-2.5 py-1 text-xs text-[var(--ger-negative)] hover:bg-[var(--ger-negative)]/10"
                        >
                          {t.deleteBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Bank Statement CSV Import Wizard Modal */}
      {csvModalOpen && onImportTransactionsBatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md no-print"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-import-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--ger-border)] px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ger-recessed)] text-[var(--ger-accent)]">
                  <FileSpreadsheet className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="csv-import-title" className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                    {t.csvModalTitle}
                  </h2>
                  <p className="text-xs text-[var(--ger-muted)]">{t.csvModalSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => setCsvModalOpen(false)}
                aria-label={tAll.confirm.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Upload / Paste + Target Account */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="md:col-span-2 space-y-2.5">
                  <input
                    ref={csvFileInputRef}
                    type="file"
                    accept="text/csv,text/tab-separated-values,text/plain,application/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.csv,.tsv,.txt,.xlsx,.xls"
                    onChange={handleCsvFileChange}
                    className="hidden"
                  />

                  {/* Drag-and-drop Upload Zone */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => csvFileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        csvFileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!csvDragActive) setCsvDragActive(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setCsvDragActive(false);
                    }}
                    onDrop={(e) => void handleCsvDrop(e)}
                    className={`flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors cursor-pointer ${
                      csvDragActive
                        ? 'border-[var(--ger-accent)] bg-[var(--ger-accent)]/10'
                        : 'border-[var(--ger-border-strong)] bg-[var(--ger-recessed)]/75 hover:bg-[var(--ger-hover)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ger-surface)] text-[var(--ger-accent)]">
                        <Upload className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--ger-ink)]">
                          {uploadedFileName && parsedCsv.rows.length > 0
                            ? t.csvFileLoaded(uploadedFileName, parsedCsv.rows.length)
                            : t.csvDropzoneHint}
                        </p>
                        <p className="text-[11px] text-[var(--ger-muted)]">
                          .csv, .tsv, .xlsx, .xls, .txt
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--ger-ink-secondary)]">
                      {t.csvUploadFileBtn}
                    </span>
                  </div>

                  {csvUploadError ? (
                    <div className="rounded-xl bg-[var(--ger-negative)]/10 px-3.5 py-2.5 text-xs text-[var(--ger-negative)]">
                      {csvUploadError}
                    </div>
                  ) : null}

                  <div className="space-y-1">
                    <label
                      htmlFor="csv-paste-input"
                      className="block text-[11px] font-medium text-[var(--ger-muted)]"
                    >
                      {t.csvPasteLabel}
                    </label>
                    <textarea
                      id="csv-paste-input"
                      rows={3}
                      value={csvRawText}
                      onChange={(e) => handleLoadCsvText(e.target.value)}
                      placeholder={t.csvPastePlaceholder}
                      className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] font-mono placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="csv-target-account"
                      className="block text-xs font-medium text-[var(--ger-ink-secondary)] mb-1"
                    >
                      {t.csvTargetAccountLabel}
                    </label>
                    <select
                      id="csv-target-account"
                      value={resolvedCsvAccountId}
                      onChange={(e) => setCsvAccountId(e.target.value)}
                      className="h-9 w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                    >
                      {activeAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({acc.currency ?? currency})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="csv-ending-balance"
                      className="block text-xs font-medium text-[var(--ger-ink-secondary)] mb-1"
                    >
                      {t.syncEndingBalanceLabel} ({resolvedCsvCurrency})
                    </label>
                    <input
                      id="csv-ending-balance"
                      type="text"
                      inputMode="decimal"
                      value={csvEndingBalanceRaw}
                      onChange={(e) =>
                        setCsvEndingBalanceRaw(
                          formatNumberInput(e.target.value, { allowNegative: true })
                        )
                      }
                      placeholder={t.endingBalancePlaceholder}
                      className="h-9 w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs text-[var(--ger-ink)] font-num tabular-nums placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-center gap-2 rounded-xl bg-[var(--ger-recessed)]/75 px-3 py-2.5 text-xs text-[var(--ger-ink-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={csvSkipDuplicates}
                      onChange={(e) => setCsvSkipDuplicates(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                    />
                    <span>{t.csvSkipDuplicates}</span>
                  </label>
                </div>
              </div>

              {/* Column Mapping */}
              {parsedCsv.headers.length > 0 && (
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--ger-recessed)]/75 p-3.5 sm:grid-cols-4 lg:grid-cols-8">
                  {(
                    [
                      { key: 'dateCol', label: t.csvMapDate, allowNone: false },
                      { key: 'merchantCol', label: t.csvMapMerchant, allowNone: false },
                      { key: 'amountCol', label: t.csvMapAmount, allowNone: true },
                      { key: 'debitCol', label: t.csvMapDebit, allowNone: true },
                      { key: 'creditCol', label: t.csvMapCredit, allowNone: true },
                      { key: 'typeCol', label: t.csvMapType, allowNone: true },
                      { key: 'categoryCol', label: t.csvMapCategory, allowNone: true },
                      { key: 'notesCol', label: t.csvMapNotes, allowNone: true },
                    ] as const
                  ).map((field) => (
                    <div key={field.key}>
                      <label className="block text-[10px] font-medium text-[var(--ger-muted)] mb-1 truncate">
                        {field.label}
                      </label>
                      <select
                        value={csvMapping[field.key]}
                        onChange={(e) =>
                          setCsvMapping((prev) => ({
                            ...prev,
                            [field.key]: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2 py-1.5 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                      >
                        {field.allowNone ? <option value={-1}>{t.csvNoneColumn}</option> : null}
                        {parsedCsv.headers.map((header, idx) => (
                          <option key={`${field.key}_${idx}`} value={idx}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Preview Table */}
              {previewRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-medium text-[var(--ger-ink-secondary)]">
                        {t.csvPreviewSummary(readyRows.length, dupesCount, invalidCount)}
                      </span>
                      {validPreviewItems.length > 0 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--ger-positive)]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {t.csvAutoCategorizedSummary(
                              autoCategorizedCount,
                              validPreviewItems.length
                            )}
                          </span>
                        </span>
                      ) : null}
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ger-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={csvAutoApplySameMerchant}
                        onChange={(e) => setCsvAutoApplySameMerchant(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                      />
                      <span>{t.csvAutoApplySameMerchant}</span>
                    </label>
                  </div>

                  {/* Quick 1-Click Bulk Assign for Unmatched Expenses */}
                  {fallbackExpenseRows.length > 0 && expenseCategories.length > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--ger-recessed)]/75 px-3.5 py-2.5 text-xs">
                      <span className="text-[var(--ger-ink-secondary)]">
                        {t.csvBulkAssignLabel}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={csvBulkCategoryId}
                          onChange={(e) => setCsvBulkCategoryId(e.target.value)}
                          className="h-8 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2.5 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                        >
                          {expenseCategories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {localizeCategoryName(cat, language)}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleBulkAssignFallbackExpenses}
                          className="inline-flex h-8 items-center rounded-lg bg-[var(--ger-btn-bg)] px-3 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
                        >
                          {t.csvBulkAssignBtn(fallbackExpenseRows.length)}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="max-h-72 overflow-auto rounded-xl border border-[var(--ger-border)]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-[var(--ger-recessed)] border-b border-[var(--ger-border)] text-[var(--ger-muted)]">
                        <tr>
                          <th className="py-2 pl-3 pr-2 w-8">
                            <input
                              type="checkbox"
                              checked={allValidSelected}
                              disabled={validPreviewItems.length === 0}
                              onChange={(e) => handleToggleAllValidRows(e.target.checked)}
                              aria-label="Toggle all valid rows"
                              className="h-3.5 w-3.5 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                            />
                          </th>
                          <th className="py-2 px-2">{t.colDate}</th>
                          <th className="py-2 px-2">{tAll.txModal.typeLabel}</th>
                          <th className="py-2 px-2">{t.colMerchantNotes}</th>
                          <th className="py-2 px-2">{t.colCategory}</th>
                          <th className="py-2 pr-3 pl-2 text-right">{t.colAmount}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ger-border)]">
                        {previewRows.map(({ row, included }) => {
                          const catsForType = categories.filter(
                            (c) => c.type === (row.type === 'income' ? 'income' : 'expense')
                          );
                          const destOptions = activeAccounts.filter(
                            (a) => a.id !== resolvedCsvAccountId
                          );
                          const isManuallyEdited = Boolean(csvRowOverrides[row.rowIndex]?.categoryId);
                          const isAutoMatched =
                            !isManuallyEdited &&
                            row.categorySource !== undefined &&
                            row.categorySource !== 'fallback';
                          return (
                            <tr
                              key={row.rowIndex}
                              className={!row.valid ? 'opacity-55 bg-[var(--ger-negative)]/5' : ''}
                            >
                              <td className="py-2 pl-3 pr-2">
                                <input
                                  type="checkbox"
                                  disabled={!row.valid}
                                  checked={included}
                                  onChange={(e) =>
                                    setCsvRowOverrides((prev) => ({
                                      ...prev,
                                      [row.rowIndex]: {
                                        ...prev[row.rowIndex],
                                        include: e.target.checked,
                                      },
                                    }))
                                  }
                                  className="h-3.5 w-3.5 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                                />
                              </td>
                              <td className="py-2 px-2 font-num tabular-nums whitespace-nowrap text-[var(--ger-muted)]">
                                {row.date || row.rawDate || '—'}
                              </td>
                              <td className="py-2 px-2 whitespace-nowrap">
                                <select
                                  disabled={!row.valid}
                                  value={row.type}
                                  aria-label={tAll.txModal.typeLabel}
                                  onChange={(e) =>
                                    setCsvRowOverrides((prev) => ({
                                      ...prev,
                                      [row.rowIndex]: {
                                        ...prev[row.rowIndex],
                                        type: e.target.value as TransactionType,
                                      },
                                    }))
                                  }
                                  className={`rounded px-1.5 py-1 text-[10px] font-medium border border-[var(--ger-border)] bg-[var(--ger-recessed)] focus:border-[var(--ger-accent)] focus:outline-none ${
                                    row.type === 'income'
                                      ? 'text-[var(--ger-positive)]'
                                      : row.type === 'transfer'
                                        ? 'text-[var(--ger-accent)]'
                                        : 'text-[var(--ger-negative)]'
                                  }`}
                                >
                                  <option value="expense">{t.expense}</option>
                                  <option value="income">{t.income}</option>
                                  <option value="transfer">{t.typeTransferOption}</option>
                                </select>
                              </td>
                              <td className="py-2 px-2 max-w-[220px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate font-medium text-[var(--ger-ink)]">
                                    {row.merchant}
                                  </span>
                                  {!row.valid ? (
                                    <span className="shrink-0 text-[10px] font-medium text-[var(--ger-negative)]">
                                      · {t.csvInvalidBadge}
                                    </span>
                                  ) : row.isDuplicate ? (
                                    <span className="shrink-0 text-[10px] font-medium text-[var(--ger-warning)]">
                                      · {t.csvDuplicateBadge}
                                    </span>
                                  ) : null}
                                  {row.valid && row.matchReason === 'recurring' ? (
                                    <span className="shrink-0 text-[10px] font-medium text-[var(--ger-accent)]">
                                      · {t.matchRecurringBadge}
                                    </span>
                                  ) : row.valid && row.matchReason === 'loan' ? (
                                    <span className="shrink-0 text-[10px] font-medium text-[var(--ger-accent)]">
                                      · {t.matchLoanBadge}
                                    </span>
                                  ) : row.valid && row.type === 'transfer' && row.matchReason === 'transfer' ? (
                                    <span className="shrink-0 text-[10px] font-medium text-[var(--ger-positive)]">
                                      · {t.matchTransferBadge}
                                    </span>
                                  ) : null}
                                </div>
                                {row.notes ? (
                                  <p className="truncate text-[10px] text-[var(--ger-muted)]">
                                    {row.notes}
                                  </p>
                                ) : null}
                              </td>
                              <td className="py-2 px-2">
                                {row.type === 'transfer' ? (
                                  <div className="flex flex-col gap-1">
                                    <select
                                      disabled={!row.valid}
                                      value={row.toAccountId ?? ''}
                                      aria-label={tAll.txModal.toAccount}
                                      onChange={(e) =>
                                        setCsvRowOverrides((prev) => ({
                                          ...prev,
                                          [row.rowIndex]: {
                                            ...prev[row.rowIndex],
                                            toAccountId: e.target.value,
                                          },
                                        }))
                                      }
                                      className="max-w-[150px] rounded border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-1.5 py-1 text-[11px] text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                                    >
                                      {destOptions.map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                          {acc.name}
                                        </option>
                                      ))}
                                      <option value="">{t.externalRecipient}</option>
                                    </select>
                                    {!row.toAccountId && catsForType.length > 0 ? (
                                      <select
                                        disabled={!row.valid}
                                        value={
                                          catsForType.some((c) => c.id === row.categoryId)
                                            ? row.categoryId
                                            : catsForType[0].id
                                        }
                                        onChange={(e) =>
                                          handleRowCategoryChange(row, e.target.value)
                                        }
                                        className="max-w-[150px] rounded border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-1.5 py-0.5 text-[10px] text-[var(--ger-muted)] focus:border-[var(--ger-accent)] focus:outline-none"
                                      >
                                        {catsForType.map((cat) => (
                                          <option key={cat.id} value={cat.id}>
                                            {localizeCategoryName(cat, language)}
                                          </option>
                                        ))}
                                      </select>
                                    ) : null}
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    <select
                                      disabled={!row.valid}
                                      value={row.categoryId}
                                      onChange={(e) => handleRowCategoryChange(row, e.target.value)}
                                      className="max-w-[140px] rounded border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-1.5 py-1 text-[11px] text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                                    >
                                      {catsForType.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                          {localizeCategoryName(cat, language)}
                                        </option>
                                      ))}
                                    </select>
                                    {row.valid ? (
                                      <span
                                        className={`text-[10px] font-medium whitespace-nowrap ${
                                          isAutoMatched
                                            ? 'text-[var(--ger-positive)]'
                                            : isManuallyEdited
                                              ? 'text-[var(--ger-muted)]'
                                              : 'text-[var(--ger-warning)]'
                                        }`}
                                      >
                                        {isAutoMatched
                                          ? t.csvAutoBadge
                                          : !isManuallyEdited
                                            ? t.csvReviewBadge
                                            : ''}
                                      </span>
                                    ) : null}
                                  </div>
                                )}
                              </td>
                              <td
                                className={`py-2 pr-3 pl-2 text-right font-semibold font-num tabular-nums whitespace-nowrap ${
                                  row.type === 'income'
                                    ? 'text-[var(--ger-positive)]'
                                    : row.type === 'transfer'
                                      ? 'text-[var(--ger-ink-secondary)]'
                                      : 'text-[var(--ger-negative)]'
                                }`}
                              >
                                {row.valid
                                  ? formatCurrency(
                                      row.type === 'income'
                                        ? row.amount
                                        : row.type === 'transfer' && row.toAccountId
                                          ? row.amount
                                          : -row.amount,
                                      resolvedCsvCurrency,
                                      { showSign: row.type === 'income' }
                                    )
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] px-6 py-4">
              <button
                type="button"
                disabled={importingCsv}
                onClick={() => setCsvModalOpen(false)}
                className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
              >
                {tAll.confirm.cancel}
              </button>
              <button
                type="button"
                disabled={importingCsv || readyRows.length === 0 || !resolvedCsvAccountId}
                onClick={() => void handleConfirmCsvImport()}
                className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-45 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {importingCsv ? t.csvImportingBtn : t.csvImportConfirmBtn(readyRows.length)}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

