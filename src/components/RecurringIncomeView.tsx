import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Account,
  BusinessVenture,
  CURRENCIES,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  PeriodMode,
  RECURRING_INCOME_PRESETS,
  RecurringFrequency,
  RecurringSubtype,
  RecurringUtilityPreset,
  Subscription,
  SubscriptionInput,
  Transaction,
} from '../types/finance';
import {
  buildAccountCurrencyMap,
  computePeriodDaysInfo,
  computeRecurringGroupTotals,
  computeSubscriptionStatus,
  convertCurrency,
  formatCurrency,
  formatDisplayDate,
  formatMonthLabel,
  formatNumberInput,
  formatWeekRangeLabel,
  getCurrencyMeta,
  getNormalizedRecurringFrequency,
  getNormalizedRecurringKind,
  getNormalizedTotalMonths,
  getNormalizedWeekday,
  getOccurrenceDatesInPeriod,
  getSubscriptionChargedCount,
  isRecurringPaidInPeriod,
  isSubscriptionAutoPayEnabled,
  isSubscriptionCompleted,
  shiftMonthKey,
  shiftWeekStartISO,
} from '../utils/finance';
import {
  formatAdjustedDayBadge,
  formatDueDaysLeftText,
  formatPeriodDaysBadge,
  getTranslations,
  localizeCategoryName,
  localizeCurrencyName,
  localizePresetName,
  localizeWeekday,
} from '../utils/i18n';
import { ValidationErrors, validateSubscriptionInput } from '../utils/validation';

interface RecurringIncomeViewProps {
  subscriptions: Subscription[];
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  ventures: BusinessVenture[];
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
  onSaveSubscription: (
    data: SubscriptionInput,
    existing?: Subscription | null
  ) => Promise<void>;
  onToggleSubscriptionActive: (sub: Subscription) => Promise<void>;
  onRequestDeleteSubscription: (sub: Subscription) => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
  onOpenFixedExpenses?: () => void;
}

type IncomeFilterTab = 'all' | 'salary' | 'business' | 'other';

const INCOME_SUBTYPES: RecurringSubtype[] = [
  'salary',
  'business',
  'freelance',
  'rental',
  'allowance',
  'general',
];

