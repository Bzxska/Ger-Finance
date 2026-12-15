import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Pencil, Plus, Target, Trash2, X } from 'lucide-react';
import {
  Account,
  CURRENCIES,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  Goal,
  GoalCategory,
  GoalContributionOptions,
  GoalInput,
  LanguageCode,
} from '../types/finance';
import {
  computeDateDaysLeft,
  convertCurrency,
  formatCurrency,
  formatDisplayDate,
  formatNumberInput,
  getCurrencyMeta,
  getEffectiveGoalCurrentAmount,
  getTodayISO,
  normalizeISODateToMonthDays,
  parseFormattedNumber,
} from '../utils/finance';
import {
  formatTargetDaysLeftText,
  getTranslations,
  localizeCategoryName,
  localizeCurrencyName,
  localizeGoalCategory,
} from '../utils/i18n';
import { ValidationErrors, validateGoalInput } from '../utils/validation';
import { DatePicker } from './DatePicker';

interface GoalsViewProps {
  goals: Goal[];
  accounts: Account[];
  categories?: Category[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  language: LanguageCode;
  onSaveGoal: (data: GoalInput, existing?: Goal | null) => Promise<void>;
  onContributeToGoal: (
    goal: Goal,
    addAmount: number,
    deductAccountId?: string,
    options?: GoalContributionOptions
  ) => Promise<void>;
  onRequestDeleteGoal: (goal: Goal) => void;
}

const GOAL_CATEGORIES: GoalCategory[] = ['emergency', 'housing', 'travel', 'education', 'general'];

export function GoalsView({
  goals,
  accounts,
  categories = [],
  currency,
  exchangeRates,
  language,
  onSaveGoal,
  onContributeToGoal,
  onRequestDeleteGoal,
}: GoalsViewProps) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalCategory>('emergency');
  const [goalCurrency, setGoalCurrency] = useState<CurrencyCode>(currency);
  const [goalTargetRaw, setGoalTargetRaw] = useState('');
  const [goalCurrentRaw, setGoalCurrentRaw] = useState('0');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [goalAccountId, setGoalAccountId] = useState('');
  const [goalSyncWithAccount, setGoalSyncWithAccount] = useState(false);
  const [goalNotes, setGoalNotes] = useState('');
  const [goalErrors, setGoalErrors] = useState<ValidationErrors>({});
  const [savingGoal, setSavingGoal] = useState(false);

  // Contribute Modal State
  const [contribGoal, setContribGoal] = useState<Goal | null>(null);
  const [contribMode, setContribMode] = useState<'transfer' | 'expense' | 'adjust'>('transfer');
  const [contribAmountRaw, setContribAmountRaw] = useState('');
  const [contribAccountId, setContribAccountId] = useState('');
  const [contribDateISO, setContribDateISO] = useState(() => getTodayISO());
  const [contribCategoryId, setContribCategoryId] = useState('cat_housing');
  const [contribError, setContribError] = useState('');
  const [savingContrib, setSavingContrib] = useState(false);

  const tAll = getTranslations(language);
  const tg = tAll.goals;
  const activeAccounts = accounts.filter((a) => !a.archived);
  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const accountMap = new Map(accounts.map((a) => [a.id, a]));

  useEffect(() => {
    const anyOpen = goalModalOpen || Boolean(contribGoal);
    if (!anyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (savingGoal || savingContrib) return;
      setGoalModalOpen(false);
      setContribGoal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goalModalOpen, contribGoal, savingGoal, savingContrib]);

  const totalGoalSaved = goals.reduce(
    (sum, g) =>
      sum +
      convertCurrency(
        getEffectiveGoalCurrentAmount(g, accounts, exchangeRates, currency),
        g.currency,
        currency,
        exchangeRates
      ),
    0
  );
  const totalGoalTargets = goals.reduce(
    (sum, g) => sum + convertCurrency(g.targetAmount, g.currency, currency, exchangeRates),
    0
  );

  const openCreateGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalCategory('emergency');
    setGoalCurrency(currency);
    setGoalTargetRaw('');
    setGoalCurrentRaw('0');
    setGoalTargetDate('');
    setGoalAccountId(activeAccounts[0]?.id ?? '');
    setGoalSyncWithAccount(false);
    setGoalNotes('');
    setGoalErrors({});
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalName(goal.name);
    setGoalCategory(goal.category ?? 'general');
    setGoalCurrency(goal.currency);
    setGoalTargetRaw(formatNumberInput(goal.targetAmount));
    setGoalCurrentRaw(formatNumberInput(goal.currentAmount));
    setGoalTargetDate(goal.targetDate ?? '');
    setGoalAccountId(goal.linkedAccountId ?? '');
    setGoalSyncWithAccount(Boolean(goal.syncWithAccount && goal.linkedAccountId));
    setGoalNotes(goal.notes ?? '');
    setGoalErrors({});
    setGoalModalOpen(true);
  };

