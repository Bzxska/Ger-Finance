import { useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Minus,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Account,
  Category,
  CurrencyCode,
  DashboardPeriodMode,
  ExchangeRatesMap,
  Goal,
  LanguageCode,
  Loan,
  PeriodMode,
  Subscription,
  Transaction,
  TransactionFilters,
  TransactionInput,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computeFixedVsDiscretionaryBreakdown,
  computeMonthlySeries,
  computePeriodDaysInfo,
  convertCurrency,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  formatWeekRangeLabel,
  formatYearLabel,
  getEffectiveGoalCurrentAmount,
  getNormalizedRecurringFrequency,
  getNormalizedRecurringKind,
  getNormalizedWeekday,
  getTransactionCurrency,
  getUpcomingRenewalAlerts,
  isCountedExpenseTransaction,
  shiftMonthKey,
  shiftWeekStartISO,
  sortTransactionsDesc,
} from '../utils/finance';
import {
  formatPeriodDaysBadge,
  getTranslations,
  localizeCategoryName,
  localizeRecurringGroup,
  localizeWeekday,
} from '../utils/i18n';
import {
  AccountCardsDeck,
  CashFlowAreaChart,
  RefinedSpendingDonut,
} from './Charts';

interface DashboardViewProps {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  subscriptions: Subscription[];
  goals: Goal[];
  loans: Loan[];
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
  onQuickAdd: (prefill?: Partial<TransactionInput>) => void;
  onEditTransaction: (tx: Transaction) => void;
  onViewAllTransactions: () => void;
  onManageSubscriptions: () => void;
  onManageGoalsLoans: () => void;
  onManageAccounts: () => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
  onDrillDownTransactions?: (
    partial: Partial<TransactionFilters>,
    periodScope?: 'all' | PeriodMode
  ) => void;
}

function DeltaReadout({
  pct,
  language,
  periodMode,
  invertSentiment = false,
  compact = false,
}: {
  pct: number | null;
  language: LanguageCode;
  periodMode: DashboardPeriodMode;
  invertSentiment?: boolean;
  compact?: boolean;
}) {
  const t = getTranslations(language).dashboard;
  if (periodMode === 'all') {
    return compact ? null : (
      <span className="text-xs text-[var(--ger-subtle)]">{t.allTimeBaseline}</span>
    );
  }

  const baselineText =
    periodMode === 'weekly'
      ? t.noPrevWeekBaseline
      : periodMode === 'yearly'
        ? t.noPrevYearBaseline
        : t.noPrevBaseline;
  const vsPrevText =
    periodMode === 'weekly'
      ? t.vsPrevWeek
      : periodMode === 'yearly'
        ? t.vsPrevYear
        : t.vsPrevMonth;

  if (pct === null) {
    return compact ? null : (
      <span className="text-xs text-[var(--ger-subtle)]">{baselineText}</span>
    );
  }

  const absStr = `${Math.abs(pct).toFixed(1)}%`;
  if (Math.abs(pct) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
        <Minus className="h-3 w-3" aria-hidden="true" />
        <span>{compact ? '0.0%' : `0.0% ${vsPrevText}`}</span>
      </span>
    );
  }

  const isUp = pct > 0;
  const isPositiveOutcome = invertSentiment ? !isUp : isUp;
  const colorClass = isPositiveOutcome
    ? 'text-[var(--ger-positive)]'
    : 'text-[var(--ger-negative)]';
  const Icon = isUp ? TrendingUp : TrendingDown;

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-num tabular-nums ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {isUp ? '+' : '-'}
        {absStr}
        {compact ? '' : ` ${vsPrevText}`}
      </span>
    </span>
  );
}

type DesktopInsightTab = 'spending' | 'structure' | 'wealth';
type MobileDeckTab = 'trend' | 'breakdown' | 'accounts' | 'health';

