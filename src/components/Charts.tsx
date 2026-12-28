import { useId, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Plus,
} from 'lucide-react';
import {
  Account,
  CurrencyCode,
  DashboardPeriodMode,
  ExchangeRatesMap,
  LanguageCode,
  TransactionInput,
} from '../types/finance';
import {
  CategoryBreakdownItem,
  MonthlySeriesPoint,
  convertCurrency,
  formatCompactTick,
  formatCurrency,
  maskAccountNumber,
} from '../utils/finance';
import { getTranslations, localizeAccountType } from '../utils/i18n';

interface CustomTooltipPayloadItem {
  payload?: MonthlySeriesPoint;
}

interface IncomeExpenseTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  currency: CurrencyCode;
  language: LanguageCode;
}

function CashFlowTooltip({
  active,
  payload,
  currency,
  language,
}: IncomeExpenseTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const t = getTranslations(language).dashboard;

  return (
    <div className="rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] backdrop-blur-xl px-3.5 py-2.5 text-xs shadow-2xl">
      <p className="font-display font-semibold text-[var(--ger-ink)] mb-1.5">{point.label}</p>
      <div className="space-y-1 font-num tabular-nums">
        <div className="flex items-center justify-between gap-5">
          <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--ger-positive)]" aria-hidden="true" />
            <span>{t.incomeLabel}</span>
          </span>
          <span className="font-medium text-[var(--ger-positive)]">
            {formatCurrency(point.income, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
            <span className="h-2 w-2 rounded-full bg-[var(--ger-negative)]" aria-hidden="true" />
            <span>{t.expensesLabel}</span>
          </span>
          <span className="font-medium text-[var(--ger-negative)]">
            {formatCurrency(point.expenses, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5 border-t border-[var(--ger-border)] pt-1.5 mt-1.5">
          <span className="text-[var(--ger-muted)]">
            {language === 'mn' ? 'Цэвэр' : 'Net'}
          </span>
          <span
            className={
              point.net >= 0
                ? 'font-semibold text-[var(--ger-positive)]'
                : 'font-semibold text-[var(--ger-negative)]'
            }
          >
            {formatCurrency(point.net, currency, { showSign: true })}
          </span>
        </div>
      </div>
    </div>
  );
}

interface CashFlowAreaChartProps {
  data: MonthlySeriesPoint[];
  currency: CurrencyCode;
  language: LanguageCode;
  periodMode: DashboardPeriodMode;
  selectedYearLabel: string;
  headlineAmount: number;
  headlineLabel: string;
  deltaSlot?: React.ReactNode;
  hideBalances?: boolean;
  compact?: boolean;
}

export function CashFlowAreaChart({
  data,
  currency,
  language,
  periodMode,
  selectedYearLabel,
  headlineAmount,
  headlineLabel,
  deltaSlot,
  hideBalances = false,
  compact = false,
}: CashFlowAreaChartProps) {
  const uid = useId().replace(/:/g, '');
  const incomeGradId = `ger-inc-${uid}`;
  const expenseGradId = `ger-exp-${uid}`;
  const t = getTranslations(language).dashboard;
  const hasAnyData = data.some((d) => d.income > 0 || d.expenses > 0);

  const chartSubtitle =
    periodMode === 'weekly'
      ? t.trailing6Weeks
      : periodMode === 'yearly'
        ? t.months12Year(selectedYearLabel)
        : periodMode === 'all'
          ? t.allTimeHistory
          : t.trailing6Months;

  const formatVal = (val: number, opts?: { showSign?: boolean }) =>
    hideBalances ? '••••••' : formatCurrency(val, currency, opts);

  return (
    <div className="relative overflow-hidden h-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col justify-between">
      {/* Soft theme-aware studio light sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/4 h-44 w-72 rounded-full blur-3xl"
        style={{ backgroundColor: 'var(--ger-card-glow)' }}
      />

      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{headlineLabel}</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
            <span
              className={`font-display text-2xl sm:text-[26px] font-semibold font-num tabular-nums tracking-tight ${
                headlineAmount >= 0 ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-negative)]'
              }`}
            >
              {formatVal(headlineAmount, { showSign: true })}
            </span>
            {deltaSlot}
          </div>
          <p className="mt-1 text-xs text-[var(--ger-muted)]">{chartSubtitle}</p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[var(--ger-muted)] shrink-0 pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--ger-positive)]" aria-hidden="true" />
            <span>{t.incomeLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-0.5 w-3.5 rounded-full bg-[var(--ger-negative)]"
              aria-hidden="true"
            />
            <span>{t.expensesLabel}</span>
          </span>
        </div>
      </div>

      {!hasAnyData ? (
        <div
          className={`relative flex ${compact ? 'h-48' : 'h-60'} items-center justify-center rounded-xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 px-4 text-center`}
        >
          <p className="text-xs sm:text-sm text-[var(--ger-muted)] max-w-xs">{t.noChartData}</p>
        </div>
      ) : (
        <div
          className={`relative ${compact ? 'h-52' : 'h-64'} w-full min-w-0`}
          role="img"
          aria-label={t.cashFlowTrendTitle}
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={compact ? 196 : 240}>
            <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id={incomeGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ger-positive)" stopOpacity={0.30} />
                  <stop offset="88%" stopColor="var(--ger-positive)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id={expenseGradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--ger-negative)" stopOpacity={0.18} />
                  <stop offset="90%" stopColor="var(--ger-negative)" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--ger-border)"
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: 'var(--ger-muted)', fontSize: 11 }}
                dy={8}
              />
              <YAxis
                width={64}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (hideBalances ? '' : formatCompactTick(v))}
                tick={{
                  fill: 'var(--ger-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                }}
              />
              <Tooltip
                cursor={{
                  stroke: 'var(--ger-accent)',
                  strokeWidth: 1,
                  strokeDasharray: '3 3',
                  strokeOpacity: 0.65,
                }}
                content={<CashFlowTooltip currency={currency} language={language} />}
              />
              <Area
                type="monotone"
                dataKey="income"
                name={t.incomeLabel}
                stroke="var(--ger-positive)"
                strokeWidth={2.4}
                fill={`url(#${incomeGradId})`}
                activeDot={{
                  r: 5,
                  fill: 'var(--ger-positive)',
                  stroke: 'var(--ger-surface)',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="expenses"
                name={t.expensesLabel}
                stroke="var(--ger-negative)"
                strokeWidth={2}
                strokeDasharray="5 4"
                fill={`url(#${expenseGradId})`}
                activeDot={{
                  r: 4.5,
                  fill: 'var(--ger-negative)',
                  stroke: 'var(--ger-surface)',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

interface AccountCardsDeckProps {
  accounts: Account[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  language: LanguageCode;
  hideBalances?: boolean;
  onQuickAdd: (prefill?: Partial<TransactionInput>) => void;
  onManageAccounts: () => void;
}

interface BankCardSurface {
  gradient: string;
  glow: string;
  border: string;
}

function getBankCardSurface(bankName?: string): BankCardSurface {
  const lower = (bankName || '').toLowerCase();
  if (lower.includes('khan') || lower.includes('хаан')) {
    return {
      gradient: 'from-[#1B2221] via-[#131717] to-[#0B0D0E]',
      glow: 'rgba(52, 211, 153, 0.55)',
      border: 'border-white/15',
    };
  }
  if (lower.includes('golomt') || lower.includes('голомт')) {
    return {
      gradient: 'from-[#1E1E28] via-[#14141B] to-[#0B0B0F]',
      glow: 'rgba(161, 161, 170, 0.55)',
      border: 'border-white/15',
    };
  }
  if (lower.includes('tdb') || lower.includes('худалдаа')) {
    return {
      gradient: 'from-[#1B2026] via-[#13161B] to-[#0B0D10]',
      glow: 'rgba(228, 228, 231, 0.50)',
      border: 'border-white/15',
    };
  }
  if (lower.includes('xac') || lower.includes('хас')) {
    return {
      gradient: 'from-[#24201B] via-[#171513] to-[#0E0D0C]',
      glow: 'rgba(251, 191, 36, 0.45)',
      border: 'border-white/15',
    };
  }
  if (lower.includes('state') || lower.includes('төрийн')) {
    return {
      gradient: 'from-[#1D2026] via-[#14161A] to-[#0C0D10]',
      glow: 'rgba(212, 212, 216, 0.50)',
      border: 'border-white/15',
    };
  }
  if (lower.includes('m bank') || lower.includes('м банк')) {
    return {
      gradient: 'from-[#241B22] via-[#171317] to-[#0E0B0E]',
      glow: 'rgba(244, 114, 182, 0.45)',
      border: 'border-white/15',
    };
  }
  return {
    gradient: 'from-[#23232A] via-[#16161B] to-[#0C0C10]',
    glow: 'rgba(255, 255, 255, 0.42)',
    border: 'border-white/16',
  };
}

export function AccountCardsDeck({
  accounts,
  currency,
  exchangeRates,
  language,
  hideBalances = false,
  onQuickAdd,
  onManageAccounts,
}: AccountCardsDeckProps) {
  const activeAccounts = accounts.filter((a) => !a.archived);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const tAll = getTranslations(language);
  const t = tAll.dashboard;

  const safeIndex =
    activeAccounts.length > 0 ? Math.min(selectedIndex, activeAccounts.length - 1) : 0;
  const currentAccount = activeAccounts[safeIndex] ?? null;

  const handleStep = (delta: number) => {
    if (activeAccounts.length <= 1) return;
    setSelectedIndex((prev) => (prev + delta + activeAccounts.length) % activeAccounts.length);
  };

  const accCur = currentAccount?.currency ?? currency;
  const showApprox = Boolean(currentAccount && accCur !== currency);
  const convertedBalance = currentAccount
    ? convertCurrency(currentAccount.balance, accCur, currency, exchangeRates)
    : 0;
  const cardSurface = getBankCardSurface(currentAccount?.bankName);

  return (
    <div className="h-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col justify-between gap-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)] truncate">
            {t.myAccountsTitle}
          </h2>
          <span className="text-xs text-[var(--ger-muted)] font-num tabular-nums shrink-0">
            {activeAccounts.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onManageAccounts}
          className="text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.manageAccountsAction}
        </button>
      </div>

      {/* Luminous Satin Metallic Account Card */}
      {currentAccount ? (
        <div className="space-y-3">
          <div
            className={`relative overflow-hidden rounded-2xl border ${cardSurface.border} bg-gradient-to-br ${cardSurface.gradient} p-5 text-white shadow-[0_14px_30px_-14px_rgba(2,6,23,0.65)]`}
          >
            {/* Soft directional studio light reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-10 h-44 w-44 rounded-full opacity-[0.28] blur-2xl"
              style={{ backgroundColor: cardSurface.glow }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
            />

            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-300/85 truncate">
                  {currentAccount.bankName || localizeAccountType(currentAccount.type, language)}
                </p>
                <p className="mt-0.5 font-display text-sm font-semibold text-white truncate">
                  {currentAccount.name}
                </p>
              </div>
              {/* Subtle metallic EMV chip accent + currency */}
              <div className="flex items-center gap-2 shrink-0">
                <span
                  aria-hidden="true"
                  className="h-5 w-7 rounded-md border border-white/20 bg-gradient-to-br from-white/25 to-white/5"
                />
                <span className="text-[11px] font-medium tracking-wider text-slate-300 font-num">
                  {accCur}
                </span>
              </div>
            </div>

            <div className="relative mt-6">
              <p className="text-[26px] leading-none font-semibold font-num tabular-nums tracking-tight text-white truncate">
                {hideBalances ? '••••••' : formatCurrency(currentAccount.balance, accCur)}
              </p>
              {showApprox ? (
                <p className="mt-1.5 text-[11px] text-slate-300/80 font-num tabular-nums">
                  {hideBalances
                    ? '••••'
                    : tAll.accounts.convertedApprox(formatCurrency(convertedBalance, currency))}
                </p>
              ) : (
                <p className="mt-1.5 text-[11px] text-slate-300/70">
                  {localizeAccountType(currentAccount.type, language)}
                </p>
              )}
            </div>

            <div className="relative mt-5 flex items-center justify-between gap-2 pt-3 border-t border-white/12 text-[11px] text-slate-300/85 font-num tabular-nums">
              <span className="truncate">
                {currentAccount.accountNumber
                  ? maskAccountNumber(currentAccount.accountNumber)
                  : `•••• ${currentAccount.id.slice(-4).toUpperCase()}`}
              </span>
              {activeAccounts.length > 1 ? (
                <span>
                  {safeIndex + 1} / {activeAccounts.length}
                </span>
              ) : null}
            </div>
          </div>

          {/* Account Switcher Controls (when >1 active account) */}
          {activeAccounts.length > 1 ? (
            <div className="flex items-center justify-between gap-2 px-0.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Previous account"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {activeAccounts.map((acc, idx) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    aria-label={acc.name}
                    aria-pressed={idx === safeIndex}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex
                        ? 'w-5 bg-[var(--ger-accent)]'
                        : 'w-1.5 bg-[var(--ger-border-strong)] hover:bg-[var(--ger-muted)]'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Next account"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 p-6 text-center">
          <Landmark className="h-5 w-5 text-[var(--ger-muted)] mb-2" aria-hidden="true" />
          <p className="text-xs text-[var(--ger-muted)]">{t.noAccountsYet}</p>
          <button
            type="button"
            onClick={onManageAccounts}
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ger-btn-bg)] px-3 text-xs font-medium text-[var(--ger-btn-text)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.manageAccountsAction}</span>
          </button>
        </div>
      )}

      {/* 3 Working Quick Actions bound to active account */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={() =>
            onQuickAdd({
              type: 'expense',
              accountId: currentAccount?.id,
              currency: currentAccount?.currency,
            })
          }
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ger-negative)] shrink-0" aria-hidden="true" />
          <span className="truncate">{t.quickExpenseBtn}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onQuickAdd({
              type: 'income',
              accountId: currentAccount?.id,
              currency: currentAccount?.currency,
            })
          }
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowDownLeft className="h-3.5 w-3.5 text-[var(--ger-positive)] shrink-0" aria-hidden="true" />
          <span className="truncate">{t.quickIncomeBtn}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onQuickAdd({
              type: 'transfer',
              accountId: currentAccount?.id,
              currency: currentAccount?.currency,
            })
          }
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap cursor-pointer"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--ger-muted)] shrink-0" aria-hidden="true" />
          <span className="truncate">{t.quickTransferBtn}</span>
        </button>
      </div>
    </div>
  );
}

interface RefinedSpendingDonutProps {
  items: CategoryBreakdownItem[];
  currency: CurrencyCode;
  periodLabel: string;
  language: LanguageCode;
  hideBalances?: boolean;
  onSelectCategory?: (categoryId: string) => void;
}

export function RefinedSpendingDonut({
  items,
  currency,
  periodLabel,
  language,
  hideBalances = false,
  onSelectCategory,
}: RefinedSpendingDonutProps) {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const t = getTranslations(language).dashboard;
  const totalSpent = items.reduce((sum, item) => sum + item.amount, 0);

  const radius = 58;
  const strokeWidth = 15;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = items.map((item) => {
    const ratio = totalSpent > 0 ? item.amount / totalSpent : 0;
    const length = ratio * circumference;
    const gap = items.length > 1 ? 2.5 : 0;
    const seg = {
      ...item,
      dashArray: `${Math.max(1, length - gap)} ${circumference}`,
      dashOffset: -cumulativeOffset,
    };
    cumulativeOffset += length;
    return seg;
  });

  const activeItem = hoveredCat
    ? items.find((i) => i.categoryId === hoveredCat) ?? null
    : null;

  if (items.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 px-4 text-center">
        <p className="text-xs text-[var(--ger-muted)]">
          {t.noExpensesForMonth(periodLabel)}
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
      <div className="sm:col-span-5 flex items-center justify-center">
        <div className="relative h-40 w-40">
          <svg
            viewBox="0 0 156 156"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={`${t.spendingBreakdown}: ${formatCurrency(totalSpent, currency)}`}
          >
            <circle
              cx="78"
              cy="78"
              r={radius}
              fill="none"
              stroke="var(--ger-track)"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => {
              const isFocused = hoveredCat === null || hoveredCat === seg.categoryId;
              return (
                <circle
                  key={seg.categoryId}
                  cx="78"
                  cy="78"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredCat === seg.categoryId ? strokeWidth + 3 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  opacity={isFocused ? 0.92 : 0.25}
                  className="transition-all duration-150 cursor-pointer"
                  onMouseEnter={() => setHoveredCat(seg.categoryId)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onClick={() => onSelectCategory?.(seg.categoryId)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span className="text-[10px] font-medium text-[var(--ger-muted)] truncate max-w-[92px]">
              {activeItem ? activeItem.name : t.totalSpent}
            </span>
            <span className="mt-0.5 text-sm font-semibold text-[var(--ger-ink)] font-num tabular-nums truncate max-w-[100px]">
              {hideBalances
                ? '••••'
                : formatCurrency(activeItem ? activeItem.amount : totalSpent, currency)}
            </span>
            {activeItem ? (
              <span className="text-[10px] font-medium text-[var(--ger-muted)] font-num tabular-nums">
                {activeItem.sharePct.toFixed(1)}%
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="sm:col-span-7 space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
        {items.slice(0, 8).map((item) => {
          const isActive = hoveredCat === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onMouseEnter={() => setHoveredCat(item.categoryId)}
              onMouseLeave={() => setHoveredCat(null)}
              onFocus={() => setHoveredCat(item.categoryId)}
              onBlur={() => setHoveredCat(null)}
              onClick={() => onSelectCategory?.(item.categoryId)}
              className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors ${
                onSelectCategory ? 'cursor-pointer ' : ''
              }${isActive ? 'bg-[var(--ger-hover)]' : 'hover:bg-[var(--ger-hover)]/60'}`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-[var(--ger-ink-secondary)]">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-num tabular-nums">
                  <span className="text-[11px] text-[var(--ger-muted)]">
                    {item.sharePct.toFixed(0)}%
                  </span>
                  <span className="font-medium text-[var(--ger-ink)]">
                    {hideBalances ? '••••' : formatCurrency(item.amount, currency)}
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--ger-track)]">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${Math.min(100, Math.max(2, item.sharePct))}%`,
                    backgroundColor: item.color,
                    opacity: isActive || hoveredCat === null ? 0.88 : 0.35,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* Legacy exports preserved for compatibility */
interface IncomeExpenseBarChartProps {
  data: MonthlySeriesPoint[];
  currency: CurrencyCode;
  language: LanguageCode;
  periodMode?: DashboardPeriodMode;
  selectedYearLabel?: string;
}

export function IncomeExpenseBarChart({
  data,
  currency,
  language,
  periodMode = 'monthly',
  selectedYearLabel = '',
}: IncomeExpenseBarChartProps) {
  const t = getTranslations(language).dashboard;
  const hasAnyData = data.some((d) => d.income > 0 || d.expenses > 0);
  const chartSubtitle =
    periodMode === 'weekly'
      ? t.trailing6Weeks
      : periodMode === 'yearly'
        ? t.months12Year(selectedYearLabel)
        : periodMode === 'all'
          ? t.allTimeHistory
          : t.trailing6Months;

  return (
    <div className="h-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col justify-between">
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
          {t.incomeVsExpenses}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--ger-muted)]">{chartSubtitle}</p>
      </div>
      {!hasAnyData ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 text-center">
          <p className="text-sm text-[var(--ger-muted)]">{t.noChartData}</p>
        </div>
      ) : (
        <div className="h-60 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <BarChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }} barGap={6}>
              <CartesianGrid vertical={false} stroke="var(--ger-border)" strokeDasharray="3 4" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--ger-muted)', fontSize: 11 }} />
              <YAxis width={68} axisLine={false} tickLine={false} tickFormatter={formatCompactTick} tick={{ fill: 'var(--ger-muted)', fontSize: 10 }} />
              <Tooltip content={<CashFlowTooltip currency={currency} language={language} />} />
              <Bar dataKey="income" name={t.incomeLabel} fill="var(--ger-positive)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="expenses" name={t.expensesLabel} fill="var(--ger-negative)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
