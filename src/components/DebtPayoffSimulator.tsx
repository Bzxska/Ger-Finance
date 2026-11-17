import React, { useEffect, useState } from 'react';
import { CurrencyCode, Loan } from '../types/finance';
import { formatCurrency, formatNumberInput, parseFormattedNumber } from '../utils/finance';
import { Translations } from '../utils/i18n';
import { Calculator, ChevronDown, Clock, TrendingDown, Zap } from 'lucide-react';

interface DebtPayoffSimulatorProps {
  loans: Loan[];
  currency: CurrencyCode;
  t: Translations;
}

export const DebtPayoffSimulator: React.FC<DebtPayoffSimulatorProps> = ({
  loans,
  t,
}) => {
  const activeLoans = loans.filter((l) => l.remainingBalance > 0);
  const firstLoan = activeLoans[0];
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedLoanId, setSelectedLoanId] = useState<string>(firstLoan?.id ?? '');
  const [extraPayment, setExtraPayment] = useState<string>(
    firstLoan?.currency === 'MNT' ? '50,000' : '150'
  );

  const selectedLoan = activeLoans.find((l) => l.id === selectedLoanId) ?? activeLoans[0];

  useEffect(() => {
    if (!selectedLoan) return;
    setExtraPayment((prev) => {
      if (selectedLoan.currency === 'MNT' && prev === '150') return '50,000';
      if (selectedLoan.currency !== 'MNT' && prev === '50,000') return '150';
      return prev;
    });
  }, [selectedLoan?.id, selectedLoan?.currency]);

  if (activeLoans.length === 0 || !selectedLoan) {
    return null;
  }

  const balance = selectedLoan.remainingBalance;
  const apr = selectedLoan.interestRate;
  const monthlyRate = apr / 100 / 12;
  const basePayment = selectedLoan.monthlyPayment > 0 ? selectedLoan.monthlyPayment : balance * 0.05;

  const extraRaw = parseFormattedNumber(extraPayment);
  const extra = Number.isFinite(extraRaw) && extraRaw > 0 ? extraRaw : 0;
  const newMonthlyPayment = basePayment + extra;
  const presetAmounts =
    selectedLoan.currency === 'MNT'
      ? ['50,000', '100,000', '250,000', '500,000']
      : ['50', '100', '250', '500'];

  const calculatePayoff = (principal: number, rate: number, payment: number) => {
    if (payment <= 0 || principal <= 0) return { months: 0, totalInterest: 0 };
    if (rate === 0) {
      const months = Math.ceil(principal / payment);
      return { months, totalInterest: 0 };
    }
    const monthlyInterest = principal * rate;
    if (payment <= monthlyInterest) {
      return { months: null, totalInterest: null };
    }

    let balanceLeft = principal;
    let months = 0;
    let totalInterest = 0;

    while (balanceLeft > 0 && months < 1200) {
      const interestForMonth = balanceLeft * rate;
      const principalForMonth = Math.min(balanceLeft, payment - interestForMonth);
      totalInterest += interestForMonth;
      balanceLeft -= principalForMonth;
      months++;
    }
    return { months, totalInterest };
  };

  const currentResult = calculatePayoff(balance, monthlyRate, basePayment);
  const acceleratedResult = calculatePayoff(balance, monthlyRate, newMonthlyPayment);

  const monthsSaved =
    currentResult.months !== null && acceleratedResult.months !== null
      ? Math.max(0, currentResult.months - acceleratedResult.months)
      : 0;

  const interestSaved =
    currentResult.totalInterest !== null && acceleratedResult.totalInterest !== null
      ? Math.max(0, currentResult.totalInterest - acceleratedResult.totalInterest)
      : 0;

  const timelineRatioPct =
    currentResult.months && currentResult.months > 0 && acceleratedResult.months !== null
      ? Math.min(100, Math.max(8, Math.round((acceleratedResult.months / currentResult.months) * 100)))
      : 100;

  const formatYearsMonths = (totalMonths: number | null) => {
    if (totalMonths === null) return t.goals.payoffExceedsPayment;
    const yrs = Math.floor(totalMonths / 12);
    const mos = totalMonths % 12;
    if (yrs === 0) return `${mos} mos`;
    if (mos === 0) return `${yrs} ${yrs === 1 ? 'yr' : 'yrs'}`;
    return `${yrs}y ${mos}m`;
  };

  return (
    <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 sm:px-6 ${
          isExpanded ? 'border-b border-[var(--ger-border)]' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex flex-1 items-center justify-between gap-3 text-left cursor-pointer group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ger-accent)]/10 text-[var(--ger-accent)] shrink-0">
              <Calculator className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                Debt Payoff Accelerator & Simulator
              </h2>
              <p className="text-xs text-[var(--ger-muted)] mt-0.5 truncate">
                Visualize how increasing your monthly payment shortens payoff time and saves interest costs.
              </p>
            </div>
          </div>

          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-muted)] group-hover:text-[var(--ger-ink)] group-hover:bg-[var(--ger-hover)] transition-colors shrink-0">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {isExpanded && activeLoans.length > 1 && (
          <select
            value={selectedLoan.id}
            onChange={(e) => setSelectedLoanId(e.target.value)}
            aria-label="Select loan to simulate"
            className="rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink)] focus:outline-none focus:border-[var(--ger-accent)] transition-colors shrink-0"
          >
            {activeLoans.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({formatCurrency(l.remainingBalance, l.currency)})
              </option>
            ))}
          </select>
        )}
      </div>

      {isExpanded && (
        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-4 space-y-4 lg:pr-5 lg:border-r border-[var(--ger-border)]">
          <div className="rounded-lg bg-[var(--ger-recessed)]/70 p-3.5 border border-[var(--ger-border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[var(--ger-muted)]">Selected Debt</span>
              <span className="text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                APR: <strong className="text-[var(--ger-ink)]">{apr}%</strong>
              </span>
            </div>
            <div className="text-sm font-semibold text-[var(--ger-ink)] truncate">
              {selectedLoan.name}
            </div>
            <div className="flex items-center justify-between text-xs text-[var(--ger-muted)] pt-2 font-num tabular-nums border-t border-[var(--ger-border)]">
              <span>Balance</span>
              <strong className="text-[var(--ger-ink)]">
                {formatCurrency(balance, selectedLoan.currency)}
              </strong>
            </div>
            <div className="flex items-center justify-between text-xs text-[var(--ger-muted)] font-num tabular-nums">
              <span>Current Payment</span>
              <strong className="text-[var(--ger-ink)]">
                {formatCurrency(basePayment, selectedLoan.currency)}/mo
              </strong>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[var(--ger-muted)]">
              Extra Monthly Payment
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                +
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={extraPayment}
                onChange={(e) => setExtraPayment(formatNumberInput(e.target.value))}
                placeholder={selectedLoan.currency === 'MNT' ? '50,000' : '150'}
                className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] py-2 pl-7 pr-3 text-sm text-[var(--ger-ink)] focus:outline-none focus:border-[var(--ger-accent)] font-num tabular-nums transition-colors"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {presetAmounts.map((amt) => {
                const isSelected = extraPayment === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExtraPayment(amt)}
                    className={`rounded-lg px-2.5 py-1.5 border text-xs font-medium transition-colors font-num tabular-nums cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--ger-accent)]/15 border-[var(--ger-accent)]/50 text-[var(--ger-accent)]'
                        : 'bg-[var(--ger-recessed)] border-[var(--ger-border)] text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    +{amt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-8 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-lg p-4 bg-[var(--ger-recessed)]/50 border border-[var(--ger-border)] space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-muted)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  Standard Plan
                </span>
                <span className="font-num tabular-nums">
                  {formatCurrency(basePayment, selectedLoan.currency)}/mo
                </span>
              </div>
              <div className="text-2xl font-bold text-[var(--ger-ink)] font-num tabular-nums">
                {formatYearsMonths(currentResult.months)}
              </div>
              <div className="text-xs text-[var(--ger-muted)] font-num tabular-nums">
                Total Interest:{' '}
                <span className="text-[var(--ger-ink)] font-medium">
                  {formatCurrency(currentResult.totalInterest ?? 0, selectedLoan.currency)}
                </span>
              </div>
            </div>

            <div className="rounded-lg p-4 bg-[var(--ger-accent)]/10 border border-[var(--ger-accent)]/30 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--ger-accent)]">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Zap className="w-3.5 h-3.5" />
                  Accelerated Plan
                </span>
                <span className="font-medium font-num tabular-nums">
                  {formatCurrency(newMonthlyPayment, selectedLoan.currency)}/mo
                </span>
              </div>
              <div className="text-2xl font-bold text-[var(--ger-ink)] font-num tabular-nums">
                {formatYearsMonths(acceleratedResult.months)}
              </div>
              <div className="text-xs text-[var(--ger-muted)] font-num tabular-nums">
                Total Interest:{' '}
                <span className="text-[var(--ger-ink)] font-semibold">
                  {formatCurrency(acceleratedResult.totalInterest ?? 0, selectedLoan.currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Visual Payoff Timeline Comparison */}
          <div className="rounded-lg p-3.5 bg-[var(--ger-recessed)]/40 border border-[var(--ger-border)] space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
              <span>Payoff Timeline Comparison</span>
              <span>
                {acceleratedResult.months !== null && currentResult.months !== null
                  ? `${acceleratedResult.months} vs ${currentResult.months} months`
                  : 'Adjust monthly payment'}
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                <div className="h-full w-full rounded-full bg-black/75 dark:bg-[var(--ger-muted)]/40" />
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-black dark:bg-[var(--ger-accent)] transition-all duration-300"
                  style={{ width: `${timelineRatioPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Savings Highlight Banner */}
          <div className="rounded-lg p-4 bg-[var(--ger-recessed)]/50 border border-[var(--ger-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ger-positive)]/10 text-[var(--ger-positive)] shrink-0">
                <TrendingDown className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[var(--ger-ink)]">
                  Time Saved:{' '}
                  <span className="text-[var(--ger-positive)] font-bold">
                    {formatYearsMonths(monthsSaved)} faster
                  </span>
                </div>
                <div className="text-xs text-[var(--ger-muted)] font-num tabular-nums mt-0.5">
                  Total Interest Saved:{' '}
                  <span className="text-[var(--ger-positive)] font-semibold">
                    {formatCurrency(interestSaved, selectedLoan.currency)}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-[var(--ger-muted)] sm:text-right sm:max-w-[230px] leading-relaxed">
              Extra payments go directly toward principal, cutting future interest and payoff months.
            </p>
          </div>
        </div>
      </div>
        </div>
      )}
    </div>
  );
};
