import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CurrencyCode, DashboardPeriodMode, LanguageCode } from '../types/finance';
import {
  CategoryBreakdownItem,
  MonthlySeriesPoint,
  formatCompactTick,
  formatCurrency,
} from '../utils/finance';
import { getTranslations } from '../utils/i18n';

interface IncomeExpenseBarChartProps {
  data: MonthlySeriesPoint[];
  currency: CurrencyCode;
  language: LanguageCode;
  periodMode?: DashboardPeriodMode;
  selectedYearLabel?: string;
}

interface CustomTooltipPayloadItem {
  payload?: MonthlySeriesPoint;
}

interface IncomeExpenseTooltipProps {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  currency: CurrencyCode;
  language: LanguageCode;
}


function IncomeExpenseTooltip({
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
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
            <span className="h-2 w-2 rounded-xs bg-[var(--ger-accent)]" aria-hidden="true" />
            <span>{t.incomeLabel}</span>
          </span>
          <span className="font-medium text-[var(--ger-accent)]">
            {formatCurrency(point.income, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
            <span className="h-2 w-2 rounded-xs bg-[var(--ger-negative)]" aria-hidden="true" />
            <span>{t.expensesLabel}</span>
          </span>
          <span className="font-medium text-[var(--ger-negative)]">
            {formatCurrency(point.expenses, currency)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[var(--ger-border)] pt-1 mt-1">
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
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
            {t.incomeVsExpenses}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
            {chartSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[var(--ger-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--ger-accent)]" aria-hidden="true" />
            <span>{t.incomeLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--ger-negative)]/85" aria-hidden="true" />
            <span>{t.expensesLabel}</span>
          </span>
        </div>
      </div>

      {!hasAnyData ? (
        <div className="flex h-60 items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 text-center">
          <p className="text-sm text-[var(--ger-muted)]">{t.noChartData}</p>
        </div>
      ) : (
        <div className="h-60 w-full min-w-0" role="img" aria-label={t.incomeVsExpenses}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <BarChart
              data={data}
              margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
              barGap={6}
              barCategoryGap="24%"
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--ger-border)"
                strokeDasharray="3 4"
              />
              <XAxis
                dataKey="label"
                axisLine={{ stroke: 'var(--ger-border)' }}
                tickLine={false}
                tick={{ fill: 'var(--ger-muted)', fontSize: 11 }}
                dy={6}
              />
              <YAxis
                width={68}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatCompactTick}
                tick={{
                  fill: 'var(--ger-muted)',
                  fontSize: 10,
                  fontFamily: 'var(--font-mono)',
                }}
              />
              <Tooltip
                cursor={{ fill: 'var(--ger-hover)', opacity: 0.45 }}
                content={<IncomeExpenseTooltip currency={currency} language={language} />}
              />
              <Bar
                dataKey="income"
                name={t.incomeLabel}
                fill="var(--ger-accent)"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              />
              <Bar
                dataKey="expenses"
                name={t.expensesLabel}
                fill="var(--ger-negative)"
                fillOpacity={0.88}
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

interface CategoryDonutChartProps {
  items: CategoryBreakdownItem[];
  currency: CurrencyCode;
  monthLabel: string;
  language: LanguageCode;
}

export function CategoryDonutChart({
  items,
  currency,
  monthLabel,
  language,
}: CategoryDonutChartProps) {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);
  const t = getTranslations(language).dashboard;
  const totalSpent = items.reduce((sum, item) => sum + item.amount, 0);

  const radius = 64;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const segments = items.map((item) => {
    const ratio = totalSpent > 0 ? item.amount / totalSpent : 0;
    const length = ratio * circumference;
    const seg = {
      ...item,
      dashArray: `${Math.max(0, length - 2)} ${circumference}`,
      dashOffset: -cumulativeOffset,
    };
    cumulativeOffset += length;
    return seg;
  });

  const activeItem = hoveredCat
    ? items.find((i) => i.categoryId === hoveredCat) ?? null
    : null;

  return (
    <div className="h-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col space-y-4">
      <div>
        <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
          {t.spendingBreakdown}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
          {t.categoryDistFor(monthLabel)}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 text-center">
          <p className="text-sm text-[var(--ger-muted)]">
            {t.noExpensesForMonth(monthLabel)}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex items-center justify-center">
            <div className="relative h-44 w-44">
              <svg
                viewBox="0 0 180 180"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`${t.spendingBreakdown}: ${formatCurrency(totalSpent, currency)}`}
              >
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke="var(--ger-border)"
                  strokeWidth={strokeWidth}
                />
                {segments.map((seg) => {
                  const isFocused = hoveredCat === null || hoveredCat === seg.categoryId;
                  return (
                    <circle
                      key={seg.categoryId}
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredCat === seg.categoryId ? strokeWidth + 3 : strokeWidth}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      opacity={isFocused ? 1 : 0.3}
                      className="transition-opacity duration-150 cursor-pointer"
                      onMouseEnter={() => setHoveredCat(seg.categoryId)}
                      onMouseLeave={() => setHoveredCat(null)}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                <span className="text-[11px] font-medium text-[var(--ger-muted)] truncate max-w-[100px]">
                  {activeItem ? activeItem.name : t.totalSpent}
                </span>
                <span className="mt-0.5 text-sm font-semibold text-[var(--ger-ink)] font-num tabular-nums">
                  {formatCurrency(activeItem ? activeItem.amount : totalSpent, currency)}
                </span>
                {activeItem ? (
                  <span className="text-[11px] text-[var(--ger-accent)] font-num tabular-nums">
                    {activeItem.sharePct.toFixed(1)}%
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="sm:col-span-7 space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {items.map((item) => {
              const isActive = hoveredCat === item.categoryId;
              return (
                <button
                  key={item.categoryId}
                  type="button"
                  onMouseEnter={() => setHoveredCat(item.categoryId)}
                  onMouseLeave={() => setHoveredCat(null)}
                  onFocus={() => setHoveredCat(item.categoryId)}
                  onBlur={() => setHoveredCat(null)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                    isActive
                      ? 'bg-[var(--ger-hover)]'
                      : 'hover:bg-[var(--ger-hover)]/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-[var(--ger-ink-secondary)]">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 font-num tabular-nums">
                    <span className="text-[var(--ger-muted)]">{item.sharePct.toFixed(0)}%</span>
                    <span className="font-medium text-[var(--ger-ink)]">
                      {formatCurrency(item.amount, currency)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface DonutSlice {
  id: string;
  label: string;
  amount: number;
  color: string;
  sublabel?: string;
}

const ACCOUNT_DONUT_PALETTE = [
  '#34D399', // Khan Bank Emerald
  '#818CF8', // Golomt Indigo
  '#38BDF8', // TDB Sky
  '#FBBF24', // XacBank Amber
  '#60A5FA', // State Bank Blue
  '#F472B6', // M Bank Rose
  '#A78BFA', // Bogd Violet
  '#2DD4BF', // Capitron Teal
];

function getBankAccentColor(bankName: string | undefined, index: number): string {
  if (bankName) {
    const lower = bankName.toLowerCase();
    if (lower.includes('khan') || lower.includes('хаан')) return '#34D399';
    if (lower.includes('golomt') || lower.includes('голомт')) return '#818CF8';
    if (lower.includes('tdb') || lower.includes('худалдаа')) return '#38BDF8';
    if (lower.includes('xac') || lower.includes('хас')) return '#FBBF24';
    if (lower.includes('state') || lower.includes('төрийн')) return '#60A5FA';
    if (lower.includes('m bank') || lower.includes('м банк')) return '#F472B6';
    if (lower.includes('bogd') || lower.includes('богд')) return '#A78BFA';
    if (lower.includes('capitron') || lower.includes('капитрон')) return '#2DD4BF';
  }
  return ACCOUNT_DONUT_PALETTE[index % ACCOUNT_DONUT_PALETTE.length];
}

function MiniInteractiveDonut({
  title,
  subtitle,
  slices,
  centerLabel,
  centerValue,
  centerBadge,
  emptyLabel,
  currency,
  onSelectSlice,
}: {
  title: string;
  subtitle: string;
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  centerBadge?: string;
  emptyLabel: string;
  currency: CurrencyCode;
  onSelectSlice?: (sliceId: string) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const nonZeroSlices = slices.filter((s) => s.amount > 0);
  const total = nonZeroSlices.reduce((sum, s) => sum + s.amount, 0);

  const radius = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const segments = nonZeroSlices.map((slice) => {
    const fraction = total > 0 ? slice.amount / total : 0;
    const dashLength = Math.max(fraction * circumference - (nonZeroSlices.length > 1 ? 2 : 0), 1);
    const dashArray = `${dashLength} ${circumference}`;
    const dashOffset = -cumulativeFraction * circumference;
    cumulativeFraction += fraction;
    return {
      ...slice,
      sharePct: fraction * 100,
      dashArray,
      dashOffset,
    };
  });

  const activeSegment = segments.find((s) => s.id === hoveredId) ?? null;

  return (
    <div className="flex flex-col justify-between py-4 first:pt-0 last:pb-0 sm:py-0 sm:first:pr-5 sm:last:pl-5">
      <div>
        <div className="flex items-center justify-between gap-1.5">
          <h3 className="text-xs font-semibold text-[var(--ger-ink)] truncate">{title}</h3>
        </div>
        <p className="mt-0.5 text-[11px] text-[var(--ger-muted)] truncate">{subtitle}</p>
      </div>

      <div className="my-3 flex items-center justify-center">
        <div className="relative h-32 w-32">
          <svg
            viewBox="0 0 132 132"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="var(--ger-border)"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg) => {
              const isFocused = hoveredId === null || hoveredId === seg.id;
              return (
                <circle
                  key={seg.id}
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={hoveredId === seg.id ? strokeWidth + 2.5 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  opacity={isFocused ? 1 : 0.3}
                  className="transition-all duration-150 cursor-pointer"
                  onMouseEnter={() => setHoveredId(seg.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => onSelectSlice?.(seg.id)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2.5">
            {total === 0 ? (
              <span className="text-[10px] font-medium text-[var(--ger-subtle)] leading-tight">
                {emptyLabel}
              </span>
            ) : activeSegment ? (
              <>
                <span className="text-[10px] font-medium text-[var(--ger-muted)] truncate max-w-[82px]">
                  {activeSegment.label}
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[var(--ger-ink)] font-num tabular-nums truncate max-w-[88px]">
                  {formatCurrency(activeSegment.amount, currency)}
                </span>
                <span className="text-[10px] font-semibold text-[var(--ger-accent)] font-num tabular-nums">
                  {activeSegment.sharePct.toFixed(1)}%
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] font-medium text-[var(--ger-muted)] truncate max-w-[82px]">
                  {centerLabel}
                </span>
                <span className="mt-0.5 text-xs font-semibold text-[var(--ger-ink)] font-num tabular-nums truncate max-w-[88px]">
                  {centerValue}
                </span>
                {centerBadge ? (
                  <span className="text-[10px] font-medium text-[var(--ger-subtle)] font-num tabular-nums truncate max-w-[82px]">
                    {centerBadge}
                  </span>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
        {segments.length === 0 ? (
          <div className="py-2 text-center text-[11px] text-[var(--ger-subtle)]">{emptyLabel}</div>
        ) : (
          segments.map((seg) => {
            const isActive = hoveredId === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(seg.id)}
                onBlur={() => setHoveredId(null)}
                onClick={() => onSelectSlice?.(seg.id)}
                className={`w-full flex items-center justify-between gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] transition-colors ${
                  onSelectSlice ? 'cursor-pointer ' : ''
                }${
                  isActive ? 'bg-[var(--ger-hover)]' : 'hover:bg-[var(--ger-hover)]/60'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="h-2 w-2 rounded-xs shrink-0"
                    style={{ backgroundColor: seg.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-[var(--ger-ink-secondary)]">
                    {seg.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 font-num tabular-nums">
                  <span className="text-[10px] text-[var(--ger-muted)]">
                    {seg.sharePct.toFixed(0)}%
                  </span>
                  <span className="font-medium text-[var(--ger-ink)]">
                    {formatCurrency(seg.amount, currency)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

interface MultiDonutOverviewCardProps {
  categoryItems: CategoryBreakdownItem[];
  accounts: {
    id: string;
    name: string;
    bankName?: string;
    balance: number;
    currency?: CurrencyCode;
    archived?: boolean;
  }[];
  currency: CurrencyCode;
  periodLabel: string;
  language: LanguageCode;
  convertAmount: (amount: number, from: CurrencyCode, to: CurrencyCode) => number;
  onSelectCategory?: (categoryId: string) => void;
}

export function MultiDonutOverviewCard({
  categoryItems,
  accounts,
  currency,
  periodLabel,
  language,
  convertAmount,
  onSelectCategory,
}: MultiDonutOverviewCardProps) {
  const isMn = language === 'mn';

  // 1. Spending Breakdown Donut
  const totalSpent = categoryItems.reduce((sum, item) => sum + item.amount, 0);
  const spendingSlices: DonutSlice[] = categoryItems.map((item) => ({
    id: item.categoryId,
    label: item.name,
    amount: item.amount,
    color: item.color,
  }));

  // 2. Bank & Account Balance Donut
  const activeAccounts = accounts
    .filter((a) => !a.archived && a.balance > 0)
    .map((a, idx) => {
      const converted = convertAmount(a.balance, a.currency ?? currency, currency);
      return {
        id: a.id,
        label: a.bankName ? `${a.name} (${a.bankName})` : a.name,
        amount: Math.max(0, converted),
        color: getBankAccentColor(a.bankName, idx),
      };
    })
    .sort((a, b) => b.amount - a.amount);
  const totalAssets = activeAccounts.reduce((sum, a) => sum + a.amount, 0);

  return (
    <div className="h-full rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 flex flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
            {isMn ? 'Санхүүгийн бүтэц ба хуваарилалт' : 'Financial Structure & Allocation'}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
            {isMn
              ? `${periodLabel} — Зардлын задаргаа болон дансны хуваарилалт`
              : `${periodLabel} — Spending breakdown & account distribution`}
          </p>
        </div>
      </div>

      <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--ger-border)]">
        <MiniInteractiveDonut
          title={isMn ? '1. Зардлын задаргаа' : '1. Spending Breakdown'}
          subtitle={isMn ? 'Ангиллаарх зарцуулалт' : 'By category distribution'}
          slices={spendingSlices}
          centerLabel={isMn ? 'Нийт зарцуулсан' : 'Total Spent'}
          centerValue={formatCurrency(totalSpent, currency)}
          centerBadge={
            isMn
              ? `${categoryItems.length} ангилал`
              : `${categoryItems.length} categor${categoryItems.length === 1 ? 'y' : 'ies'}`
          }
          emptyLabel={isMn ? 'Зарлага бүртгэгдээгүй' : 'No expenses recorded'}
          currency={currency}
          onSelectSlice={onSelectCategory}
        />

        <MiniInteractiveDonut
          title={isMn ? '2. Дансны бүтэц' : '2. Bank & Accounts'}
          subtitle={isMn ? 'Банк болон дансны үлдэгдлээр' : 'Where your money is held'}
          slices={activeAccounts}
          centerLabel={isMn ? 'Нийт хөрөнгө' : 'Total Assets'}
          centerValue={formatCurrency(totalAssets, currency)}
          centerBadge={
            isMn
              ? `${activeAccounts.length} идэвхтэй данс`
              : `${activeAccounts.length} active account${activeAccounts.length === 1 ? '' : 's'}`
          }
          emptyLabel={isMn ? 'Үлдэгдэлтэй данс алга' : 'No positive balances'}
          currency={currency}
        />
      </div>
    </div>
  );
}