export function DashboardView({
  accounts,
  categories,
  transactions,
  subscriptions,
  goals,
  loans,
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
  onQuickAdd,
  onEditTransaction,
  onViewAllTransactions,
  onManageSubscriptions,
  onManageGoalsLoans,
  onManageAccounts,
  onRecordSubscriptionPayment,
  onDrillDownTransactions,
}: DashboardViewProps) {
  const [dashboardPeriod, setDashboardPeriod] = useState<DashboardPeriodMode>(periodMode);
  const [insightTab, setInsightTab] = useState<DesktopInsightTab>('spending');
  const [mobileDeckTab, setMobileDeckTab] = useState<MobileDeckTab>('trend');
  const [hideBalances, setHideBalances] = useState(false);

  const handleSelectDashboardPeriod = (nextMode: DashboardPeriodMode) => {
    setDashboardPeriod(nextMode);
    if (nextMode === 'weekly' || nextMode === 'monthly') {
      onChangePeriodMode(nextMode);
    }
  };

  const tAll = getTranslations(language);
  const t = tAll.dashboard;

  const accountCurrencies = buildAccountCurrencyMap(accounts, currency);
  const metrics = computeDashboardMetrics(
    accounts,
    transactions,
    selectedMonth,
    dashboardPeriod,
    selectedWeekStartISO,
    {
      displayCurrency: currency,
      exchangeRates,
      paydayDay,
      loans,
      goals,
    }
  );
  const cashFlowSeries = computeMonthlySeries(
    transactions,
    selectedMonth,
    6,
    language,
    dashboardPeriod,
    selectedWeekStartISO,
    {
      accounts,
      displayCurrency: currency,
      exchangeRates,
      paydayDay,
    }
  );
  const categoryBreakdown = computeCategoryBreakdown(
    transactions,
    categories,
    selectedMonth,
    language,
    dashboardPeriod,
    selectedWeekStartISO,
    {
      accounts,
      displayCurrency: currency,
      exchangeRates,
      paydayDay,
    }
  );
  const costStructure = computeFixedVsDiscretionaryBreakdown(
    transactions,
    subscriptions,
    loans,
    selectedMonth,
    dashboardPeriod,
    selectedWeekStartISO,
    {
      accounts,
      displayCurrency: currency,
      exchangeRates,
      paydayDay,
    }
  );

  const totalGoalsSaved = goals.reduce(
    (sum, g) =>
      sum +
      convertCurrency(
        getEffectiveGoalCurrentAmount(g, accounts, exchangeRates, currency),
        g.currency ?? currency,
        currency,
        exchangeRates
      ),
    0
  );
  const totalGoalsTarget = goals.reduce(
    (sum, g) => sum + convertCurrency(g.targetAmount, g.currency ?? currency, currency, exchangeRates),
    0
  );
  const goalOverallPct =
    totalGoalsTarget > 0 ? Math.min(100, Math.round((totalGoalsSaved / totalGoalsTarget) * 100)) : 0;

  const remainingLoanDebt = loans.reduce(
    (sum, l) => sum + convertCurrency(l.remainingBalance, l.currency ?? currency, currency, exchangeRates),
    0
  );
  const monthlyLoanService = loans
    .filter((l) => l.remainingBalance > 0)
    .reduce(
      (sum, l) => sum + convertCurrency(l.monthlyPayment, l.currency ?? currency, currency, exchangeRates),
      0
    );

  const savingsRatePct =
    metrics.monthlyIncome > 0
      ? Math.round((metrics.monthlyNetCashFlow / metrics.monthlyIncome) * 100)
      : null;

  const recentTxs = sortTransactionsDesc(transactions).slice(0, 6);
  const upcomingRenewals = getUpcomingRenewalAlerts(subscriptions, new Date(), transactions);

  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const yearLabel = formatYearLabel(selectedMonth, language);
  const periodLabel =
    dashboardPeriod === 'weekly'
      ? formatWeekRangeLabel(selectedWeekStartISO, language)
      : dashboardPeriod === 'yearly'
        ? yearLabel
        : dashboardPeriod === 'all'
          ? t.periodAllTime
          : formatMonthLabel(selectedMonth, false, language, paydayDay);
  const periodDaysInfo = computePeriodDaysInfo(
    dashboardPeriod,
    selectedMonth,
    selectedWeekStartISO,
    paydayDay
  );
  const periodDaysBadge = formatPeriodDaysBadge(
    periodDaysInfo,
    language,
    dashboardPeriod === 'yearly'
  );
  const activeAccountsCount = accounts.filter((a) => !a.archived).length;
  const primaryAccount = accounts.find((a) => !a.archived);

  const handleStepPeriod = (delta: number) => {
    if (dashboardPeriod === 'weekly') {
      onChangeWeekStartISO(shiftWeekStartISO(selectedWeekStartISO, delta));
    } else if (dashboardPeriod === 'yearly') {
      onChangeMonth(shiftMonthKey(selectedMonth, delta * 12));
    } else if (dashboardPeriod === 'monthly') {
      onChangeMonth(shiftMonthKey(selectedMonth, delta));
    }
  };

  const formatAmt = (val: number, cur: CurrencyCode = currency, opts?: { showSign?: boolean }) =>
    hideBalances ? '••••••' : formatCurrency(val, cur, opts);

  const incomeCardTitle =
    dashboardPeriod === 'weekly'
      ? t.weeklyIncome
      : dashboardPeriod === 'yearly'
        ? t.yearlyIncome
        : dashboardPeriod === 'all'
          ? t.allTimeIncome
          : t.monthlyIncome;

  const expensesCardTitle =
    dashboardPeriod === 'weekly'
      ? t.weeklyExpenses
      : dashboardPeriod === 'yearly'
        ? t.yearlyExpenses
        : dashboardPeriod === 'all'
          ? t.allTimeExpenses
          : t.monthlyExpenses;

  const netCashFlowCardTitle =
    dashboardPeriod === 'weekly'
      ? t.weeklyNetCashFlow
      : dashboardPeriod === 'yearly'
        ? t.yearlyNetCashFlow
        : dashboardPeriod === 'all'
          ? t.allTimeNetCashFlow
          : t.monthlyNetCashFlow;

  const prevAriaLabel =
    dashboardPeriod === 'weekly'
      ? t.prevWeek
      : dashboardPeriod === 'yearly'
        ? t.prevYear
        : t.prevMonth;

  const nextAriaLabel =
    dashboardPeriod === 'weekly'
      ? t.nextWeek
      : dashboardPeriod === 'yearly'
        ? t.nextYear
        : t.nextMonth;

  const handleCategoryDrill = onDrillDownTransactions
    ? (categoryId: string) =>
        onDrillDownTransactions(
          { categoryId },
          dashboardPeriod === 'weekly' || dashboardPeriod === 'monthly'
            ? dashboardPeriod
            : 'all'
        )
    : undefined;

  const renderCostStructureContent = () => (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-[var(--ger-muted)]">{t.fixedVsDiscretionarySub(periodLabel)}</p>
        {costStructure.totalExpenses > 0 ? (
          <span className="text-xs font-medium text-[var(--ger-ink)] font-num tabular-nums">
            {formatAmt(costStructure.totalExpenses)}
          </span>
        ) : null}
      </div>

      {costStructure.totalExpenses === 0 ? (
        <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 px-4 text-center">
          <p className="text-xs text-[var(--ger-muted)]">{t.noExpenseStructure}</p>
        </div>
      ) : (
        <div className="space-y-5">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)]"
            role="img"
            aria-label={`${t.fixedCostsLabel} ${costStructure.fixedSharePct.toFixed(0)}%, ${t.discretionaryLabel} ${costStructure.discretionarySharePct.toFixed(0)}%`}
          >
            <div
              className="h-full bg-[var(--ger-accent)] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, costStructure.fixedSharePct))}%` }}
            />
            <div
              className="h-full bg-[var(--ger-muted)]/55 transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, costStructure.discretionarySharePct))}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="border-t border-[var(--ger-border)] pt-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                <span className="font-medium text-[var(--ger-accent)] truncate">
                  {t.fixedCostsLabel}
                </span>
                <span className="font-num tabular-nums shrink-0">
                  {Math.round(costStructure.fixedSharePct)}%
                </span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                {formatAmt(costStructure.fixedAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ger-muted)]">
                {t.fixedCountNote(costStructure.fixedCount)}
              </p>
            </div>

            <div className="border-t border-[var(--ger-border)] pt-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                <span className="font-medium text-[var(--ger-ink-secondary)] truncate">
                  {t.discretionaryLabel}
                </span>
                <span className="font-num tabular-nums shrink-0">
                  {Math.round(costStructure.discretionarySharePct)}%
                </span>
              </div>
              <p className="mt-1.5 text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                {formatAmt(costStructure.discretionaryAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--ger-muted)]">
                {t.discretionaryCountNote(costStructure.discretionaryCount)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderWealthContent = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="border-t border-[var(--ger-border)] pt-3">
          <p className="text-xs text-[var(--ger-muted)]">{t.totalAssetsLabel}</p>
          <p className="mt-1 text-base font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatAmt(metrics.totalAssets)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
            {t.acrossAccounts(activeAccountsCount)}
          </p>
        </div>

        <div className="border-t border-[var(--ger-border)] pt-3">
          <p className="text-xs text-[var(--ger-muted)]">{t.remainingLoanDebt}</p>
          <p
            className={`mt-1 text-base font-semibold font-num tabular-nums ${
              remainingLoanDebt > 0 ? 'text-[var(--ger-negative)]' : 'text-[var(--ger-ink)]'
            }`}
          >
            {hideBalances
              ? '••••••'
              : remainingLoanDebt > 0
                ? `-${formatCurrency(remainingLoanDebt, currency)}`
                : formatCurrency(0, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
            {monthlyLoanService > 0
              ? `${formatAmt(monthlyLoanService)}${tAll.subscriptions.perMonthSuffix}`
              : '—'}
          </p>
        </div>

        <div className="border-t border-[var(--ger-border)] pt-3">
          <p className="text-xs text-[var(--ger-muted)]">{t.totalGoalsSaved}</p>
          <p className="mt-1 text-base font-semibold text-[var(--ger-positive)] font-num tabular-nums">
            {formatAmt(totalGoalsSaved)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
            {goals.length > 0 ? `${goalOverallPct}% · ${formatAmt(totalGoalsTarget)}` : '—'}
          </p>
        </div>

        <div className="border-t border-[var(--ger-border)] pt-3">
          <p className="text-xs text-[var(--ger-muted)]">{t.availableAfterGoalsLabel}</p>
          <p className="mt-1 text-base font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatAmt(metrics.totalAssets - totalGoalsSaved)}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
            {t.netWorth}: {formatAmt(metrics.netWorth)}
          </p>
        </div>
      </div>

      {goals.length > 0 ? (
        <div className="pt-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)]">
            <div
              className="h-full rounded-full bg-[var(--ger-positive)] transition-all duration-300"
              style={{ width: `${goalOverallPct}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className="pt-1 flex justify-end">
        <button
          type="button"
          onClick={onManageGoalsLoans}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors cursor-pointer"
        >
          <span>{t.openGoalsTab}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  const renderTransactionRows = (limit: number) => {
    const slice = recentTxs.slice(0, limit);
    if (slice.length === 0) {
      return (
        <div className="px-5 py-10 text-center">
          <p className="text-sm font-medium text-[var(--ger-ink-secondary)]">
            {t.noTransactionsYet}
          </p>
          <p className="mt-1 text-xs text-[var(--ger-muted)] max-w-xs mx-auto">
            {t.noTransactionsHint}
          </p>
          <button
            type="button"
            onClick={() => onQuickAdd()}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.logFirstTransaction}</span>
          </button>
        </div>
      );
    }

    return (
      <div className="divide-y divide-[var(--ger-border)]">
        {slice.map((tx) => {
          const catObj = categoryMap.get(tx.categoryId);
          const catLabel =
            tx.type === 'transfer'
              ? tx.categoryId !== 'transfer' && catObj
                ? `${t.transferLabel} · ${localizeCategoryName(catObj, language)}`
                : t.transferLabel
              : catObj
                ? localizeCategoryName(catObj, language)
                : t.uncategorized;
          const accLabel = accountMap.get(tx.accountId) ?? '—';
          const toAccLabel = tx.toAccountId ? accountMap.get(tx.toAccountId) ?? '' : '';
          const accountDisplay =
            tx.type === 'transfer'
              ? toAccLabel
                ? `${accLabel} → ${toAccLabel}`
                : `${accLabel} → ${tAll.transactions.externalRecipient}`
              : accLabel;

          const txCur = getTransactionCurrency(tx, accountCurrencies, currency);
          const showApprox = txCur !== currency;
          const convertedTxAmt = showApprox
            ? convertCurrency(tx.amount, txCur, currency, exchangeRates)
            : tx.amount;

          const isDebit = isCountedExpenseTransaction(tx);
          const amountColor =
            tx.type === 'income'
              ? 'text-[var(--ger-positive)]'
              : isDebit
                ? 'text-[var(--ger-ink)]'
                : 'text-[var(--ger-muted)]';
          const signedAmount =
            tx.type === 'income'
              ? formatAmt(tx.amount, txCur, { showSign: true })
              : isDebit
                ? formatAmt(-tx.amount, txCur)
                : formatAmt(tx.amount, txCur);
          const signedApprox =
            tx.type === 'income'
              ? formatAmt(convertedTxAmt, currency, { showSign: true })
              : isDebit
                ? formatAmt(-convertedTxAmt, currency)
                : formatAmt(convertedTxAmt, currency);

          const monogram = (tx.merchant || catLabel || '?').trim().slice(0, 1).toUpperCase();
          const avatarStyle =
            tx.type === 'income'
              ? 'border-emerald-400/25 bg-emerald-500/12 text-[var(--ger-positive)]'
              : tx.type === 'transfer'
                ? 'border-[var(--ger-border-strong)] bg-[var(--ger-accent-soft)] text-[var(--ger-accent)]'
                : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink-secondary)]';

          return (
            <button
              key={tx.id}
              type="button"
              onClick={() => onEditTransaction(tx)}
              className="w-full flex items-center justify-between gap-3.5 px-5 py-3.5 sm:px-6 text-left hover:bg-[var(--ger-hover)]/70 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-semibold ${avatarStyle}`}
                >
                  {tx.type === 'transfer' ? (
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  ) : tx.type === 'income' ? (
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  ) : (
                    monogram
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--ger-ink)]">
                    {tx.merchant}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ger-muted)] truncate">
                    <span className="truncate">{catLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="hidden sm:inline truncate">{accountDisplay}</span>
                    <span aria-hidden="true" className="hidden sm:inline">
                      ·
                    </span>
                    <span className="font-num tabular-nums shrink-0">
                      {formatDisplayDate(tx.date, language)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className={`block text-sm font-semibold font-num tabular-nums ${amountColor}`}>
                  {signedAmount}
                </span>
                {showApprox ? (
                  <span className="block text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                    {tAll.accounts.convertedApprox(signedApprox)}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  const renderRenewalsSection = () => {
    if (upcomingRenewals.length === 0) return null;
    return (
      <section
        aria-label={t.upcomingRenewals}
        className="rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ger-border)] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="h-4 w-4 text-[var(--ger-warning)] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[var(--ger-ink)] truncate">
                {t.upcomingRenewals}
              </h2>
              <p className="text-xs text-[var(--ger-muted)] truncate">
                {t.upcomingRenewalsHint(upcomingRenewals.length)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onManageSubscriptions}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.manageSubscriptions}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="divide-y divide-[var(--ger-border)]">
          {upcomingRenewals.map((st) => {
            const isIncome = getNormalizedRecurringKind(st.subscription) === 'income';
            const urgencyLabel = isIncome
              ? st.daysUntilRenewal === 0
                ? tAll.subscriptions.arrivesToday
                : st.daysUntilRenewal === 1
                  ? tAll.subscriptions.arrivesTomorrow
                  : tAll.subscriptions.arrivesInDays(st.daysUntilRenewal)
              : st.daysUntilRenewal === 0
                ? t.renewsToday
                : st.daysUntilRenewal === 1
                  ? t.renewsTomorrow
                  : t.renewsInDays(st.daysUntilRenewal);
            const urgencyColor = isIncome
              ? 'text-[var(--ger-positive)]'
              : st.daysUntilRenewal === 0
                ? 'text-[var(--ger-negative)]'
                : 'text-[var(--ger-warning)]';
            const subCur =
              st.subscription.currency ??
              (st.subscription.accountId ? accountCurrencies[st.subscription.accountId] : undefined) ??
              currency;
            const showApprox = subCur !== currency;
            const convertedSubAmt = showApprox
              ? convertCurrency(st.subscription.amount, subCur, currency, exchangeRates)
              : st.subscription.amount;

            return (
              <div
                key={st.subscription.id}
                className="flex flex-col gap-2.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-medium text-[var(--ger-ink)] truncate">
                      {st.subscription.name}
                    </span>
                    <span aria-hidden="true" className="text-[var(--ger-subtle)]">
                      ·
                    </span>
                    <span className={`text-xs font-medium ${urgencyColor}`}>{urgencyLabel}</span>
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ger-muted)]">
                    <span>{localizeRecurringGroup(st.subscription.group, language)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {getNormalizedRecurringFrequency(st.subscription) === 'weekly'
                        ? tAll.subscriptions.weeklyBadge(
                            localizeWeekday(getNormalizedWeekday(st.subscription), language)
                          )
                        : t.dueOnDay(st.subscription.billingDay)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-num tabular-nums">
                      {formatDisplayDate(st.nextRenewalDateISO, language)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <div className="text-left sm:text-right">
                    <p
                      className={`text-sm font-semibold font-num tabular-nums ${
                        isIncome ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-ink)]'
                      }`}
                    >
                      {isIncome ? '+' : ''}
                      {formatAmt(st.subscription.amount, subCur)}
                    </p>
                    {showApprox ? (
                      <p className="text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                        {tAll.accounts.convertedApprox(
                          `${isIncome ? '+' : ''}${formatAmt(convertedSubAmt)}`
                        )}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRecordSubscriptionPayment(st.subscription)}
                    className="h-9 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isIncome ? tAll.subscriptions.logIncomeAction : t.recordPayment}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* ================================================================= */}
      {/* MOBILE-FIRST VERDICT EXPERIENCE (< lg)                            */}
      {/* ================================================================= */}
      <div className="lg:hidden space-y-4">
        {/* Compact Period Controls */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label={tAll.transactions.periodFilterLabel}
              className="grid flex-1 grid-cols-4 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
            >
              {(
                [
                  { id: 'weekly', label: t.periodWeekly },
                  { id: 'monthly', label: t.periodMonthly },
                  { id: 'yearly', label: t.periodYearly },
                  { id: 'all', label: t.periodAllTime },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectDashboardPeriod(opt.id)}
                  aria-pressed={dashboardPeriod === opt.id}
                  className={`h-8 rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                    dashboardPeriod === opt.id
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHideBalances((v) => !v)}
              aria-label={hideBalances ? t.showBalances : t.hideBalances}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
            >
              {hideBalances ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {dashboardPeriod !== 'all' ? (
            <div className="flex h-10 items-center justify-between rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-1">
              <button
                type="button"
                onClick={() => handleStepPeriod(-1)}
                aria-label={prevAriaLabel}
                className="flex h-9 w-10 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="text-center font-num tabular-nums leading-tight min-w-0 px-2">
                <p className="text-xs font-medium text-[var(--ger-ink)] truncate">{periodLabel}</p>
                {periodDaysBadge ? (
                  <p className="text-[10px] text-[var(--ger-muted)]">{periodDaysBadge}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => handleStepPeriod(1)}
                aria-label={nextAriaLabel}
                className="flex h-9 w-10 items-center justify-center rounded-lg text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Single "Verdict" Hero Card — answers "Am I okay?" at a glance */}
        <section
          aria-label={t.netWorth}
          className="relative overflow-hidden rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-5 space-y-5"
        >
          {/* Soft theme-aware top light bloom */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-12 h-40 w-48 rounded-full blur-3xl"
            style={{ backgroundColor: 'var(--ger-card-glow)' }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px"
            style={{
              backgroundImage:
                'linear-gradient(to right, transparent, var(--ger-top-edge), transparent)',
            }}
          />

          <div className="relative">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ger-muted)]">{t.netWorth}</p>
              <span className="text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                {t.acrossAccounts(activeAccountsCount)}
              </span>
            </div>
            <p
              className={`mt-1.5 font-display text-[32px] leading-tight font-semibold font-num tabular-nums tracking-tight ${
                metrics.netWorth >= 0 ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-negative)]'
              }`}
            >
              {formatAmt(metrics.netWorth)}
            </p>
            {metrics.totalDebt > 0 ? (
              <p className="mt-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                {t.assetsMinusDebtSummary(
                  formatAmt(metrics.totalAssets),
                  formatAmt(metrics.totalDebt)
                )}
              </p>
            ) : null}
          </div>

          {/* Hairline 3-Column Period Strip (No nested cards!) */}
          <div className="grid grid-cols-3 gap-3 border-t border-[var(--ger-border)] pt-4">
            <div className="min-w-0">
              <p className="text-[11px] text-[var(--ger-muted)] truncate">{t.incomeLabel}</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ger-positive)] font-num tabular-nums truncate">
                {formatAmt(metrics.monthlyIncome)}
              </p>
            </div>

            <div className="min-w-0 border-l border-[var(--ger-border)] pl-3">
              <p className="text-[11px] text-[var(--ger-muted)] truncate">{t.expensesLabel}</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ger-ink)] font-num tabular-nums truncate">
                {formatAmt(metrics.monthlyExpenses)}
              </p>
            </div>

            <div className="min-w-0 border-l border-[var(--ger-border)] pl-3">
              <p className="text-[11px] text-[var(--ger-muted)] truncate">
                {language === 'mn' ? 'Цэвэр' : 'Net'}
              </p>
              <p
                className={`mt-1 text-sm font-semibold font-num tabular-nums truncate ${
                  metrics.monthlyNetCashFlow >= 0
                    ? 'text-[var(--ger-positive)]'
                    : 'text-[var(--ger-negative)]'
                }`}
              >
                {formatAmt(metrics.monthlyNetCashFlow, currency, { showSign: true })}
              </p>
            </div>
          </div>

          {/* 3 Thumb-Ready Quick Actions */}
          <div className="grid grid-cols-3 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() =>
                onQuickAdd({
                  type: 'expense',
                  accountId: primaryAccount?.id,
                  currency: primaryAccount?.currency,
                })
              }
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-ink)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ger-negative)] shrink-0" aria-hidden="true" />
              <span className="truncate">{t.quickExpenseBtn}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onQuickAdd({
                  type: 'income',
                  accountId: primaryAccount?.id,
                  currency: primaryAccount?.currency,
                })
              }
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-ink)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--ger-positive)] shrink-0" aria-hidden="true" />
              <span className="truncate">{t.quickIncomeBtn}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onQuickAdd({
                  type: 'transfer',
                  accountId: primaryAccount?.id,
                  currency: primaryAccount?.currency,
                })
              }
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-ink)] active:scale-[0.98] transition-transform cursor-pointer"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
              <span className="truncate">{t.quickTransferBtn}</span>
            </button>
          </div>
        </section>

        {/* Actionable Upcoming Renewals (only when present) */}
        {renderRenewalsSection()}

        {/* Mobile Tabbed Analytics Deck — one focused visualization at a time */}
        <section className="space-y-3">
          <div
            role="tablist"
            aria-label={t.title}
            className="grid grid-cols-4 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
          >
            {(
              [
                { id: 'trend', label: t.mobileTabTrend },
                { id: 'breakdown', label: t.mobileTabBreakdown },
                { id: 'accounts', label: t.mobileTabAccounts },
                { id: 'health', label: t.mobileTabHealth },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mobileDeckTab === tab.id}
                onClick={() => setMobileDeckTab(tab.id)}
                className={`h-9 rounded-lg px-1.5 text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                  mobileDeckTab === tab.id
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                    : 'text-[var(--ger-muted)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {mobileDeckTab === 'trend' ? (
            <CashFlowAreaChart
              data={cashFlowSeries}
              currency={currency}
              language={language}
              periodMode={dashboardPeriod}
              selectedYearLabel={yearLabel}
              headlineAmount={metrics.monthlyNetCashFlow}
              headlineLabel={netCashFlowCardTitle}
              deltaSlot={
                <DeltaReadout
                  pct={metrics.netCashFlowDeltaPct}
                  language={language}
                  periodMode={dashboardPeriod}
                  compact
                />
              }
              hideBalances={hideBalances}
              compact
            />
          ) : mobileDeckTab === 'breakdown' ? (
            <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                  {t.spendingBreakdown}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                  {t.categoryDistFor(periodLabel)}
                </p>
              </div>
              <RefinedSpendingDonut
                items={categoryBreakdown}
                currency={currency}
                periodLabel={periodLabel}
                language={language}
                hideBalances={hideBalances}
                onSelectCategory={handleCategoryDrill}
              />
            </div>
          ) : mobileDeckTab === 'accounts' ? (
            <AccountCardsDeck
              accounts={accounts}
              currency={currency}
              exchangeRates={exchangeRates}
              language={language}
              hideBalances={hideBalances}
              onQuickAdd={onQuickAdd}
              onManageAccounts={onManageAccounts}
            />
          ) : (
            <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 space-y-6">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] mb-3">
                  {t.fixedVsDiscretionary}
                </h2>
                {renderCostStructureContent()}
              </div>
              <div className="border-t border-[var(--ger-border)] pt-5">
                <h2 className="font-display text-base font-semibold text-[var(--ger-ink)] mb-3">
                  {t.savingsAndDebtTitle}
                </h2>
                {renderWealthContent()}
              </div>
            </div>
          )}
        </section>

        {/* Progressive-Disclosure Recent Activity (Latest 5) */}
        <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-[var(--ger-ink)]">
              {t.recentTransactions}
            </h2>
            <button
              type="button"
              onClick={onViewAllTransactions}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.viewFullLedger}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {renderTransactionRows(5)}
        </section>
      </div>

      {/* ================================================================= */}
      {/* DESKTOP EXECUTIVE DASHBOARD (>= lg)                               */}
      {/* ================================================================= */}
      <div className="hidden lg:block space-y-6">
        {/* Clean Header Row */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
              {t.title}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--ger-muted)]">
              <span>{t.subtitle(activeAccountsCount)}</span>
              {dashboardPeriod === 'all' && periodDaysBadge ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--ger-ink-secondary)] font-num tabular-nums">
                    {periodDaysBadge}
                  </span>
                </>
              ) : null}
              {dashboardPeriod === 'monthly' && paydayDay > 1 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-num tabular-nums">{t.paydayCycleNote(paydayDay)}</span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div
              role="group"
              aria-label={tAll.transactions.periodFilterLabel}
              className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
            >
              {(
                [
                  { id: 'weekly', label: t.periodWeekly },
                  { id: 'monthly', label: t.periodMonthly },
                  { id: 'yearly', label: t.periodYearly },
                  { id: 'all', label: t.periodAllTime },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectDashboardPeriod(opt.id)}
                  aria-pressed={dashboardPeriod === opt.id}
                  className={`h-7 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dashboardPeriod === opt.id
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {dashboardPeriod !== 'all' ? (
              <div className="inline-flex h-9 items-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)]">
                <button
                  type="button"
                  onClick={() => handleStepPeriod(-1)}
                  aria-label={prevAriaLabel}
                  className="h-full px-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-l-xl transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <div className="px-3 text-center min-w-[144px] whitespace-nowrap font-num tabular-nums leading-tight">
                  <div className="text-xs font-medium text-[var(--ger-ink)]">{periodLabel}</div>
                  {periodDaysBadge ? (
                    <div className="text-[10px] text-[var(--ger-muted)]">{periodDaysBadge}</div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => handleStepPeriod(1)}
                  aria-label={nextAriaLabel}
                  className="h-full px-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-r-xl transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setHideBalances((v) => !v)}
              aria-label={hideBalances ? t.showBalances : t.hideBalances}
              title={hideBalances ? t.showBalances : t.hideBalances}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:border-[var(--ger-border-strong)] transition-colors cursor-pointer"
            >
              {hideBalances ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* 4-Column Luminous KPI Strip */}
        <section aria-label={t.title} className="grid grid-cols-4 gap-4">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 transition-colors hover:border-[var(--ger-border-strong)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-28 w-28 rounded-full blur-2xl"
              style={{ backgroundColor: 'var(--ger-card-glow)' }}
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ger-muted)] truncate">{t.netWorth}</p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--ger-border-strong)] bg-[var(--ger-accent-soft)] text-[var(--ger-accent)]">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className={`relative mt-2.5 font-display text-2xl font-semibold font-num tabular-nums tracking-tight truncate ${
                metrics.netWorth >= 0 ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-negative)]'
              }`}
            >
              {formatAmt(metrics.netWorth)}
            </p>
            <p className="relative mt-2 text-xs text-[var(--ger-muted)] font-num tabular-nums truncate">
              {metrics.totalDebt > 0
                ? t.assetsMinusDebtSummary(
                    formatAmt(metrics.totalAssets),
                    formatAmt(metrics.totalDebt)
                  )
                : t.acrossAccounts(activeAccountsCount)}
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 transition-colors hover:border-[var(--ger-border-strong)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-28 w-28 rounded-full bg-emerald-400/[0.09] blur-2xl"
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ger-muted)] truncate">
                {incomeCardTitle}
              </p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-500/10 text-[var(--ger-positive)]">
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="relative mt-2.5 font-display text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums tracking-tight truncate">
              {formatAmt(metrics.monthlyIncome)}
            </p>
            <div className="relative mt-2">
              <DeltaReadout
                pct={metrics.incomeDeltaPct}
                language={language}
                periodMode={dashboardPeriod}
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 transition-colors hover:border-[var(--ger-border-strong)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-28 w-28 rounded-full bg-rose-400/[0.09] blur-2xl"
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ger-muted)] truncate">
                {expensesCardTitle}
              </p>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-400/20 bg-rose-500/10 text-[var(--ger-negative)]">
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="relative mt-2.5 font-display text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums tracking-tight truncate">
              {formatAmt(metrics.monthlyExpenses)}
            </p>
            <div className="relative mt-2">
              <DeltaReadout
                pct={metrics.expensesDeltaPct}
                language={language}
                periodMode={dashboardPeriod}
                invertSentiment
              />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 transition-colors hover:border-[var(--ger-border-strong)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-28 w-28 rounded-full blur-2xl"
              style={{ backgroundColor: 'var(--ger-card-glow)' }}
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--ger-muted)] truncate">
                {netCashFlowCardTitle}
              </p>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  metrics.monthlyNetCashFlow >= 0
                    ? 'border-[var(--ger-border-strong)] bg-[var(--ger-accent-soft)] text-[var(--ger-accent)]'
                    : 'border-rose-400/20 bg-rose-500/10 text-[var(--ger-negative)]'
                }`}
              >
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p
              className={`relative mt-2.5 font-display text-2xl font-semibold font-num tabular-nums tracking-tight truncate ${
                metrics.monthlyNetCashFlow >= 0
                  ? 'text-[var(--ger-positive)]'
                  : 'text-[var(--ger-negative)]'
              }`}
            >
              {formatAmt(metrics.monthlyNetCashFlow, currency, { showSign: true })}
            </p>
            <div className="relative mt-2 flex items-center gap-2">
              {savingsRatePct !== null ? (
                <span className="text-xs text-[var(--ger-muted)] font-num tabular-nums">
                  {t.savingsRateLabel}:{' '}
                  <span className="font-medium text-[var(--ger-ink-secondary)]">
                    {savingsRatePct}%
                  </span>
                </span>
              ) : (
                <DeltaReadout
                  pct={metrics.netCashFlowDeltaPct}
                  language={language}
                  periodMode={dashboardPeriod}
                />
              )}
            </div>
          </div>
        </section>

        {/* Actionable Work Queue: Upcoming Renewals */}
        {renderRenewalsSection()}

        {/* Main 12-Col Analytical Hero: Smooth Cash Flow Spline (8) + Matte Accounts Deck (4) */}
        <section
          aria-label={t.cashFlowTrendTitle}
          className="grid grid-cols-12 gap-5 items-stretch"
        >
          <div className="col-span-8">
            <CashFlowAreaChart
              data={cashFlowSeries}
              currency={currency}
              language={language}
              periodMode={dashboardPeriod}
              selectedYearLabel={yearLabel}
              headlineAmount={metrics.monthlyNetCashFlow}
              headlineLabel={t.cashFlowTrendTitle}
              deltaSlot={
                <DeltaReadout
                  pct={metrics.netCashFlowDeltaPct}
                  language={language}
                  periodMode={dashboardPeriod}
                />
              }
              hideBalances={hideBalances}
            />
          </div>

          <div className="col-span-4">
            <AccountCardsDeck
              accounts={accounts}
              currency={currency}
              exchangeRates={exchangeRates}
              language={language}
              hideBalances={hideBalances}
              onQuickAdd={onQuickAdd}
              onManageAccounts={onManageAccounts}
            />
          </div>
        </section>

        {/* Lower 12-Col Activity & Breakdown Split: Recent Transactions (7) + Unified Breakdown Panel (5) */}
        <section className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-7 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-6 py-4">
              <div>
                <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                  {t.recentTransactions}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)]">{t.latest7Entries}</p>
              </div>
              <button
                type="button"
                onClick={onViewAllTransactions}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.viewFullLedger}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1">{renderTransactionRows(6)}</div>
          </div>

          <div className="col-span-5 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)] truncate">
                {insightTab === 'spending'
                  ? t.spendingBreakdown
                  : insightTab === 'structure'
                    ? t.fixedVsDiscretionary
                    : t.savingsAndDebtTitle}
              </h2>

              <div
                role="tablist"
                aria-label={t.spendingBreakdown}
                className="inline-flex items-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5 shrink-0"
              >
                {(
                  [
                    { id: 'spending', label: t.tabSpending },
                    { id: 'structure', label: t.tabStructure },
                    { id: 'wealth', label: t.tabWealth },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={insightTab === tab.id}
                    onClick={() => setInsightTab(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      insightTab === tab.id
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-center">
              {insightTab === 'spending' ? (
                <RefinedSpendingDonut
                  items={categoryBreakdown}
                  currency={currency}
                  periodLabel={periodLabel}
                  language={language}
                  hideBalances={hideBalances}
                  onSelectCategory={handleCategoryDrill}
                />
              ) : insightTab === 'structure' ? (
                renderCostStructureContent()
              ) : (
                renderWealthContent()
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