export function RecurringIncomeView({
  subscriptions,
  accounts,
  categories,
  transactions,
  ventures,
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
  onSaveSubscription,
  onToggleSubscriptionActive,
  onRequestDeleteSubscription,
  onRecordSubscriptionPayment,
  onOpenFixedExpenses,
}: RecurringIncomeViewProps) {
  const [sourceFilter, setSourceFilter] = useState<IncomeFilterTab>('all');

  // Recurring Income Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Subscription | null>(null);
  const [incomeName, setIncomeName] = useState('');
  const [incomeSubtype, setIncomeSubtype] = useState<RecurringSubtype>('salary');
  const [selectedVentureId, setSelectedVentureId] = useState('');
  const [incomeFrequency, setIncomeFrequency] = useState<RecurringFrequency>('monthly');
  const [incomeAmountRaw, setIncomeAmountRaw] = useState('');
  const [incomeCurrency, setIncomeCurrency] = useState<CurrencyCode>(currency);
  const [incomePayDayRaw, setIncomePayDayRaw] = useState('25');
  const [incomePayWeekday, setIncomePayWeekday] = useState(5);
  const [incomeRemindDaysRaw, setIncomeRemindDaysRaw] = useState('3');
  const [incomeCategoryId, setIncomeCategoryId] = useState('');
  const [incomeAccountId, setIncomeAccountId] = useState('');
  const [incomeTotalMonthsMode, setIncomeTotalMonthsMode] = useState<'ongoing' | 'fixed'>('ongoing');
  const [incomeTotalMonthsRaw, setIncomeTotalMonthsRaw] = useState('12');
  const [incomeAutoDeposit, setIncomeAutoDeposit] = useState(true);
  const [incomeNotes, setIncomeNotes] = useState('');
  const [formErrors, setFormErrors] = useState<ValidationErrors>({});
  const [saving, setSaving] = useState(false);

  const incomeCurrencyMeta = getCurrencyMeta(incomeCurrency);
  const tAll = getTranslations(language);
  const ts = tAll.subscriptions;
  const tri = tAll.recurringIncome;
  const td = tAll.dashboard;

  const activeAccounts = accounts.filter((a) => !a.archived);
  const incomeCategories = categories.filter((c) => c.type === 'income');
  const activeVentures = ventures.filter((v) => v.status !== 'completed');

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const accountCurrencies = buildAccountCurrencyMap(accounts, currency);

  const incomeSchedules = subscriptions.filter(
    (s) => getNormalizedRecurringKind(s) === 'income'
  );

  const incomeStatuses = incomeSchedules
    .map((s) => computeSubscriptionStatus(s))
    .sort((a, b) => {
      const aComp = isSubscriptionCompleted(a.subscription, transactions);
      const bComp = isSubscriptionCompleted(b.subscription, transactions);
      if (aComp !== bComp) return aComp ? 1 : -1;
      if (a.subscription.active !== b.subscription.active) {
        return a.subscription.active ? -1 : 1;
      }
      return a.daysUntilRenewal - b.daysUntilRenewal;
    });

  const filteredStatuses = incomeStatuses.filter((st) => {
    const subType = st.subscription.subtype ?? 'general';
    if (sourceFilter === 'all') return true;
    if (sourceFilter === 'salary') return subType === 'salary';
    if (sourceFilter === 'business') return subType === 'business';
    return subType !== 'salary' && subType !== 'business';
  });

  const activeIncomeSubs = incomeSchedules.filter(
    (s) => s.active && !isSubscriptionCompleted(s, transactions)
  );
  const autoDepositActiveCount = activeIncomeSubs.filter(
    (s) => isSubscriptionAutoPayEnabled(s) && Boolean(s.accountId)
  ).length;

  const groupTotals = computeRecurringGroupTotals(subscriptions, periodMode, {
    accounts,
    displayCurrency: currency,
    exchangeRates,
    monthKey: selectedMonth,
    transactions,
  });

  const monthlyTotalsForAnnual = computeRecurringGroupTotals(subscriptions, 'monthly', {
    accounts,
    displayCurrency: currency,
    exchangeRates,
    monthKey: selectedMonth,
    transactions,
  });
  const annualizedIncome = monthlyTotalsForAnnual.income * 12;

  let annualizedSalary = 0;
  let annualizedBusinessAndOther = 0;
  for (const s of activeIncomeSubs) {
    const freq = getNormalizedRecurringFrequency(s);
    const subCur =
      s.currency ?? (s.accountId ? accountCurrencies[s.accountId] : undefined) ?? currency;
    const annualNative = freq === 'weekly' ? s.amount * 52 : s.amount * 12;
    const annualConverted = convertCurrency(annualNative, subCur, currency, exchangeRates);
    if ((s.subtype ?? 'general') === 'salary') {
      annualizedSalary += annualConverted;
    } else {
      annualizedBusinessAndOther += annualConverted;
    }
  }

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

  const getSourceLabel = (subtype: RecurringSubtype | undefined): string => {
    switch (subtype) {
      case 'salary':
        return tri.sourceSalary;
      case 'business':
        return tri.sourceBusiness;
      case 'freelance':
        return tri.sourceFreelance;
      case 'rental':
        return tri.sourceRental;
      case 'allowance':
        return tri.sourceAllowance;
      default:
        return tri.sourceGeneral;
    }
  };

  const openCreateModal = (initialSubtype?: RecurringSubtype) => {
    const resolvedSubtype: RecurringSubtype =
      initialSubtype ??
      (sourceFilter === 'business'
        ? 'business'
        : sourceFilter === 'other'
          ? 'freelance'
          : 'salary');
    const defaultCat =
      resolvedSubtype === 'salary'
        ? incomeCategories.find((c) => c.id === 'cat_salary')?.id ?? incomeCategories[0]?.id ?? ''
        : resolvedSubtype === 'business' || resolvedSubtype === 'freelance'
          ? incomeCategories.find((c) => c.id === 'cat_freelance')?.id ?? incomeCategories[0]?.id ?? ''
          : incomeCategories[0]?.id ?? '';
    const defaultAcc =
      activeAccounts.find((a) => a.type === 'checking') ?? activeAccounts[0];
    const defaultAccId = defaultAcc?.id ?? '';

    setEditingIncome(null);
    setIncomeName('');
    setIncomeSubtype(resolvedSubtype);
    setSelectedVentureId('');
    setIncomeFrequency('monthly');
    setIncomeAmountRaw('');
    setIncomeCurrency((defaultAccId ? accountCurrencies[defaultAccId] : undefined) ?? currency);
    setIncomePayDayRaw(String(new Date().getDate()));
    setIncomePayWeekday(5);
    setIncomeRemindDaysRaw('3');
    setIncomeCategoryId(defaultCat);
    setIncomeAccountId(defaultAccId);
    setIncomeTotalMonthsMode('ongoing');
    setIncomeTotalMonthsRaw('12');
    setIncomeAutoDeposit(true);
    setIncomeNotes('');
    setFormErrors({});
    setModalOpen(true);
  };

  const openEditModal = (sub: Subscription) => {
    const normMonths = getNormalizedTotalMonths(sub);
    setEditingIncome(sub);
    setIncomeName(sub.name);
    setIncomeSubtype(sub.subtype ?? 'salary');
    setSelectedVentureId('');
    setIncomeFrequency(getNormalizedRecurringFrequency(sub));
    setIncomeAmountRaw(formatNumberInput(sub.amount));
    setIncomeCurrency(
      sub.currency ?? (sub.accountId ? accountCurrencies[sub.accountId] : undefined) ?? currency
    );
    setIncomePayDayRaw(String(sub.billingDay));
    setIncomePayWeekday(getNormalizedWeekday(sub));
    setIncomeRemindDaysRaw(String(sub.remindDaysBefore));
    setIncomeCategoryId(sub.categoryId);
    setIncomeAccountId(sub.accountId);
    setIncomeTotalMonthsMode(normMonths > 0 ? 'fixed' : 'ongoing');
    setIncomeTotalMonthsRaw(normMonths > 0 ? String(normMonths) : '12');
    setIncomeAutoDeposit(isSubscriptionAutoPayEnabled(sub));
    setIncomeNotes(sub.notes);
    setFormErrors({});
    setModalOpen(true);
  };

  const applyPreset = (preset: RecurringUtilityPreset) => {
    setIncomeSubtype(preset.subtype);
    setIncomeName(localizePresetName(preset, language));
    if (categories.some((c) => c.id === preset.defaultCategoryId)) {
      setIncomeCategoryId(preset.defaultCategoryId);
    }
    setFormErrors((prev) => ({ ...prev, name: '' }));
  };

  const handleVenturePrefill = (ventureId: string) => {
    setSelectedVentureId(ventureId);
    const venture = activeVentures.find((v) => v.id === ventureId);
    if (!venture) return;
    setIncomeName(venture.name);
    setIncomeCurrency(venture.currency);
    setFormErrors((prev) => ({ ...prev, name: '' }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const effectiveTotalMonthsRaw =
      incomeFrequency === 'monthly' && incomeTotalMonthsMode === 'fixed'
        ? incomeTotalMonthsRaw
        : '0';

    const res = validateSubscriptionInput(
      {
        name: incomeName,
        frequency: incomeFrequency,
        amountRaw: incomeAmountRaw,
        billingDayRaw: incomePayDayRaw,
        billingDayOfWeekRaw: String(incomePayWeekday),
        remindDaysRaw: incomeRemindDaysRaw,
        totalMonthsRaw: effectiveTotalMonthsRaw,
        notes: incomeNotes,
      },
      language
    );
    if (!res.valid) {
      setFormErrors(res.errors);
      return;
    }

    setSaving(true);
    try {
      const resolvedTotalMonths = incomeFrequency === 'monthly' ? res.parsedTotalMonths : 0;
      let nextActive = editingIncome ? editingIncome.active : true;
      if (editingIncome && isSubscriptionCompleted(editingIncome, transactions)) {
        const creditedCount = getSubscriptionChargedCount(editingIncome, transactions);
        if (resolvedTotalMonths === 0 || resolvedTotalMonths > creditedCount) {
          nextActive = true;
        }
      }
      await onSaveSubscription(
        {
          name: incomeName.trim(),
          kind: 'income',
          group: 'income',
          frequency: incomeFrequency,
          subtype: incomeSubtype,
          amount: res.parsedAmount,
          currency: incomeCurrency,
          billingDay: res.parsedBillingDay,
          billingDayOfWeek: res.parsedBillingDayOfWeek,
          remindDaysBefore: res.parsedRemindDays,
          totalMonths: resolvedTotalMonths,
          autoPay: incomeAutoDeposit,
          categoryId: incomeCategoryId,
          accountId: incomeAccountId,
          active: nextActive,
          notes: incomeNotes.trim(),
        },
        editingIncome
      );
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ger-ink)]">
            {tri.pageTitle}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--ger-muted)]">
            <span>{tri.pageSubtitle}</span>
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

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label={tAll.transactions.periodFilterLabel}
            className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
          >
            {(
              [
                { id: 'weekly', label: td.periodWeekly },
                { id: 'monthly', label: td.periodMonthly },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePeriodMode(opt.id)}
                aria-pressed={periodMode === opt.id}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
              aria-label={periodMode === 'weekly' ? td.prevWeek : td.prevMonth}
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
              aria-label={periodMode === 'weekly' ? td.nextWeek : td.nextMonth}
              className="p-2.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] rounded-r-lg transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tri.addIncomeBtn}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? tri.kpiMonthlyIncome : tri.kpiWeeklyIncome}
            </p>
            <TrendingUp className="h-4 w-4 text-[var(--ger-positive)] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-positive)] font-num tabular-nums">
            +{formatCurrency(groupTotals.income, currency)}
            <span className="ml-1 text-xs font-normal text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {ts.activeIncomeCount(activeIncomeSubs.length)} · {tri.kpiAutoDepositActive(autoDepositActiveCount)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--ger-muted)]">{tri.kpiAnnualized}</p>
            <Banknote className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            +{formatCurrency(annualizedIncome, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--ger-muted)] font-num tabular-nums truncate">
            {tri.kpiAnnualizedBreakdown(
              formatCurrency(annualizedSalary, currency),
              formatCurrency(annualizedBusinessAndOther, currency)
            )}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[var(--ger-muted)]">{tri.kpiNetAfterBills}</p>
            {onOpenFixedExpenses ? (
              <button
                type="button"
                onClick={onOpenFixedExpenses}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap"
              >
                <span>{tri.openExpensesLink}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <p
            className={`mt-2 text-2xl font-semibold font-num tabular-nums ${
              groupTotals.net >= 0 ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-negative)]'
            }`}
          >
            {formatCurrency(groupTotals.net, currency, { showSign: true })}
            <span className="ml-1 text-xs font-normal text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {tri.kpiFixedBillsContext(formatCurrency(groupTotals.total, currency))}
          </p>
        </div>
      </div>

      {/* Source Filter Bar */}
      {incomeStatuses.length > 0 ? (
        <div
          role="group"
          aria-label={tri.sourceTypeLabel}
          className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1 w-fit"
        >
          {(
            [
              { id: 'all', label: tri.filterAll },
              { id: 'salary', label: tri.filterSalary },
              { id: 'business', label: tri.filterBusiness },
              { id: 'other', label: tri.filterOther },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSourceFilter(opt.id)}
              aria-pressed={sourceFilter === opt.id}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                sourceFilter === opt.id
                  ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                  : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : null}

      {/* Income Streams Grid or Empty State */}
      {incomeStatuses.length === 0 ? (
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-6 py-14 text-center">
          <TrendingUp className="mx-auto h-7 w-7 text-[var(--ger-positive)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[var(--ger-ink-secondary)]">
            {tri.noIncomeTitle}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--ger-muted)]">
            {tri.noIncomeHint}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => openCreateModal('salary')}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tri.createFirstIncome}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('business')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] transition-colors"
            >
              <Briefcase className="h-3.5 w-3.5 text-[var(--ger-accent)]" aria-hidden="true" />
              <span>{tri.sourceBusiness}</span>
            </button>
          </div>
        </div>
      ) : filteredStatuses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-surface)] px-5 py-10 text-center space-y-3">
          <p className="text-xs text-[var(--ger-muted)]">{tri.noIncomeTitle}</p>
          <button
            type="button"
            onClick={() =>
              openCreateModal(
                sourceFilter === 'business'
                  ? 'business'
                  : sourceFilter === 'salary'
                    ? 'salary'
                    : 'freelance'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tri.addIncomeBtn}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredStatuses.map((st) => {
            const sub = st.subscription;
            const catObj = sub.categoryId ? categoryMap.get(sub.categoryId) : undefined;
            const catName = catObj ? localizeCategoryName(catObj, language) : null;
            const linkedAccount = sub.accountId ? accountMap.get(sub.accountId) : undefined;
            const freq = getNormalizedRecurringFrequency(sub);
            const totalMonths = getNormalizedTotalMonths(sub);
            const creditedCount = getSubscriptionChargedCount(sub, transactions);
            const completed = isSubscriptionCompleted(sub, transactions);
            const autoDepositEnabled = isSubscriptionAutoPayEnabled(sub);
            const dueDatesInPeriod = getOccurrenceDatesInPeriod(
              sub,
              periodMode,
              selectedMonth,
              selectedWeekStartISO,
              paydayDay
            );
            const isReceivedThisPeriod = isRecurringPaidInPeriod(
              sub,
              transactions,
              periodMode,
              selectedMonth,
              selectedWeekStartISO,
              paydayDay
            );
            const subCur =
              sub.currency ??
              (sub.accountId ? accountCurrencies[sub.accountId] : undefined) ??
              currency;
            const convertedSubAmount = convertCurrency(
              sub.amount,
              subCur,
              currency,
              exchangeRates
            );
            const accCur = linkedAccount?.currency ?? currency;

            const countdownText = completed
              ? ts.completedStatus
              : !sub.active
                ? ts.pausedStatus
                : isReceivedThisPeriod
                  ? ts.incomeReceivedBadge
                  : st.daysUntilRenewal === 0
                    ? ts.arrivesToday
                    : st.daysUntilRenewal === 1
                      ? ts.arrivesTomorrow
                      : ts.arrivesInDays(st.daysUntilRenewal);

            const statusColor = completed
              ? 'text-[var(--ger-positive)]'
              : !sub.active
                ? 'text-[var(--ger-subtle)]'
                : isReceivedThisPeriod || st.isDueSoon
                  ? 'text-[var(--ger-positive)]'
                  : 'text-[var(--ger-muted)]';

            const scheduleText =
              freq === 'weekly'
                ? ts.weeklyBadge(localizeWeekday(getNormalizedWeekday(sub), language))
                : st.wasClampedToMonthEnd
                  ? formatAdjustedDayBadge(sub.billingDay, st.effectiveBillingDay, language)
                  : ts.billingDayBadge(sub.billingDay);

            const progressPct =
              totalMonths > 0
                ? Math.min(100, Math.round((creditedCount / totalMonths) * 100))
                : 0;

            const cardBorderClass =
              !completed && st.isDueSoon && !isReceivedThisPeriod
                ? 'border-[var(--ger-positive)]/45'
                : 'border-[var(--ger-border)]';

            const SourceIcon =
              sub.subtype === 'business'
                ? Briefcase
                : sub.subtype === 'salary'
                  ? Banknote
                  : TrendingUp;

            return (
              <div
                key={sub.id}
                className={`rounded-xl border bg-[var(--ger-surface)] p-5 space-y-4 ${cardBorderClass}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {completed || isReceivedThisPeriod ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--ger-positive)] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <SourceIcon
                          className="h-4 w-4 text-[var(--ger-positive)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <h3 className="truncate text-base font-semibold text-[var(--ger-ink)]">
                        {sub.name}
                      </h3>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[var(--ger-muted)]">
                        {getSourceLabel(sub.subtype)}
                      </span>
                      <span aria-hidden="true" className="text-[var(--ger-subtle)]">
                        ·
                      </span>
                      <span className={`font-medium ${statusColor}`}>{countdownText}</span>
                      {periodMode === 'weekly' && sub.active && !completed ? (
                        <span className="text-[var(--ger-subtle)] font-normal">
                          {' · '}
                          {dueDatesInPeriod.length > 0 ? ts.dueThisPeriod : ts.notDueThisWeek}
                        </span>
                      ) : null}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-lg font-semibold text-[var(--ger-positive)] font-num tabular-nums">
                      +{formatCurrency(sub.amount, subCur)}
                      <span className="text-xs font-normal text-[var(--ger-muted)]">
                        {freq === 'weekly' ? ts.perWeekSuffix : ts.perMonthSuffix}
                      </span>
                    </p>
                    {subCur !== currency ? (
                      <p className="text-[11px] text-[var(--ger-subtle)] font-num tabular-nums">
                        {tAll.accounts.convertedApprox(
                          `+${formatCurrency(convertedSubAmount, currency)}`
                        )}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[var(--ger-muted)]">
                  <p className="flex flex-wrap items-center gap-1.5">
                    <span>{scheduleText}</span>
                    {!completed ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-num tabular-nums">
                          {ts.incomeNextDateLabel(
                            formatDisplayDate(st.nextRenewalDateISO, language)
                          )}
                        </span>
                      </>
                    ) : null}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5">
                    <span>{ts.remindWindowLabel(sub.remindDaysBefore)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        autoDepositEnabled && linkedAccount
                          ? 'text-[var(--ger-positive)] font-medium'
                          : ''
                      }
                    >
                      {autoDepositEnabled && linkedAccount
                        ? ts.autoDepositActiveBadge
                        : ts.manualReminderBadge}
                    </span>
                    {catName ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{catName}</span>
                      </>
                    ) : null}
                  </p>
                  {linkedAccount ? (
                    <p className="flex flex-wrap items-center gap-1.5 text-[var(--ger-ink-secondary)]">
                      <Landmark
                        className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-medium">{linkedAccount.name}</span>
                      <span aria-hidden="true" className="text-[var(--ger-subtle)]">
                        ·
                      </span>
                      <span className="font-num tabular-nums text-[var(--ger-muted)]">
                        {tri.accountBalanceLabel(
                          formatCurrency(linkedAccount.balance, accCur)
                        )}
                      </span>
                    </p>
                  ) : null}
                  {totalMonths > 0 ? (
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-num tabular-nums">
                        <span className="text-[var(--ger-ink-secondary)]">
                          {ts.incomeDurationProgressLabel(
                            Math.min(creditedCount, totalMonths),
                            totalMonths
                          )}
                        </span>
                        <span className="text-[var(--ger-muted)]">{progressPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)]">
                        <div
                          className="h-full rounded-full bg-[var(--ger-positive)] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                  {sub.notes ? (
                    <p className="pt-0.5 text-[var(--ger-subtle)] truncate">{sub.notes}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ger-border)] pt-3">
                  {completed ? (
                    <span className="text-xs font-medium text-[var(--ger-positive)]">
                      {ts.completedStatus}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRecordSubscriptionPayment(sub)}
                      className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-positive)]/50 transition-colors whitespace-nowrap"
                    >
                      {tri.depositNowBtn}
                    </button>
                  )}

                  <div className="flex items-center gap-1">
                    {!completed ? (
                      <button
                        type="button"
                        onClick={() => onToggleSubscriptionActive(sub)}
                        aria-label={`${sub.active ? ts.pauseAction : ts.resumeAction} ${sub.name}`}
                        title={sub.active ? ts.pauseAction : ts.resumeAction}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                      >
                        {sub.active ? (
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Play
                            className="h-3.5 w-3.5 text-[var(--ger-positive)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>{sub.active ? ts.pauseAction : ts.resumeAction}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openEditModal(sub)}
                      aria-label={`${tAll.transactions.editBtn} ${sub.name}`}
                      className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteSubscription(sub)}
                      aria-label={`${tAll.transactions.deleteBtn} ${sub.name}`}
                      className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/15 hover:text-[var(--ger-negative)] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Recurring Income Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="income-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="income-modal-title" className="text-lg font-semibold text-[var(--ger-ink)]">
                {editingIncome ? ts.modalEditIncomeTitle : ts.modalCreateIncomeTitle}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                aria-label={tAll.txModal.cancel}
                className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {!editingIncome ? (
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {ts.presetsLabel}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RECURRING_INCOME_PRESETS.map((preset) => (
                      <button
                        key={preset.subtype}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          incomeSubtype === preset.subtype
                            ? 'border-[var(--ger-positive)]/50 bg-[var(--ger-positive)]/10 text-[var(--ger-positive)]'
                            : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]'
                        }`}
                      >
                        {localizePresetName(preset, language)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rec-inc-subtype"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tri.sourceTypeLabel}
                  </label>
                  <select
                    id="rec-inc-subtype"
                    value={incomeSubtype}
                    onChange={(e) => {
                      const next = e.target.value as RecurringSubtype;
                      setIncomeSubtype(next);
                      if (next !== 'business') {
                        setSelectedVentureId('');
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {INCOME_SUBTYPES.map((stKey) => (
                      <option key={stKey} value={stKey}>
                        {getSourceLabel(stKey)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rec-inc-freq"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.frequencyLabel}
                  </label>
                  <select
                    id="rec-inc-freq"
                    value={incomeFrequency}
                    onChange={(e) => setIncomeFrequency(e.target.value as RecurringFrequency)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="monthly">{ts.frequencyMonthly}</option>
                    <option value="weekly">{ts.frequencyWeekly}</option>
                  </select>
                </div>
              </div>

              {incomeSubtype === 'business' && activeVentures.length > 0 && !editingIncome ? (
                <div>
                  <label
                    htmlFor="rec-inc-venture"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tri.linkVentureLabel}
                  </label>
                  <select
                    id="rec-inc-venture"
                    value={selectedVentureId}
                    onChange={(e) => handleVenturePrefill(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{tri.linkVentureNone}</option>
                    {activeVentures.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.currency})
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-[var(--ger-subtle)]">{tri.linkVentureHint}</p>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="rec-inc-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {ts.incomeNameLabel}
                </label>
                <input
                  id="rec-inc-name"
                  type="text"
                  maxLength={80}
                  value={incomeName}
                  onChange={(e) => setIncomeName(e.target.value)}
                  placeholder={ts.incomeNamePlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {formErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{formErrors.name}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rec-inc-amount"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.incomeAmountLabel(incomeCurrencyMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {incomeCurrencyMeta.symbol}
                    </span>
                    <input
                      id="rec-inc-amount"
                      type="text"
                      inputMode="decimal"
                      value={incomeAmountRaw}
                      onChange={(e) => setIncomeAmountRaw(formatNumberInput(e.target.value))}
                      placeholder={incomeCurrencyMeta.decimals === 0 ? '0' : '0.00'}
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {formErrors.amount ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{formErrors.amount}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="rec-inc-currency"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.incomeCurrencyLabel}
                  </label>
                  <select
                    id="rec-inc-currency"
                    value={incomeCurrency}
                    onChange={(e) => setIncomeCurrency(e.target.value as CurrencyCode)}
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

              {incomeFrequency === 'monthly' ? (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="rec-inc-day"
                      className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                    >
                      {ts.payDayLabel}
                    </label>
                    <input
                      id="rec-inc-day"
                      type="number"
                      min="1"
                      max="31"
                      value={incomePayDayRaw}
                      onChange={(e) => setIncomePayDayRaw(e.target.value)}
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                    {(() => {
                      const previewDay = Math.max(
                        1,
                        Math.min(31, Math.trunc(Number(incomePayDayRaw) || 1))
                      );
                      const previewStatus = computeSubscriptionStatus({
                        id: 'preview',
                        uid: '',
                        name: incomeName || 'Preview',
                        kind: 'income',
                        group: 'income',
                        amount: 1,
                        billingDay: previewDay,
                        remindDaysBefore: 3,
                        categoryId: '',
                        accountId: '',
                        active: true,
                        notes: '',
                        frequency: 'monthly',
                      });
                      return (
                        <div className="mt-1.5 space-y-1">
                          <p className="text-[11px] text-[var(--ger-ink-secondary)] font-num tabular-nums">
                            {ts.incomeNextDateLabel(
                              formatDisplayDate(previewStatus.nextRenewalDateISO, language)
                            )}
                            {' · '}
                            <span className="font-semibold text-[var(--ger-positive)]">
                              {formatDueDaysLeftText(previewStatus.daysUntilRenewal, language)}
                            </span>
                            {previewStatus.wasClampedToMonthEnd ? (
                              <span className="text-[var(--ger-muted)]">
                                {' · '}
                                {formatAdjustedDayBadge(
                                  previewDay,
                                  previewStatus.effectiveBillingDay,
                                  language
                                )}
                              </span>
                            ) : null}
                          </p>
                          {previewStatus.isDueToday && incomeAutoDeposit && incomeAccountId ? (
                            <p className="text-[11px] font-medium text-[var(--ger-positive)]">
                              {ts.autoDepositDueTodayHint}
                            </p>
                          ) : null}
                        </div>
                      );
                    })()}
                    <p className="mt-1 text-[11px] text-[var(--ger-subtle)]">{ts.billingDayHint}</p>
                    {formErrors.billingDay ? (
                      <p className="mt-1 text-xs text-[var(--ger-negative)]">
                        {formErrors.billingDay}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                      {ts.incomeDurationLabel}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="inline-flex rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setIncomeTotalMonthsMode('ongoing');
                            setFormErrors((prev) => ({ ...prev, totalMonths: '' }));
                          }}
                          className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            incomeTotalMonthsMode === 'ongoing'
                              ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                              : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                          }`}
                        >
                          {ts.durationOngoing}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIncomeTotalMonthsMode('fixed')}
                          className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            incomeTotalMonthsMode === 'fixed'
                              ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                              : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                          }`}
                        >
                          {ts.durationFixedMonths}
                        </button>
                      </div>

                      {incomeTotalMonthsMode === 'fixed' ? (
                        <div className="relative">
                          <input
                            id="rec-inc-total-months"
                            type="number"
                            min="1"
                            max="120"
                            value={incomeTotalMonthsRaw}
                            onChange={(e) => setIncomeTotalMonthsRaw(e.target.value)}
                            aria-label={ts.incomeDurationLabel}
                            className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2 pl-3 pr-16 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--ger-muted)]">
                            {ts.monthsUnit}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    {editingIncome && incomeTotalMonthsMode === 'fixed' ? (
                      <p className="mt-1 text-[11px] text-[var(--ger-ink-secondary)] font-num tabular-nums">
                        {ts.incomeDurationProgressLabel(
                          getSubscriptionChargedCount(editingIncome, transactions),
                          Math.max(1, Math.min(120, Math.trunc(Number(incomeTotalMonthsRaw) || 1)))
                        )}
                      </p>
                    ) : null}
                    {formErrors.totalMonths ? (
                      <p className="mt-1 text-xs text-[var(--ger-negative)]">
                        {formErrors.totalMonths}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="rec-inc-weekday"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.weeklyPayDayLabel}
                  </label>
                  <select
                    id="rec-inc-weekday"
                    value={incomePayWeekday}
                    onChange={(e) => setIncomePayWeekday(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((val) => (
                      <option key={val} value={val}>
                        {localizeWeekday(val, language)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="rec-inc-remind"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.remindDaysLabel}
                  </label>
                  <select
                    id="rec-inc-remind"
                    value={incomeRemindDaysRaw}
                    onChange={(e) => setIncomeRemindDaysRaw(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="0">{ts.remindSameDay}</option>
                    <option value="1">{ts.remindDaysOption(1)}</option>
                    <option value="3">{ts.remindDaysOption(3)}</option>
                    <option value="5">{ts.remindDaysOption(5)}</option>
                    <option value="7">{ts.remindDaysOption(7)}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rec-inc-cat"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.linkedCategory}
                  </label>
                  <select
                    id="rec-inc-cat"
                    value={incomeCategoryId}
                    onChange={(e) => setIncomeCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{ts.noneOption}</option>
                    {incomeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {localizeCategoryName(c, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="rec-inc-acc"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.depositAccountLabel}
                  </label>
                  <select
                    id="rec-inc-acc"
                    value={incomeAccountId}
                    onChange={(e) => {
                      const accId = e.target.value;
                      setIncomeAccountId(accId);
                      if (accId && accountCurrencies[accId]) {
                        setIncomeCurrency(accountCurrencies[accId]);
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{ts.noneOption}</option>
                    {activeAccounts.map((acc) => {
                      const accCur = acc.currency ?? currency;
                      return (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({formatCurrency(acc.balance, accCur)})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)]/70 p-3.5 space-y-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="rec-inc-auto-deposit"
                    type="checkbox"
                    checked={incomeAutoDeposit}
                    onChange={(e) => setIncomeAutoDeposit(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--ger-border)] accent-[var(--ger-positive)]"
                  />
                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-[var(--ger-ink)]">
                      {ts.autoDepositLabel}
                    </span>
                    <p className="text-[11px] leading-relaxed text-[var(--ger-muted)]">
                      {ts.autoDepositHint}
                    </p>
                    {incomeAutoDeposit && !incomeAccountId ? (
                      <p className="text-[11px] font-medium text-[var(--ger-warning)]">
                        {ts.autoDepositNeedsAccountHint}
                      </p>
                    ) : null}
                  </div>
                </label>
              </div>

              <div>
                <label
                  htmlFor="rec-inc-notes"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {ts.notesLabel}
                </label>
                <input
                  id="rec-inc-notes"
                  type="text"
                  maxLength={300}
                  value={incomeNotes}
                  onChange={(e) => setIncomeNotes(e.target.value)}
                  placeholder={tri.notesPlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {saving ? tAll.txModal.saving : ts.saveRecurringIncome}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
