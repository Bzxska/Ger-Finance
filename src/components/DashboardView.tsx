import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Target,
  TrendingDown,
  TrendingUp,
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
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  computeCategoryBreakdown,
  computeDashboardMetrics,
  computeFixedVsDiscretionaryBreakdown,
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
import { MultiDonutOverviewCard } from './Charts';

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
  onQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onViewAllTransactions: () => void;
  onManageSubscriptions: () => void;
  onManageGoalsLoans: () => void;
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
}: {
  pct: number | null;
  language: LanguageCode;
  periodMode: DashboardPeriodMode;
  invertSentiment?: boolean;
}) {
  const t = getTranslations(language).dashboard;
  if (periodMode === 'all') {
    return <span className="text-xs text-[var(--ger-subtle)]">{t.allTimeBaseline}</span>;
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
    return <span className="text-xs text-[var(--ger-subtle)]">{baselineText}</span>;
  }

  const absStr = `${Math.abs(pct).toFixed(1)}%`;
  if (Math.abs(pct) < 0.05) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>0.0% {vsPrevText}</span>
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
        {absStr} {vsPrevText}
      </span>
    </span>
  );
}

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
  onRecordSubscriptionPayment,
  onDrillDownTransactions,
}: DashboardViewProps) {
  const [dashboardPeriod, setDashboardPeriod] = useState<DashboardPeriodMode>(periodMode);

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

  const recentTxs = sortTransactionsDesc(transactions).slice(0, 7);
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

  const handleStepPeriod = (delta: number) => {
    if (dashboardPeriod === 'weekly') {
      onChangeWeekStartISO(shiftWeekStartISO(selectedWeekStartISO, delta));
    } else if (dashboardPeriod === 'yearly') {
      onChangeMonth(shiftMonthKey(selectedMonth, delta * 12));
    } else if (dashboardPeriod === 'monthly') {
      onChangeMonth(shiftMonthKey(selectedMonth, delta));
    }
  };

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

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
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

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Synchronized Weekly / Monthly / Yearly / All Time Toggle */}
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
              <div className="px-3 text-center min-w-[148px] whitespace-nowrap font-num tabular-nums leading-tight">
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
            onClick={onQuickAdd}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tAll.nav.quickAdd}</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <section aria-label={t.title} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{t.netWorth}</p>
          <p
            className={`mt-2 text-2xl font-semibold font-num tabular-nums tracking-tight ${
              metrics.netWorth >= 0 ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-negative)]'
            }`}
          >
            {formatCurrency(metrics.netWorth, currency)}
          </p>
          <p className="mt-2 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {metrics.totalDebt > 0
              ? t.assetsMinusDebtSummary(
                  formatCurrency(metrics.totalAssets, currency),
                  formatCurrency(metrics.totalDebt, currency)
                )
              : t.acrossAccounts(accounts.length)}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">
            {incomeCardTitle}
          </p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-accent)] font-num tabular-nums tracking-tight">
            {formatCurrency(metrics.monthlyIncome, currency)}
          </p>
          <div className="mt-2">
            <DeltaReadout
              pct={metrics.incomeDeltaPct}
              language={language}
              periodMode={dashboardPeriod}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">
            {expensesCardTitle}
          </p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-negative)] font-num tabular-nums tracking-tight">
            {formatCurrency(metrics.monthlyExpenses, currency)}
          </p>
          <div className="mt-2">
            <DeltaReadout
              pct={metrics.expensesDeltaPct}
              language={language}
              periodMode={dashboardPeriod}
              invertSentiment
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">
            {netCashFlowCardTitle}
          </p>
          <p
            className={`mt-2 text-2xl font-semibold font-num tabular-nums tracking-tight ${
              metrics.monthlyNetCashFlow >= 0
                ? 'text-[var(--ger-positive)]'
                : 'text-[var(--ger-negative)]'
            }`}
          >
            {formatCurrency(metrics.monthlyNetCashFlow, currency, { showSign: true })}
          </p>
          <div className="mt-2">
            <DeltaReadout
              pct={metrics.netCashFlowDeltaPct}
              language={language}
              periodMode={dashboardPeriod}
            />
          </div>
        </div>
      </section>

      {/* Upcoming Subscription Renewal Alerts */}
      {upcomingRenewals.length > 0 ? (
        <section
          aria-label={t.upcomingRenewals}
          className="rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ger-border)] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <BellRing className="h-4 w-4 text-[var(--ger-warning)] shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-sm font-semibold text-[var(--ger-ink)]">
                  {t.upcomingRenewals}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                  {t.upcomingRenewalsHint(upcomingRenewals.length)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onManageSubscriptions}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap shrink-0"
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
                  className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-[var(--ger-ink)] truncate">
                        {st.subscription.name}
                      </span>
                      <span aria-hidden="true" className="text-[var(--ger-subtle)]">
                        ·
                      </span>
                      <span className={`text-xs font-medium ${urgencyColor}`}>
                        {urgencyLabel}
                      </span>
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
                    <div className="text-right">
                      <p
                        className={`text-sm font-semibold font-num tabular-nums ${
                          isIncome ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-ink)]'
                        }`}
                      >
                        {isIncome ? '+' : ''}
                        {formatCurrency(st.subscription.amount, subCur)}
                      </p>
                      {showApprox ? (
                        <p className="text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                          {tAll.accounts.convertedApprox(
                            `${isIncome ? '+' : ''}${formatCurrency(convertedSubAmt, currency)}`
                          )}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRecordSubscriptionPayment(st.subscription)}
                      className="h-8 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isIncome ? tAll.subscriptions.logIncomeAction : t.recordPayment}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Interactive Charts Row */}
      <section aria-label={t.incomeVsExpenses} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-12">
          <MultiDonutOverviewCard
            categoryItems={categoryBreakdown}
            accounts={accounts}
            currency={currency}
            periodLabel={periodLabel}
            language={language}
            convertAmount={(amt, from, to) => convertCurrency(amt, from, to, exchangeRates)}
            onSelectCategory={
              onDrillDownTransactions
                ? (categoryId) =>
                    onDrillDownTransactions(
                      { categoryId },
                      dashboardPeriod === 'weekly' || dashboardPeriod === 'monthly'
                        ? dashboardPeriod
                        : 'all'
                    )
                : undefined
            }
          />
        </div>
      </section>

      {/* Cost Structure (Fixed vs. Discretionary) + Goals & Debt Snapshot */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                {t.fixedVsDiscretionary}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                {t.fixedVsDiscretionarySub(periodLabel)}
              </p>
            </div>
            {costStructure.totalExpenses > 0 ? (
              <span className="text-xs font-medium text-[var(--ger-muted)] font-num tabular-nums">
                {formatCurrency(costStructure.totalExpenses, currency)}
              </span>
            ) : null}
          </div>

          {costStructure.totalExpenses === 0 ? (
            <div className="mt-6 py-4 text-xs text-[var(--ger-muted)]">
              {t.noExpenseStructure}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {/* Dual-segment horizontal proportion bar */}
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
                  className="h-full bg-[var(--ger-muted)]/60 transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(0, costStructure.discretionarySharePct))}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                <div className="border-t border-[var(--ger-border)] pt-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                    <span className="font-medium text-[var(--ger-accent)]">
                      {t.fixedCostsLabel}
                    </span>
                    <span className="font-num tabular-nums">
                      {Math.round(costStructure.fixedSharePct)}%
                    </span>
                  </div>
                  <p className="mt-1 text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                    {formatCurrency(costStructure.fixedAmount, currency)}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                    {t.fixedCountNote(costStructure.fixedCount)}
                  </p>
                </div>

                <div className="border-t border-[var(--ger-border)] pt-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                    <span className="font-medium text-[var(--ger-ink-secondary)]">
                      {t.discretionaryLabel}
                    </span>
                    <span className="font-num tabular-nums">
                      {Math.round(costStructure.discretionarySharePct)}%
                    </span>
                  </div>
                  <p className="mt-1 text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                    {formatCurrency(costStructure.discretionaryAmount, currency)}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
                    {t.discretionaryCountNote(costStructure.discretionaryCount)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
                  {t.savingsAndDebtTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={onManageGoalsLoans}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.openGoalsTab}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--ger-border)] pt-4">
              <div>
                <p className="text-xs text-[var(--ger-muted)]">{t.totalAssetsLabel}</p>
                <p className="mt-1 text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                  {formatCurrency(metrics.totalAssets, currency)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                  {t.acrossAccounts(activeAccountsCount)}
                </p>
              </div>

              <div>
                <p className="text-xs text-[var(--ger-muted)]">{t.remainingLoanDebt}</p>
                <p
                  className={`mt-1 text-lg font-semibold font-num tabular-nums ${
                    remainingLoanDebt > 0 ? 'text-[var(--ger-negative)]' : 'text-[var(--ger-ink)]'
                  }`}
                >
                  {remainingLoanDebt > 0
                    ? `-${formatCurrency(remainingLoanDebt, currency)}`
                    : formatCurrency(0, currency)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                  {monthlyLoanService > 0
                    ? `${formatCurrency(monthlyLoanService, currency)}${tAll.subscriptions.perMonthSuffix}`
                    : '—'}
                </p>
              </div>

              <div className="border-t border-[var(--ger-border)] pt-3">
                <p className="text-xs text-[var(--ger-muted)]">{t.totalGoalsSaved}</p>
                <p className="mt-1 text-base font-semibold text-[var(--ger-positive)] font-num tabular-nums">
                  {formatCurrency(totalGoalsSaved, currency)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                  {goals.length > 0
                    ? `${goalOverallPct}% · ${formatCurrency(totalGoalsTarget, currency)}`
                    : '—'}
                </p>
              </div>

              <div className="border-t border-[var(--ger-border)] pt-3">
                <p className="text-xs text-[var(--ger-muted)]">{t.netWorth}</p>
                <p
                  className={`mt-1 text-base font-semibold font-num tabular-nums ${
                    metrics.netWorth >= 0
                      ? 'text-[var(--ger-ink)]'
                      : 'text-[var(--ger-negative)]'
                  }`}
                >
                  {formatCurrency(metrics.netWorth, currency)}
                </p>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                  {t.availableAfterGoalsLabel}:{' '}
                  {formatCurrency(metrics.totalAssets - totalGoalsSaved, currency)}
                </p>
              </div>
            </div>
          </div>

          {goals.length > 0 ? (
            <div className="mt-5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)]">
                <div
                  className="h-full rounded-full bg-[var(--ger-positive)] transition-all duration-300"
                  style={{ width: `${goalOverallPct}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--ger-border)] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">{t.recentTransactions}</h2>
            <p className="mt-0.5 text-xs text-[var(--ger-muted)]">{t.latest7Entries}</p>
          </div>
          <button
            type="button"
            onClick={onViewAllTransactions}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.viewFullLedger}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[var(--ger-ink-secondary)]">{t.noTransactionsYet}</p>
            <p className="mt-1 text-xs text-[var(--ger-muted)]">{t.noTransactionsHint}</p>
            <button
              type="button"
              onClick={onQuickAdd}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.logFirstTransaction}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--ger-border)]">
            {recentTxs.map((tx) => {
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
                    ? `${accLabel} -> ${toAccLabel}`
                    : `${accLabel} -> ${tAll.transactions.externalRecipient}`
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
                    ? 'text-[var(--ger-negative)]'
                    : 'text-[var(--ger-ink-secondary)]';
              const signedAmount =
                tx.type === 'income'
                  ? formatCurrency(tx.amount, txCur, { showSign: true })
                  : isDebit
                    ? formatCurrency(-tx.amount, txCur)
                    : formatCurrency(tx.amount, txCur);
              const signedApprox =
                tx.type === 'income'
                  ? formatCurrency(convertedTxAmt, currency, { showSign: true })
                  : isDebit
                    ? formatCurrency(-convertedTxAmt, currency)
                    : formatCurrency(convertedTxAmt, currency);

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6 text-left hover:bg-[var(--ger-hover)]/70 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--ger-ink)]">
                      {tx.merchant}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ger-muted)]">
                      <span>{catLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{accountDisplay}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-num tabular-nums">
                        {formatDisplayDate(tx.date, language)}
                      </span>
                    </p>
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
        )}
      </section>
    </div>
  );
}