  const handleGoalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalizedTargetDate = goalTargetDate
      ? normalizeISODateToMonthDays(goalTargetDate)
      : '';
    const syncedFlag = Boolean(goalSyncWithAccount && goalAccountId);
    const syncedCurrentVal = syncedFlag
      ? getEffectiveGoalCurrentAmount(
          {
            currentAmount: 0,
            currency: goalCurrency,
            linkedAccountId: goalAccountId,
            syncWithAccount: true,
          },
          accounts,
          exchangeRates,
          currency
        )
      : 0;
    const res = validateGoalInput(
      {
        name: goalName,
        category: goalCategory,
        targetAmountRaw: goalTargetRaw,
        currentAmountRaw: syncedFlag ? String(syncedCurrentVal) : goalCurrentRaw,
        targetDate: normalizedTargetDate,
        notes: goalNotes,
      },
      language
    );
    if (!res.valid) {
      setGoalErrors(res.errors);
      return;
    }
    setSavingGoal(true);
    try {
      await onSaveGoal(
        {
          name: goalName.trim(),
          category: goalCategory,
          targetAmount: res.parsedTarget,
          currentAmount: syncedFlag ? syncedCurrentVal : res.parsedCurrent,
          currency: goalCurrency,
          targetDate: normalizedTargetDate,
          linkedAccountId: goalAccountId,
          syncWithAccount: syncedFlag,
          notes: goalNotes.trim(),
        },
        editingGoal
      );
      setGoalModalOpen(false);
    } finally {
      setSavingGoal(false);
    }
  };

  const openContribModal = (goal: Goal) => {
    const hasLinkedActive = Boolean(
      goal.linkedAccountId && activeAccounts.some((a) => a.id === goal.linkedAccountId)
    );
    const fundingCandidates = activeAccounts.filter(
      (a) => !hasLinkedActive || a.id !== goal.linkedAccountId
    );
    const defaultMode: 'transfer' | 'expense' | 'adjust' =
      hasLinkedActive && fundingCandidates.length > 0
        ? 'transfer'
        : activeAccounts.length > 0
          ? 'expense'
          : 'adjust';
    const defaultSourceId =
      defaultMode === 'transfer'
        ? fundingCandidates[0]?.id ?? ''
        : defaultMode === 'expense'
          ? (hasLinkedActive ? goal.linkedAccountId : activeAccounts[0]?.id ?? '')
          : '';

    setContribGoal(goal);
    setContribMode(defaultMode);
    setContribAmountRaw('');
    setContribAccountId(defaultSourceId);
    setContribDateISO(getTodayISO());
    const defaultCat =
      expenseCategories.find((c) => c.id === 'cat_housing')?.id ??
      expenseCategories[0]?.id ??
      'cat_housing';
    setContribCategoryId(defaultCat);
    setContribError('');
  };

  const handleContribSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contribGoal) return;
    const amt = parseFormattedNumber(contribAmountRaw);
    if (!contribAmountRaw.trim() || !Number.isFinite(amt) || amt <= 0) {
      setContribError(tAll.validation.amountPositive);
      return;
    }
    if (amt > 1000000000000) {
      setContribError(tAll.validation.amountMax);
      return;
    }
    if (contribMode !== 'adjust' && !contribAccountId) {
      setContribError(tAll.validation.selectAccount);
      return;
    }
    setSavingContrib(true);
    try {
      await onContributeToGoal(
        contribGoal,
        amt,
        contribMode === 'adjust' ? undefined : contribAccountId || undefined,
        {
          mode: contribMode,
          sourceAccountId: contribMode === 'adjust' ? undefined : contribAccountId || undefined,
          dateISO: contribDateISO ? normalizeISODateToMonthDays(contribDateISO) : getTodayISO(),
          categoryId: contribMode === 'expense' ? contribCategoryId || 'cat_housing' : 'transfer',
          notes: contribGoal.name,
        }
      );
      setContribGoal(null);
    } finally {
      setSavingContrib(false);
    }
  };

  const goalCurMeta = getCurrencyMeta(goalCurrency);
  const contribAccount = contribAccountId ? accountMap.get(contribAccountId) : undefined;
  const contribAmtNum = parseFormattedNumber(contribAmountRaw);
  const showContribFx =
    Boolean(contribGoal) &&
    Boolean(contribAccount) &&
    (contribAccount?.currency ?? currency) !== contribGoal?.currency &&
    Number.isFinite(contribAmtNum) &&
    contribAmtNum > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
            {tg.tabGoals}
          </h1>
          <p className="mt-1 text-sm text-[var(--ger-muted)]">{tg.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openCreateGoal}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tg.newGoalBtn}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <section aria-label={tg.tabGoals} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{tg.kpiTotalSaved}</p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-positive)] font-num tabular-nums tracking-tight">
            {formatCurrency(totalGoalSaved, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{tg.kpiTotalTargets}</p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums tracking-tight">
            {formatCurrency(totalGoalTargets, currency)}
          </p>
        </div>
      </section>

      {goals.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-6 py-14 text-center">
          <Target className="mx-auto h-7 w-7 text-[var(--ger-subtle)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[var(--ger-ink-secondary)]">{tg.noGoalsTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--ger-muted)]">{tg.noGoalsHint}</p>
          <button
            type="button"
            onClick={openCreateGoal}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tg.createFirstGoal}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {goals.map((goal) => {
            const effectiveCurrent = getEffectiveGoalCurrentAmount(
              goal,
              accounts,
              exchangeRates,
              currency
            );
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.max(0, (effectiveCurrent / goal.targetAmount) * 100))
                : 0;
            const isCompleted = effectiveCurrent >= goal.targetAmount;
            const remainingAmt = Math.max(0, goal.targetAmount - effectiveCurrent);
            const linkedAcc = goal.linkedAccountId ? accountMap.get(goal.linkedAccountId) : undefined;
            const isSynced = Boolean(goal.syncWithAccount && linkedAcc);
            const convertedCurrent = convertCurrency(
              effectiveCurrent,
              goal.currency,
              currency,
              exchangeRates
            );

            return (
              <div
                key={goal.id}
                className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {isCompleted ? (
                        <CheckCircle2
                          className="h-4 w-4 text-[var(--ger-positive)] shrink-0"
                          aria-hidden="true"
                        />
                      ) : null}
                      <h2 className="font-display truncate text-base font-semibold text-[var(--ger-ink)]">
                        {goal.name}
                      </h2>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ger-muted)]">
                      <span>{localizeGoalCategory(goal.category, language)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{goal.currency}</span>
                      {linkedAcc ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{linkedAcc.name}</span>
                        </>
                      ) : null}
                      {isSynced ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[var(--ger-accent)]">
                            {tg.syncedBadge}
                          </span>
                        </>
                      ) : null}
                      {isCompleted ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[var(--ger-positive)]">
                            {tg.completedBadge}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`${tAll.transactions.editBtn} ${goal.name}`}
                      className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteGoal(goal)}
                      aria-label={`${tAll.transactions.deleteBtn} ${goal.name}`}
                      className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/15 hover:text-[var(--ger-negative)] transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2 font-num tabular-nums">
                    <div>
                      <span className="text-xl font-semibold text-[var(--ger-ink)]">
                        {formatCurrency(effectiveCurrent, goal.currency)}
                      </span>
                      <span className="ml-1.5 text-xs text-[var(--ger-muted)]">
                        / {formatCurrency(goal.targetAmount, goal.currency)}
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-[var(--ger-accent)]">
                      {Math.round(pct)}%
                    </span>
                  </div>

                  {goal.currency !== currency ? (
                    <p className="text-xs text-[var(--ger-subtle)] font-num tabular-nums">
                      {tAll.accounts.convertedApprox(formatCurrency(convertedCurrent, currency))}
                    </p>
                  ) : null}

                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(pct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={goal.name}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)] border border-[var(--ger-border)]"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        isCompleted ? 'bg-[var(--ger-positive)]' : 'bg-[var(--ger-progress)]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                  <span className="font-num tabular-nums">
                    {isCompleted
                      ? tg.completedBadge
                      : tg.remainingToTarget(formatCurrency(remainingAmt, goal.currency))}
                  </span>
                  {goal.targetDate ? (
                    (() => {
                      const targetInfo = computeDateDaysLeft(goal.targetDate);
                      return (
                        <span className="font-num tabular-nums">
                          {tg.targetDateLabel(
                            formatDisplayDate(
                              targetInfo?.normalizedDateISO ?? goal.targetDate,
                              language
                            )
                          )}
                          {targetInfo && !isCompleted ? (
                            <span
                              className={`ml-1.5 font-medium ${
                                targetInfo.isPast
                                  ? 'text-[var(--ger-negative)]'
                                  : targetInfo.daysLeft <= 7
                                    ? 'text-[var(--ger-warning)]'
                                    : 'text-[var(--ger-accent)]'
                              }`}
                            >
                              · {formatTargetDaysLeftText(targetInfo.daysLeft, language)}
                            </span>
                          ) : null}
                        </span>
                      );
                    })()
                  ) : null}
                </div>

                {goal.notes ? (
                  <p className="text-xs text-[var(--ger-subtle)] truncate">{goal.notes}</p>
                ) : null}

                <div className="border-t border-[var(--ger-border)] pt-3">
                  <button
                    type="button"
                    onClick={() => openContribModal(goal)}
                    className="h-8 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {tg.contributeBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Create/Edit Modal */}
      {goalModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="goal-modal-title" className="font-display text-lg font-semibold text-[var(--ger-ink)]">
                {editingGoal ? tg.goalModalEdit : tg.goalModalCreate}
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                disabled={savingGoal}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleGoalSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="goal-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {tg.goalNameLabel}
                </label>
                <input
                  id="goal-name"
                  type="text"
                  maxLength={80}
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder={tg.goalNamePlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {goalErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{goalErrors.name}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="goal-category"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.goalCategoryLabel}
                  </label>
                  <select
                    id="goal-category"
                    value={goalCategory}
                    onChange={(e) => setGoalCategory(e.target.value as GoalCategory)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {GOAL_CATEGORIES.map((gc) => (
                      <option key={gc} value={gc}>
                        {localizeGoalCategory(gc, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="goal-currency"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.currencyLabel}
                  </label>
                  <select
                    id="goal-currency"
                    value={goalCurrency}
                    onChange={(e) => setGoalCurrency(e.target.value as CurrencyCode)}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="goal-target"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.targetAmountLabel(goalCurMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {goalCurMeta.symbol}
                    </span>
                    <input
                      id="goal-target"
                      type="text"
                      inputMode="decimal"
                      value={goalTargetRaw}
                      onChange={(e) => setGoalTargetRaw(formatNumberInput(e.target.value))}
                      placeholder="1,000,000"
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {goalErrors.targetAmount ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{goalErrors.targetAmount}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="goal-current"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.currentAmountLabel(goalCurMeta.code)}
                  </label>
                  {goalSyncWithAccount && goalAccountId ? (
                    <div className="rounded-lg border border-[var(--ger-accent)]/40 bg-[var(--ger-accent)]/10 px-3 py-2.5 text-sm font-semibold text-[var(--ger-accent)] font-num tabular-nums">
                      {formatCurrency(
                        getEffectiveGoalCurrentAmount(
                          {
                            currentAmount: 0,
                            currency: goalCurrency,
                            linkedAccountId: goalAccountId,
                            syncWithAccount: true,
                          },
                          accounts,
                          exchangeRates,
                          currency
                        ),
                        goalCurrency
                      )}
                    </div>
                  ) : (
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                        {goalCurMeta.symbol}
                      </span>
                      <input
                        id="goal-current"
                        type="text"
                        inputMode="decimal"
                        value={goalCurrentRaw}
                        onChange={(e) => setGoalCurrentRaw(formatNumberInput(e.target.value))}
                        placeholder="0"
                        className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                      />
                    </div>
                  )}
                  {goalErrors.currentAmount ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{goalErrors.currentAmount}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="goal-target-date"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.targetDateOptionalLabel}
                  </label>
                  <DatePicker
                    id="goal-target-date"
                    value={goalTargetDate}
                    onChange={(nextIso) =>
                      setGoalTargetDate(
                        nextIso ? normalizeISODateToMonthDays(nextIso) : ''
                      )
                    }
                    language={language}
                    clearable
                  />
                  {goalTargetDate ? (
                    (() => {
                      const info = computeDateDaysLeft(goalTargetDate);
                      if (!info) return null;
                      return (
                        <p className="mt-1.5 text-[11px] text-[var(--ger-ink-secondary)] font-num tabular-nums">
                          {language === 'mn'
                            ? `Энэ сард ${info.daysInTargetMonth} хоногтой`
                            : `${info.daysInTargetMonth} days in month`}{' '}
                          ·{' '}
                          <span
                            className={`font-semibold ${
                              info.isPast
                                ? 'text-[var(--ger-negative)]'
                                : 'text-[var(--ger-accent)]'
                            }`}
                          >
                            {formatTargetDaysLeftText(info.daysLeft, language)}
                          </span>
                        </p>
                      );
                    })()
                  ) : null}
                  {goalErrors.targetDate ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{goalErrors.targetDate}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="goal-account"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.linkedAccountOptionalLabel}
                  </label>
                  <select
                    id="goal-account"
                    value={goalAccountId}
                    onChange={(e) => {
                      const nextAccId = e.target.value;
                      setGoalAccountId(nextAccId);
                      if (!nextAccId) {
                        setGoalSyncWithAccount(false);
                      }
                    }}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    <option value="">{tAll.subscriptions.noneOption}</option>
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.currency ?? currency})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {goalAccountId ? (
                <div className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)]/70 p-3.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      id="goal-sync-account"
                      type="checkbox"
                      checked={goalSyncWithAccount}
                      onChange={(e) => setGoalSyncWithAccount(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                    />
                    <div className="space-y-1">
                      <span className="block text-xs font-medium text-[var(--ger-ink)]">
                        {tg.syncWithAccountLabel}
                      </span>
                      <p className="text-[11px] leading-relaxed text-[var(--ger-muted)]">
                        {tg.syncWithAccountHint}
                      </p>
                    </div>
                  </label>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="goal-notes"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {tAll.subscriptions.notesLabel}
                </label>
                <input
                  id="goal-notes"
                  type="text"
                  maxLength={300}
                  value={goalNotes}
                  onChange={(e) => setGoalNotes(e.target.value)}
                  placeholder={tAll.subscriptions.notesPlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  disabled={savingGoal}
                  className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingGoal}
                  className="rounded-xl bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingGoal ? tAll.txModal.saving : tg.saveGoalBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Contribute Modal */}
      {contribGoal ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contrib-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <div>
                <h2 id="contrib-modal-title" className="font-display text-lg font-semibold text-[var(--ger-ink)]">
                  {tg.contributeModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)]">{contribGoal.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setContribGoal(null)}
                disabled={savingContrib}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleContribSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="contrib-amount"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {tg.contributeAmountLabel(contribGoal.currency)}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                    {getCurrencyMeta(contribGoal.currency).symbol}
                  </span>
                  <input
                    id="contrib-amount"
                    type="text"
                    inputMode="decimal"
                    value={contribAmountRaw}
                    onChange={(e) => {
                      setContribAmountRaw(formatNumberInput(e.target.value));
                      setContribError('');
                    }}
                    placeholder="100,000"
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                </div>
                {contribError ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{contribError}</p>
                ) : null}
              </div>

              {(() => {
                const linkedGoalAcc = contribGoal.linkedAccountId
                  ? accountMap.get(contribGoal.linkedAccountId)
                  : undefined;
                const transferSourceOptions = activeAccounts.filter(
                  (a) => !contribGoal.linkedAccountId || a.id !== contribGoal.linkedAccountId
                );
                const canTransfer = Boolean(
                  linkedGoalAcc && !linkedGoalAcc.archived && transferSourceOptions.length > 0
                );
                const canExpense = activeAccounts.length > 0;
                const accountChoices =
                  contribMode === 'transfer' ? transferSourceOptions : activeAccounts;

                return (
                  <>
                    <div>
                      <span className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                        {tg.contribModeLabel}
                      </span>
                      <div className="grid grid-cols-1 gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1">
                        {(
                          [
                            { id: 'transfer', label: tg.contribModeTransfer, disabled: !canTransfer },
                            { id: 'expense', label: tg.contribModeExpense, disabled: !canExpense },
                            { id: 'adjust', label: tg.contribModeAdjust, disabled: false },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={opt.disabled}
                            onClick={() => {
                              setContribMode(opt.id);
                              setContribError('');
                              if (opt.id === 'transfer') {
                                setContribAccountId(transferSourceOptions[0]?.id ?? '');
                              } else if (opt.id === 'expense') {
                                const stillValid = activeAccounts.some(
                                  (a) => a.id === contribAccountId
                                );
                                if (!stillValid) {
                                  setContribAccountId(activeAccounts[0]?.id ?? '');
                                }
                              }
                            }}
                            className={`rounded-md px-3 py-2 text-left text-xs font-medium transition-colors disabled:opacity-40 ${
                              contribMode === opt.id
                                ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                                : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {contribMode !== 'adjust' ? (
                      <>
                        <div>
                          <label
                            htmlFor="contrib-account"
                            className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                          >
                            {contribMode === 'transfer'
                              ? tg.contribSourceAccountLabel
                              : tg.deductFromAccountLabel}
                          </label>
                          <select
                            id="contrib-account"
                            value={contribAccountId}
                            onChange={(e) => {
                              setContribAccountId(e.target.value);
                              setContribError('');
                            }}
                            className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                          >
                            {accountChoices.map((acc) => (
                              <option key={acc.id} value={acc.id}>
                                {acc.name} ({acc.currency ?? currency})
                              </option>
                            ))}
                          </select>
                          {showContribFx && contribAccount ? (
                            <p className="mt-1.5 text-xs text-[var(--ger-accent)] font-num tabular-nums">
                              {tAll.accounts.convertedApprox(
                                formatCurrency(
                                  convertCurrency(
                                    contribAmtNum,
                                    contribGoal.currency,
                                    contribAccount.currency ?? currency,
                                    exchangeRates
                                  ),
                                  contribAccount.currency ?? currency
                                )
                              )}{' '}
                              ({contribAccount.name})
                            </p>
                          ) : null}
                        </div>

                        <div className="space-y-3 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 p-3">
                          <div
                            className={`grid grid-cols-1 ${
                              contribMode === 'expense' && expenseCategories.length > 0
                                ? 'sm:grid-cols-2'
                                : ''
                            } gap-3`}
                          >
                            <div>
                              <label
                                htmlFor="contrib-date"
                                className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1"
                              >
                                {tAll.txModal.dateLabel}
                              </label>
                              <DatePicker
                                id="contrib-date"
                                value={contribDateISO}
                                onChange={(nextIso) =>
                                  setContribDateISO(
                                    nextIso
                                      ? normalizeISODateToMonthDays(nextIso)
                                      : getTodayISO()
                                  )
                                }
                                language={language}
                                size="sm"
                                surface="surface"
                              />
                            </div>
                            {contribMode === 'expense' && expenseCategories.length > 0 ? (
                              <div>
                                <label
                                  htmlFor="contrib-category"
                                  className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1"
                                >
                                  {tAll.txModal.category}
                                </label>
                                <select
                                  id="contrib-category"
                                  value={contribCategoryId}
                                  onChange={(e) => setContribCategoryId(e.target.value)}
                                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2.5 py-2 text-xs text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                                >
                                  {expenseCategories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                      {localizeCategoryName(cat, language)}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-[var(--ger-muted)] leading-relaxed">
                            {contribMode === 'transfer' && linkedGoalAcc
                              ? tg.contribTransferHint(linkedGoalAcc.name)
                              : language === 'mn'
                                ? 'Данснаас хасах үед гүйлгээний бүртгэлд автоматаар зардал болгон бичигдэнэ.'
                                : 'Deducting from an account also records a linked expense transaction in your ledger.'}
                          </p>
                        </div>
                      </>
                    ) : null}
                  </>
                );
              })()}

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setContribGoal(null)}
                  disabled={savingContrib}
                  className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingContrib}
                  className="rounded-xl bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingContrib ? tAll.txModal.saving : tg.confirmContributionBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
