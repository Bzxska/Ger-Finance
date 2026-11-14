import { FormEvent, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Home,
  Pause,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Account,
  CURRENCIES,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  PeriodMode,
  RECURRING_PRESETS,
  RecurringGroup,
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
  getNormalizedRecurringGroup,
  getNormalizedWeekday,
  getOccurrenceDatesInPeriod,
  isRecurringPaidInPeriod,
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
  localizeRecurringGroup,
  localizeWeekday,
} from '../utils/i18n';
import {
  ValidationErrors,
  validateSubscriptionInput,
} from '../utils/validation';

interface SubscriptionsViewProps {
  subscriptions: Subscription[];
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
  onSaveSubscription: (
    data: SubscriptionInput,
    existing?: Subscription | null
  ) => Promise<void>;
  onToggleSubscriptionActive: (sub: Subscription) => Promise<void>;
  onRequestDeleteSubscription: (sub: Subscription) => void;
  onRecordSubscriptionPayment: (sub: Subscription) => void;
}

const RECURRING_GROUPS_ORDER: RecurringGroup[] = [
  'housing_utilities',
  'memberships',
  'subscriptions',
];

export function SubscriptionsView({
  subscriptions,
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
  onSaveSubscription,
  onToggleSubscriptionActive,
  onRequestDeleteSubscription,
  onRecordSubscriptionPayment,
}: SubscriptionsViewProps) {
  const [groupFilter, setGroupFilter] = useState<'all' | RecurringGroup>('all');

  // Recurring Expense Modal State
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [subName, setSubName] = useState('');
  const [subGroup, setSubGroup] = useState<RecurringGroup>('housing_utilities');
  const [subFrequency, setSubFrequency] = useState<RecurringFrequency>('monthly');
  const [subSubtype, setSubSubtype] = useState<RecurringSubtype>('general');
  const [subAmountRaw, setSubAmountRaw] = useState('');
  const [subCurrency, setSubCurrency] = useState<CurrencyCode>(currency);
  const [subBillingDayRaw, setSubBillingDayRaw] = useState('1');
  const [subBillingWeekday, setSubBillingWeekday] = useState(1);
  const [subRemindDaysRaw, setSubRemindDaysRaw] = useState('3');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [subAccountId, setSubAccountId] = useState('');
  const [subNotes, setSubNotes] = useState('');
  const [subErrors, setSubErrors] = useState<ValidationErrors>({});
  const [savingSub, setSavingSub] = useState(false);

  const subCurrencyMeta = getCurrencyMeta(subCurrency);

  const tAll = getTranslations(language);
  const ts = tAll.subscriptions;
  const td = tAll.dashboard;

  const activeAccounts = accounts.filter((a) => !a.archived);
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const accountCurrencies = buildAccountCurrencyMap(accounts, currency);

  const subStatuses = subscriptions
    .map((s) => computeSubscriptionStatus(s))
    .sort((a, b) => {
      if (a.subscription.active !== b.subscription.active) {
        return a.subscription.active ? -1 : 1;
      }
      return a.daysUntilRenewal - b.daysUntilRenewal;
    });

  const activeSubs = subscriptions.filter((s) => s.active);
  const groupTotals = computeRecurringGroupTotals(subscriptions, periodMode, {
    accounts,
    displayCurrency: currency,
    exchangeRates,
    monthKey: selectedMonth,
  });
  const dueSoonSubCount = subStatuses.filter((st) => st.isDueSoon).length;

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

  const openCreateSubModal = (defaultGroup?: RecurringGroup) => {
    const initialGroup = defaultGroup ?? (groupFilter !== 'all' ? groupFilter : 'housing_utilities');
    const defaultCat =
      initialGroup === 'housing_utilities'
        ? expenseCategories.find((c) => c.id === 'cat_utilities')?.id ?? expenseCategories[0]?.id ?? ''
        : initialGroup === 'memberships'
          ? expenseCategories.find((c) => c.id === 'cat_healthcare')?.id ?? expenseCategories[0]?.id ?? ''
          : expenseCategories[0]?.id ?? '';
    const defaultAccId = activeAccounts[0]?.id ?? '';
    setEditingSub(null);
    setSubName('');
    setSubGroup(initialGroup);
    setSubFrequency('monthly');
    setSubSubtype('general');
    setSubAmountRaw('');
    setSubCurrency((defaultAccId ? accountCurrencies[defaultAccId] : undefined) ?? currency);
    setSubBillingDayRaw(String(new Date().getDate()));
    setSubBillingWeekday(1);
    setSubRemindDaysRaw('3');
    setSubCategoryId(defaultCat);
    setSubAccountId(defaultAccId);
    setSubNotes('');
    setSubErrors({});
    setSubModalOpen(true);
  };

  const openEditSubModal = (sub: Subscription) => {
    setEditingSub(sub);
    setSubName(sub.name);
    setSubGroup(getNormalizedRecurringGroup(sub));
    setSubFrequency(getNormalizedRecurringFrequency(sub));
    setSubSubtype(sub.subtype ?? 'general');
    setSubAmountRaw(formatNumberInput(sub.amount));
    setSubCurrency(
      sub.currency ?? (sub.accountId ? accountCurrencies[sub.accountId] : undefined) ?? currency
    );
    setSubBillingDayRaw(String(sub.billingDay));
    setSubBillingWeekday(getNormalizedWeekday(sub));
    setSubRemindDaysRaw(String(sub.remindDaysBefore));
    setSubCategoryId(sub.categoryId);
    setSubAccountId(sub.accountId);
    setSubNotes(sub.notes);
    setSubErrors({});
    setSubModalOpen(true);
  };

  const applyPreset = (preset: RecurringUtilityPreset) => {
    setSubSubtype(preset.subtype);
    setSubGroup(preset.group);
    setSubName(localizePresetName(preset, language));
    if (categories.some((c) => c.id === preset.defaultCategoryId)) {
      setSubCategoryId(preset.defaultCategoryId);
    }
    setSubErrors((prev) => ({ ...prev, name: '' }));
  };

  const handleSubSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateSubscriptionInput(
      {
        name: subName,
        frequency: subFrequency,
        amountRaw: subAmountRaw,
        billingDayRaw: subBillingDayRaw,
        billingDayOfWeekRaw: String(subBillingWeekday),
        remindDaysRaw: subRemindDaysRaw,
        notes: subNotes,
      },
      language
    );
    if (!res.valid) {
      setSubErrors(res.errors);
      return;
    }
    setSavingSub(true);
    try {
      await onSaveSubscription(
        {
          name: subName.trim(),
          group: subGroup,
          frequency: subFrequency,
          subtype: subSubtype,
          amount: res.parsedAmount,
          currency: subCurrency,
          billingDay: res.parsedBillingDay,
          billingDayOfWeek: res.parsedBillingDayOfWeek,
          remindDaysBefore: res.parsedRemindDays,
          categoryId: subCategoryId,
          accountId: subAccountId,
          active: editingSub ? editingSub.active : true,
          notes: subNotes.trim(),
        },
        editingSub
      );
      setSubModalOpen(false);
    } finally {
      setSavingSub(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ger-ink)]">
            {ts.groupSubscriptions} & {ts.groupHousingUtilities}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--ger-muted)]">
            <span>Manage rent, utilities, memberships, and automated recurring billing schedules</span>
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
              ←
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
              →
            </button>
          </div>

          <button
            type="button"
            onClick={() => openCreateSubModal()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ts.addSubscription}</span>
          </button>
        </div>
      </div>

      {/* Prorated Group Breakdown Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">
            {periodMode === 'monthly' ? ts.monthlyTotal : ts.weeklyTotal}
          </p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(groupTotals.total, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--ger-muted)]">
            {ts.activeCount(activeSubs.length)} ·{' '}
            <span
              className={
                dueSoonSubCount > 0 ? 'text-[var(--ger-warning)] font-medium' : 'text-[var(--ger-positive)]'
              }
            >
              {dueSoonSubCount} {ts.dueSoonCount.toLowerCase()}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ger-muted)]">
            <Home className="h-3.5 w-3.5 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
            <span>{ts.groupHousingUtilities}</span>
          </div>
          <p className="mt-2 text-xl font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(groupTotals.housing_utilities, currency)}
            <span className="ml-1 text-xs font-normal text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ger-muted)]">
            <Users className="h-3.5 w-3.5 text-[var(--ger-positive)] shrink-0" aria-hidden="true" />
            <span>{ts.groupMemberships}</span>
          </div>
          <p className="mt-2 text-xl font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(groupTotals.memberships, currency)}
            <span className="ml-1 text-xs font-normal text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--ger-muted)]">
            <Repeat className="h-3.5 w-3.5 text-[var(--ger-warning)] shrink-0" aria-hidden="true" />
            <span>{ts.groupSubscriptions}</span>
          </div>
          <p className="mt-2 text-xl font-semibold text-[var(--ger-ink)] font-num tabular-nums">
            {formatCurrency(groupTotals.subscriptions, currency)}
            <span className="ml-1 text-xs font-normal text-[var(--ger-muted)]">
              {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
            </span>
          </p>
        </div>
      </div>

      {/* Group Filter Bar */}
      {subStatuses.length > 0 ? (
        <div
          role="group"
          aria-label={ts.groupLabel}
          className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1 w-fit"
        >
          {(
            [
              { id: 'all', label: ts.allGroups },
              { id: 'housing_utilities', label: ts.groupHousingUtilities },
              { id: 'memberships', label: ts.groupMemberships },
              { id: 'subscriptions', label: ts.groupSubscriptions },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGroupFilter(opt.id)}
              aria-pressed={groupFilter === opt.id}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                groupFilter === opt.id
                  ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                  : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      ) : null}

      {subStatuses.length === 0 ? (
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-6 py-14 text-center">
          <CalendarClock className="mx-auto h-7 w-7 text-[var(--ger-subtle)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[var(--ger-ink-secondary)]">{ts.noSubsTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--ger-muted)]">{ts.noSubsHint}</p>
          <button
            type="button"
            onClick={() => openCreateSubModal()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ts.createFirstSub}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {RECURRING_GROUPS_ORDER.filter(
            (grp) => groupFilter === 'all' || groupFilter === grp
          ).map((grp) => {
            const itemsInGroup = subStatuses.filter(
              (st) => getNormalizedRecurringGroup(st.subscription) === grp
            );
            if (itemsInGroup.length === 0 && groupFilter === 'all') return null;

            return (
              <section key={grp} aria-label={localizeRecurringGroup(grp, language)} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="text-sm font-semibold text-[var(--ger-ink)]">
                      {localizeRecurringGroup(grp, language)}
                    </h2>
                    <span className="text-xs text-[var(--ger-muted)] font-num tabular-nums">
                      ({itemsInGroup.length}) · {formatCurrency(groupTotals[grp], currency)}
                      {periodMode === 'monthly' ? ts.perMonthSuffix : ts.perWeekSuffix}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateSubModal(grp)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tAll.nav.addShort}</span>
                  </button>
                </div>

                {itemsInGroup.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-surface)] px-5 py-8 text-center text-xs text-[var(--ger-muted)]">
                    {ts.noSubsTitle}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {itemsInGroup.map((st) => {
                      const sub = st.subscription;
                      const catObj = sub.categoryId ? categoryMap.get(sub.categoryId) : undefined;
                      const catName = catObj ? localizeCategoryName(catObj, language) : null;
                      const accName = sub.accountId ? accountMap.get(sub.accountId) : null;
                      const freq = getNormalizedRecurringFrequency(sub);
                      const dueDatesInPeriod = getOccurrenceDatesInPeriod(
                        sub,
                        periodMode,
                        selectedMonth,
                        selectedWeekStartISO,
                        paydayDay
                      );
                      const isPaidThisPeriod = isRecurringPaidInPeriod(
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

                      const countdownText = !sub.active
                        ? ts.pausedStatus
                        : isPaidThisPeriod
                          ? ts.paidBadge
                          : st.daysUntilRenewal === 0
                            ? td.renewsToday
                            : st.daysUntilRenewal === 1
                              ? td.renewsTomorrow
                              : td.renewsInDays(st.daysUntilRenewal);

                      const statusColor = !sub.active
                        ? 'text-[var(--ger-subtle)]'
                        : isPaidThisPeriod
                          ? 'text-[var(--ger-positive)]'
                          : st.daysUntilRenewal === 0
                            ? 'text-[var(--ger-negative)]'
                            : st.isDueSoon
                              ? 'text-[var(--ger-warning)]'
                              : 'text-[var(--ger-muted)]';

                      const scheduleText =
                        freq === 'weekly'
                          ? ts.weeklyBadge(localizeWeekday(getNormalizedWeekday(sub), language))
                          : st.wasClampedToMonthEnd
                            ? formatAdjustedDayBadge(sub.billingDay, st.effectiveBillingDay, language)
                            : ts.billingDayBadge(sub.billingDay);

                      return (
                        <div
                          key={sub.id}
                          className={`rounded-xl border bg-[var(--ger-surface)] p-5 space-y-4 ${
                            st.isDueSoon && !isPaidThisPeriod
                              ? 'border-[var(--ger-warning)]/45'
                              : 'border-[var(--ger-border)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                {isPaidThisPeriod ? (
                                  <CheckCircle2
                                    className="h-4 w-4 text-[var(--ger-positive)] shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : st.isDueSoon ? (
                                  <BellRing
                                    className="h-4 w-4 text-[var(--ger-warning)] shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : null}
                                <h3 className="truncate text-base font-semibold text-[var(--ger-ink)]">
                                  {sub.name}
                                </h3>
                              </div>
                              <p className={`mt-1 text-xs font-medium ${statusColor}`}>
                                {countdownText}
                                {periodMode === 'weekly' && sub.active ? (
                                  <span className="text-[var(--ger-subtle)] font-normal">
                                    {' · '}
                                    {dueDatesInPeriod.length > 0
                                      ? ts.dueThisPeriod
                                      : ts.notDueThisWeek}
                                  </span>
                                ) : null}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-lg font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                                {formatCurrency(sub.amount, subCur)}
                                <span className="text-xs font-normal text-[var(--ger-muted)]">
                                  {freq === 'weekly' ? ts.perWeekSuffix : ts.perMonthSuffix}
                                </span>
                              </p>
                              {subCur !== currency ? (
                                <p className="text-[11px] text-[var(--ger-subtle)] font-num tabular-nums">
                                  {tAll.accounts.convertedApprox(
                                    formatCurrency(convertedSubAmount, currency)
                                  )}
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <div className="space-y-1 text-xs text-[var(--ger-muted)]">
                            <p className="flex flex-wrap items-center gap-1.5">
                              <span>{scheduleText}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-num tabular-nums">
                                {ts.nextDateLabel(formatDisplayDate(st.nextRenewalDateISO, language))}
                              </span>
                            </p>
                            <p className="flex flex-wrap items-center gap-1.5">
                              <span>{ts.remindWindowLabel(sub.remindDaysBefore)}</span>
                              {catName ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{catName}</span>
                                </>
                              ) : null}
                              {accName ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{accName}</span>
                                </>
                              ) : null}
                            </p>
                            {sub.notes ? (
                              <p className="pt-1 text-[var(--ger-subtle)] truncate">{sub.notes}</p>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ger-border)] pt-3">
                            <button
                              type="button"
                              onClick={() => onRecordSubscriptionPayment(sub)}
                              className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-accent)]/50 transition-colors whitespace-nowrap"
                            >
                              {ts.logPaymentAction}
                            </button>

                            <div className="flex items-center gap-1">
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
                                  <Play className="h-3.5 w-3.5 text-[var(--ger-positive)]" aria-hidden="true" />
                                )}
                                <span>{sub.active ? ts.pauseAction : ts.resumeAction}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditSubModal(sub)}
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
              </section>
            );
          })}
        </div>
      )}

      {/* Subscription Modal */}
      {subModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sub-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="sub-modal-title" className="text-lg font-semibold text-[var(--ger-ink)]">
                {editingSub ? ts.modalEditTitle : ts.modalCreateTitle}
              </h2>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                disabled={savingSub}
                aria-label={tAll.txModal.cancel}
                className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubSubmit} className="mt-5 space-y-4" noValidate>
              {!editingSub ? (
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {ts.presetsLabel}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {RECURRING_PRESETS.map((preset) => (
                      <button
                        key={preset.subtype}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] transition-colors"
                      >
                        {localizePresetName(preset, language)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="sub-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {ts.nameLabel}
                </label>
                <input
                  id="sub-name"
                  type="text"
                  maxLength={80}
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder={ts.namePlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {subErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{subErrors.name}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="sub-group"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.groupLabel}
                  </label>
                  <select
                    id="sub-group"
                    value={subGroup}
                    onChange={(e) => setSubGroup(e.target.value as RecurringGroup)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="housing_utilities">{ts.groupHousingUtilities}</option>
                    <option value="memberships">{ts.groupMemberships}</option>
                    <option value="subscriptions">{ts.groupSubscriptions}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sub-freq"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.frequencyLabel}
                  </label>
                  <select
                    id="sub-freq"
                    value={subFrequency}
                    onChange={(e) => setSubFrequency(e.target.value as RecurringFrequency)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="monthly">{ts.frequencyMonthly}</option>
                    <option value="weekly">{ts.frequencyWeekly}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="sub-amount"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.amountLabel(subCurrencyMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {subCurrencyMeta.symbol}
                    </span>
                    <input
                      id="sub-amount"
                      type="text"
                      inputMode="decimal"
                      value={subAmountRaw}
                      onChange={(e) => setSubAmountRaw(formatNumberInput(e.target.value))}
                      placeholder={subCurrencyMeta.decimals === 0 ? '0' : '0.00'}
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {subErrors.amount ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{subErrors.amount}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="sub-currency"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.currencyLabel}
                  </label>
                  <select
                    id="sub-currency"
                    value={subCurrency}
                    onChange={(e) => setSubCurrency(e.target.value as CurrencyCode)}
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

              {subFrequency === 'monthly' ? (
                <div>
                  <label
                    htmlFor="sub-billing-day"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.billingDayLabel}
                  </label>
                  <input
                    id="sub-billing-day"
                    type="number"
                    min="1"
                    max="31"
                    value={subBillingDayRaw}
                    onChange={(e) => setSubBillingDayRaw(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {(() => {
                    const previewDay = Math.max(
                      1,
                      Math.min(31, Math.trunc(Number(subBillingDayRaw) || 1))
                    );
                    const previewStatus = computeSubscriptionStatus({
                      id: 'preview',
                      uid: '',
                      name: subName || 'Preview',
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
                      <p className="mt-1.5 text-[11px] text-[var(--ger-ink-secondary)] font-num tabular-nums">
                        {ts.nextDateLabel(formatDisplayDate(previewStatus.nextRenewalDateISO, language))}
                        {' · '}
                        <span className="font-semibold text-[var(--ger-accent)]">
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
                    );
                  })()}
                  <p className="mt-1 text-[11px] text-[var(--ger-subtle)]">{ts.billingDayHint}</p>
                  {subErrors.billingDay ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{subErrors.billingDay}</p>
                  ) : null}
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="sub-billing-weekday"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.weeklyDayLabel}
                  </label>
                  <select
                    id="sub-billing-weekday"
                    value={subBillingWeekday}
                    onChange={(e) => setSubBillingWeekday(Number(e.target.value))}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {[
                      { val: 1, name: localizeWeekday(1, language) },
                      { val: 2, name: localizeWeekday(2, language) },
                      { val: 3, name: localizeWeekday(3, language) },
                      { val: 4, name: localizeWeekday(4, language) },
                      { val: 5, name: localizeWeekday(5, language) },
                      { val: 6, name: localizeWeekday(6, language) },
                      { val: 7, name: localizeWeekday(7, language) },
                    ].map((wd) => (
                      <option key={wd.val} value={wd.val}>
                        {wd.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="sub-remind"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.remindDaysLabel}
                  </label>
                  <select
                    id="sub-remind"
                    value={subRemindDaysRaw}
                    onChange={(e) => setSubRemindDaysRaw(e.target.value)}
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
                    htmlFor="sub-cat"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.linkedCategory}
                  </label>
                  <select
                    id="sub-cat"
                    value={subCategoryId}
                    onChange={(e) => setSubCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{ts.noneOption}</option>
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {localizeCategoryName(c, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sub-acc"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {ts.linkedAccount}
                  </label>
                  <select
                    id="sub-acc"
                    value={subAccountId}
                    onChange={(e) => {
                      const accId = e.target.value;
                      setSubAccountId(accId);
                      if (accId && accountCurrencies[accId]) {
                        setSubCurrency(accountCurrencies[accId]);
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{ts.noneOption}</option>
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency ?? currency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="sub-notes"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {ts.notesLabel}
                </label>
                <input
                  id="sub-notes"
                  type="text"
                  maxLength={300}
                  value={subNotes}
                  onChange={(e) => setSubNotes(e.target.value)}
                  placeholder={ts.notesPlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
                  disabled={savingSub}
                  className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="rounded-lg bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingSub ? tAll.txModal.saving : ts.saveSubscription}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
