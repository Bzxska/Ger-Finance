import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import {
  Account,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  PeriodMode,
  Transaction,
  TransactionFilters,
  TransactionType,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  computePeriodDaysInfo,
  convertCurrency,
  filterTransactions,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  formatWeekRangeLabel,
  getPeriodDateRange,
  getTransactionCurrency,
  isCountedExpenseTransaction,
  normalizeISODateToMonthDays,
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
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  paydayDay: number;
  language: LanguageCode;
  periodMode: PeriodMode;
  selectedMonth: string;
  selectedWeekStartISO: string;
  onChangePeriodMode: (mode: PeriodMode) => void;
  onChangeMonth: (monthKey: string) => void;
  onChangeWeekStartISO: (weekStartISO: string) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestDeleteTransaction: (tx: Transaction) => void;
}

const INITIAL_FILTERS: TransactionFilters = {
  search: '',
  type: 'all',
  categoryId: '',
  accountId: '',
  startDate: '',
  endDate: '',
};

export function TransactionsView({
  accounts,
  categories,
  transactions,
  currency,
  exchangeRates,
  paydayDay,
  language,
  periodMode,
  selectedMonth,
  selectedWeekStartISO,
  onChangePeriodMode,
  onChangeMonth,
  onChangeWeekStartISO,
  onAddTransaction,
  onEditTransaction,
  onRequestDeleteTransaction,
}: TransactionsViewProps) {
  const [filters, setFilters] = useState<TransactionFilters>(INITIAL_FILTERS);
  const [periodScope, setPeriodScope] = useState<'all' | PeriodMode>('all');
  const tAll = getTranslations(language);
  const t = tAll.transactions;
  const td = tAll.dashboard;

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
    const startDate =
      filters.startDate && filters.startDate > range.startISO ? filters.startDate : range.startISO;
    const endDate =
      filters.endDate && filters.endDate < range.endISO ? filters.endDate : range.endISO;
    return {
      ...filters,
      startDate,
      endDate,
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
    filters.endDate !== '';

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ger-ink)]">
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

        <div className="flex flex-wrap items-center gap-3">
          {/* Period Scope Switcher: All | Weekly | Monthly */}
          <div
            role="group"
            aria-label={t.periodFilterLabel}
            className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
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
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
            <div className="inline-flex items-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)]">
              <button
                type="button"
                onClick={() => handleStepPeriod(-1)}
                aria-label={periodScope === 'weekly' ? td.prevWeek : td.prevMonth}
                className="p-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-l-lg transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="px-3 py-1 text-center min-w-[148px] whitespace-nowrap font-num tabular-nums">
                <div className="text-xs font-medium text-[var(--ger-ink)]">{activePeriodLabel}</div>
                {periodDaysBadge ? (
                  <div className="text-[10px] text-[var(--ger-muted)]">{periodDaysBadge}</div>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => handleStepPeriod(1)}
                aria-label={periodScope === 'weekly' ? td.nextWeek : td.nextMonth}
                className="p-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-r-lg transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tAll.nav.addTransaction}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <section
        aria-label={t.title}
        className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-4 space-y-3"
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
              className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2 pl-9 pr-3 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label={tAll.txModal.typeLabel}
            className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1 shrink-0 overflow-x-auto"
          >
            {(['all', 'expense', 'income', 'transfer'] as Array<'all' | TransactionType>).map(
              (txType) => {
                const active = filters.type === txType;
                return (
                  <button
                    key={txType}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, type: txType }))}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-category" className="block text-[11px] text-[var(--ger-muted)] mb-1">
              {t.category}
            </label>
            <select
              id="filter-category"
              value={filters.categoryId}
              onChange={(e) => setFilters((f) => ({ ...f, categoryId: e.target.value }))}
              className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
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
              className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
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
            <label htmlFor="filter-start-date" className="block text-[11px] text-[var(--ger-muted)] mb-1">
              {t.fromDate}
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  startDate: e.target.value ? normalizeISODateToMonthDays(e.target.value) : '',
                }))
              }
              className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="block text-[11px] text-[var(--ger-muted)] mb-1">
              {t.toDate}
            </label>
            <div className="flex items-center gap-2">
              <input
                id="filter-end-date"
                type="date"
                value={filters.endDate}
                onChange={(e) =>
                  setFilters((f) => ({
                    ...f,
                    endDate: e.target.value ? normalizeISODateToMonthDays(e.target.value) : '',
                  }))
                }
                className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-xs text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
              />
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  aria-label={t.resetFilters}
                  title={t.resetFilters}
                  className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-2 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Ledger Content */}
      <section className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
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
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tAll.dashboard.logFirstTransaction}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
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
                    <th className="py-3.5 pl-4 pr-6 text-right">{t.colActions}</th>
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
                        <td className="py-3 pl-4 pr-6 text-right whitespace-nowrap">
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
                      <div className="flex items-center gap-2">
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
    </div>
  );
}
