import { useState } from 'react';
import {
  Account,
  Budget,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  Loan,
  PeriodMode,
  Subscription,
  Transaction,
  TransactionFilters,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  computeCategoryBreakdown,
  computeFixedVsDiscretionaryBreakdown,
  computePeriodDaysInfo,
  convertCurrency,
  formatCurrency,
  formatMonthLabel,
  formatWeekRangeLabel,
  getPeriodDateRange,
  getTransactionCurrency,
  isCountedExpenseTransaction,
  shiftMonthKey,
  shiftWeekStartISO,
} from '../utils/finance';
import {
  formatPeriodDaysBadge,
  getTranslations,
} from '../utils/i18n';
import { ChevronLeft, ChevronRight, TrendingUp, PieChart, Store, Calendar, Activity } from 'lucide-react';

interface BudgetsViewProps {
  budgets: Budget[];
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
  subscriptions?: Subscription[];
  loans?: Loan[];
  onDrillDownTransactions?: (
    partial: Partial<TransactionFilters>,
    periodScope?: 'all' | PeriodMode
  ) => void;
  onSaveBudget?: any;
  onRequestDeleteBudget?: any;
}

export function BudgetsView({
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
  onChangePeriodMode,
  onChangeMonth,
  onChangeWeekStartISO,
  onDrillDownTransactions,
}: BudgetsViewProps) {
  const [insightTab, setInsightTab] = useState<'categories' | 'merchants' | 'weekdays'>('categories');

  const tAll = getTranslations(language);
  const isMn = language === 'mn';

  const accountCurrencies = buildAccountCurrencyMap(accounts, currency);
  const range = getPeriodDateRange(
    periodMode,
    selectedMonth,
    selectedWeekStartISO,
    paydayDay
  );

  const periodLabel =
    periodMode === 'weekly'
      ? formatWeekRangeLabel(selectedWeekStartISO, language)
      : formatMonthLabel(selectedMonth, false, language, paydayDay);

  const periodDaysInfo = computePeriodDaysInfo(
    periodMode,
    selectedMonth,
    selectedWeekStartISO,
    paydayDay
  );
  const periodDaysBadge = formatPeriodDaysBadge(periodDaysInfo, language);

  const handleStepPeriod = (delta: number) => {
    if (periodMode === 'weekly') {
      onChangeWeekStartISO(shiftWeekStartISO(selectedWeekStartISO, delta));
    } else {
      onChangeMonth(shiftMonthKey(selectedMonth, delta));
    }
  };

  // Filter counted expense transactions in period range
  const periodTxs = transactions.filter((tx) => {
    if (!isCountedExpenseTransaction(tx)) return false;
    return tx.date >= range.startISO && tx.date <= range.endISO;
  });

  const totalSpent = periodTxs.reduce((sum, tx) => {
    const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
    return sum + convertCurrency(tx.amount, txCur, currency, exchangeRates);
  }, 0);

  const daysInPeriod = Math.max(1, periodDaysInfo.totalDays);
  const avgDailySpend = totalSpent / daysInPeriod;

  const categoryBreakdown = computeCategoryBreakdown(
    transactions,
    categories,
    selectedMonth,
    language,
    periodMode,
    selectedWeekStartISO,
    { accounts, displayCurrency: currency, exchangeRates, paydayDay }
  );

  const costStructure = computeFixedVsDiscretionaryBreakdown(
    transactions,
    subscriptions,
    loans,
    selectedMonth,
    periodMode,
    selectedWeekStartISO,
    { accounts, displayCurrency: currency, exchangeRates, paydayDay }
  );

  // Merchant Aggregation
  const merchantMap = new Map<string, { name: string; amount: number; count: number }>();
  for (const tx of periodTxs) {
    const name = tx.merchant.trim() || (isMn ? 'Тодорхойгүй' : 'Unspecified');
    const key = name.toLowerCase();
    const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
    const amt = convertCurrency(tx.amount, txCur, currency, exchangeRates);
    const existing = merchantMap.get(key) ?? { name, amount: 0, count: 0 };
    existing.amount += amt;
    existing.count += 1;
    merchantMap.set(key, existing);
  }
  const merchants = Array.from(merchantMap.values()).sort((a, b) => b.amount - a.amount);

  // Weekday Aggregation
  const weekdayNames = isMn
    ? ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням']
    : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  for (const tx of periodTxs) {
    const d = new Date(tx.date + 'T00:00:00');
    let jsDay = d.getDay(); // 0 is Sunday
    let idx = jsDay === 0 ? 6 : jsDay - 1; // convert to Monday=0
    const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
    const amt = convertCurrency(tx.amount, txCur, currency, exchangeRates);
    weekdayTotals[idx] += amt;
  }
  const maxWeekdayTotal = Math.max(1, ...weekdayTotals);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ger-ink)]">
            {isMn ? 'Ухаалаг зарцуулалтын дүн шинжилгээ' : 'Smart Spending Insights & Trends'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--ger-muted)]">
            <span>{isMn ? 'Таны санхүүгийн зардлын нарийвчилсан задаргаа' : 'Detailed breakdown of your spending habits & patterns'}</span>
            {periodDaysBadge ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[var(--ger-ink-secondary)] font-num tabular-nums">
                  {periodDaysBadge}
                </span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
          >
            {(
              [
                { id: 'weekly', label: tAll.dashboard.periodWeekly },
                { id: 'monthly', label: tAll.dashboard.periodMonthly },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePeriodMode(opt.id)}
                aria-pressed={periodMode === opt.id}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  periodMode === opt.id
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                    : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)]">
            <button
              type="button"
              onClick={() => handleStepPeriod(-1)}
              className="p-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-l-lg transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="px-3 py-1 text-center min-w-[152px] whitespace-nowrap font-num tabular-nums">
              <div className="text-xs font-medium text-[var(--ger-ink)]">{periodLabel}</div>
              {periodDaysBadge ? (
                <div className="text-[10px] text-[var(--ger-muted)]">{periodDaysBadge}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => handleStepPeriod(1)}
              className="p-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-r-lg transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs text-[var(--ger-muted)]">
            <span>{isMn ? 'Нийт зарцуулсан' : 'Total Spent'}</span>
            <PieChart className="h-4 w-4 text-[var(--ger-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(totalSpent, currency)}
          </div>
          <div className="mt-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {periodTxs.length} {isMn ? 'гүйлгээ бүртгэгдсэн' : 'transactions recorded'}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs text-[var(--ger-muted)]">
            <span>{isMn ? 'Өдрийн дундаж зардал' : 'Average Daily Spend'}</span>
            <Activity className="h-4 w-4 text-[var(--ger-positive)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(avgDailySpend, currency)}
          </div>
          <div className="mt-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {isMn ? `${daysInPeriod} хоногт тооцсон` : `over ${daysInPeriod} days`}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs text-[var(--ger-muted)]">
            <span>{isMn ? 'Тогтмол / Хувьсах харьцаа' : 'Fixed vs Discretionary'}</span>
            <TrendingUp className="h-4 w-4 text-[var(--ger-ink-secondary)]" />
          </div>
          <div className="mt-2 text-2xl font-bold text-[var(--ger-ink)] font-num tabular-nums">
            {Math.round(costStructure.fixedSharePct)}% / {Math.round(costStructure.discretionarySharePct)}%
          </div>
          <div className="mt-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {formatCurrency(costStructure.fixedAmount, currency)} {isMn ? 'тогтмол' : 'fixed'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[var(--ger-border)] flex items-center gap-6">
        {[
          { id: 'categories', label: isMn ? 'Ангиллын задаргаа' : 'Category Breakdown', icon: PieChart },
          { id: 'merchants', label: isMn ? 'Худалдаачид / Түншүүд' : 'Top Merchants', icon: Store },
          { id: 'weekdays', label: isMn ? 'Гараг өдрийн чиг хандлага' : 'Weekday Spending', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = insightTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setInsightTab(tab.id as any)}
              className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--ger-accent)] text-[var(--ger-ink)]'
                  : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6">
        {insightTab === 'categories' && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[var(--ger-ink)]">
              {isMn ? 'Зардлын ангиллууд' : 'Spending by Category'}
            </h3>
            {categoryBreakdown.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ger-muted)]">
                {isMn ? 'Энэ хугацаанд зардлын ангилал олдсонгүй.' : 'No expense categories found for this period.'}
              </div>
            ) : (
              <div className="space-y-2">
                {categoryBreakdown.map((item) => (
                  <button
                    key={item.categoryId}
                    type="button"
                    onClick={() =>
                      onDrillDownTransactions?.({ categoryId: item.categoryId }, periodMode)
                    }
                    className={`w-full text-left space-y-1.5 rounded-lg p-2 -mx-2 transition-colors ${
                      onDrillDownTransactions
                        ? 'hover:bg-[var(--ger-hover)]/70 cursor-pointer'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-xs shrink-0"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="font-medium text-[var(--ger-ink)]">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-3 font-num tabular-nums">
                        <span className="text-[var(--ger-muted)]">{item.sharePct.toFixed(1)}%</span>
                        <span className="font-semibold text-[var(--ger-ink)]">
                          {formatCurrency(item.amount, currency)}
                        </span>
                        {onDrillDownTransactions ? (
                          <ChevronRight className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
                        ) : null}
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--ger-track)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, item.sharePct)}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {insightTab === 'merchants' && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[var(--ger-ink)]">
              {isMn ? 'Хамгийн их зарцуулсан газрууд / түншүүд' : 'Top Merchants & Payees'}
            </h3>
            {merchants.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--ger-muted)]">
                {isMn ? 'Энэ хугацаанд гүйлгээ олдсонгүй.' : 'No transactions found for this period.'}
              </div>
            ) : (
              <div className="divide-y divide-[var(--ger-border)]">
                {merchants.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onDrillDownTransactions?.({ search: m.name }, periodMode)}
                    className={`w-full flex items-center justify-between py-3 px-2 -mx-2 rounded-lg text-left text-xs transition-colors ${
                      onDrillDownTransactions
                        ? 'hover:bg-[var(--ger-hover)]/70 cursor-pointer'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--ger-recessed)] font-semibold text-[var(--ger-muted)] font-num">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-medium text-[var(--ger-ink)]">{m.name}</div>
                        <div className="text-[11px] text-[var(--ger-muted)]">
                          {m.count} {m.count === 1 ? (isMn ? 'гүйлгээ' : 'transaction') : (isMn ? 'гүйлгээ' : 'transactions')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-semibold text-[var(--ger-ink)] font-num tabular-nums text-sm">
                      <span>{formatCurrency(m.amount, currency)}</span>
                      {onDrillDownTransactions ? (
                        <ChevronRight className="h-3.5 w-3.5 text-[var(--ger-muted)]" aria-hidden="true" />
                      ) : null}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {insightTab === 'weekdays' && (
          <div className="space-y-5">
            <h3 className="text-sm font-semibold text-[var(--ger-ink)]">
              {isMn ? 'Гараг өдрөөрх зарцуулалтын хуваарь' : 'Spending Pattern by Weekday'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-3">
              {weekdayNames.map((dayName, idx) => {
                const amt = weekdayTotals[idx];
                const pct = Math.round((amt / maxWeekdayTotal) * 100);
                return (
                  <div
                    key={dayName}
                    className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 p-4 flex flex-col justify-between space-y-3 text-center"
                  >
                    <div className="text-xs font-medium text-[var(--ger-muted)]">{dayName}</div>
                    <div className="flex h-28 items-end justify-center">
                      <div
                        className="w-8 rounded-t-lg bg-[var(--ger-accent)] transition-all duration-300"
                        style={{ height: `${Math.max(8, pct)}%` }}
                        title={`${formatCurrency(amt, currency)}`}
                      />
                    </div>
                    <div className="text-xs font-semibold text-[var(--ger-ink)] font-num tabular-nums truncate">
                      {formatCurrency(amt, currency)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
