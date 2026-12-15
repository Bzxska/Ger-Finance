import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Landmark, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  Account,
  CURRENCIES,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  Loan,
  LoanInput,
  LoanType,
} from '../types/finance';
import {
  computeLoanDueStatus,
  convertCurrency,
  estimateLoanMonthsRemaining,
  formatCurrency,
  formatDisplayDate,
  formatNumberInput,
  getCurrencyMeta,
  getTodayISO,
  isLoanAutoPayEnabled,
  normalizeISODateToMonthDays,
  parseFormattedNumber,
} from '../utils/finance';
import {
  formatAdjustedDayBadge,
  formatDueDaysLeftText,
  getTranslations,
  localizeCategoryName,
  localizeCurrencyName,
  localizeLoanType,
} from '../utils/i18n';
import { ValidationErrors, validateLoanInput } from '../utils/validation';
import { DebtPayoffSimulator } from './DebtPayoffSimulator';
import { DatePicker } from './DatePicker';

interface LoansViewProps {
  loans: Loan[];
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  language: LanguageCode;
  onSaveLoan: (data: LoanInput, existing?: Loan | null) => Promise<void>;
  onRecordLoanPayment: (
    loan: Loan,
    paymentAmount: number,
    dateISO: string,
    payFromAccountId?: string,
    categoryId?: string
  ) => Promise<void>;
  onRequestDeleteLoan: (loan: Loan) => void;
}

const LOAN_TYPES: LoanType[] = ['mortgage', 'auto', 'personal', 'installment'];

export function LoansView({
  loans,
  accounts,
  categories,
  currency,
  exchangeRates,
  language,
  onSaveLoan,
  onRecordLoanPayment,
  onRequestDeleteLoan,
}: LoansViewProps) {
  // Loan Create/Edit Modal State
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
  const [loanName, setLoanName] = useState('');
  const [loanType, setLoanType] = useState<LoanType>('mortgage');
  const [loanCurrency, setLoanCurrency] = useState<CurrencyCode>(currency);
  const [loanPrincipalRaw, setLoanPrincipalRaw] = useState('');
  const [loanRemainingRaw, setLoanRemainingRaw] = useState('');
  const [loanRateRaw, setLoanRateRaw] = useState('8');
  const [loanMonthlyRaw, setLoanMonthlyRaw] = useState('');
  const [loanDueDayRaw, setLoanDueDayRaw] = useState('15');
  const [loanAccountId, setLoanAccountId] = useState('');
  const [loanAutoPay, setLoanAutoPay] = useState(true);
  const [loanNotes, setLoanNotes] = useState('');
  const [loanErrors, setLoanErrors] = useState<ValidationErrors>({});
  const [savingLoan, setSavingLoan] = useState(false);

  // Record Loan Payment Modal State
  const [paymentLoan, setPaymentLoan] = useState<Loan | null>(null);
  const [paymentAmountRaw, setPaymentAmountRaw] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentAccountId, setPaymentAccountId] = useState('');
  const [paymentCategoryId, setPaymentCategoryId] = useState('cat_housing');
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const tAll = getTranslations(language);
  const tg = tAll.goals;
  const activeAccounts = accounts.filter((a) => !a.archived);
  const accountMap = new Map(accounts.map((a) => [a.id, a]));
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  useEffect(() => {
    const anyOpen = loanModalOpen || Boolean(paymentLoan);
    if (!anyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (savingLoan || savingPayment) return;
      setLoanModalOpen(false);
      setPaymentLoan(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loanModalOpen, paymentLoan, savingLoan, savingPayment]);

  const totalRemainingDebt = loans.reduce(
    (sum, l) => sum + convertCurrency(l.remainingBalance, l.currency, currency, exchangeRates),
    0
  );
  const totalMonthlyDebtService = loans
    .filter((l) => l.remainingBalance > 0)
    .reduce(
      (sum, l) => sum + convertCurrency(l.monthlyPayment, l.currency, currency, exchangeRates),
      0
    );

  const openCreateLoan = () => {
    setEditingLoan(null);
    setLoanName('');
    setLoanType('mortgage');
    setLoanCurrency(currency);
    setLoanPrincipalRaw('');
    setLoanRemainingRaw('');
    setLoanRateRaw('8');
    setLoanMonthlyRaw('');
    setLoanDueDayRaw('15');
    setLoanAccountId(activeAccounts[0]?.id ?? '');
    setLoanAutoPay(true);
    setLoanNotes('');
    setLoanErrors({});
    setLoanModalOpen(true);
  };

  const openEditLoan = (loan: Loan) => {
    setEditingLoan(loan);
    setLoanName(loan.name);
    setLoanType(loan.loanType);
    setLoanCurrency(loan.currency);
    setLoanPrincipalRaw(formatNumberInput(loan.principalAmount));
    setLoanRemainingRaw(formatNumberInput(loan.remainingBalance));
    setLoanRateRaw(String(loan.interestRate));
    setLoanMonthlyRaw(formatNumberInput(loan.monthlyPayment));
    setLoanDueDayRaw(String(loan.dueDay));
    setLoanAccountId(loan.linkedAccountId ?? '');
    setLoanAutoPay(isLoanAutoPayEnabled(loan));
    setLoanNotes(loan.notes ?? '');
    setLoanErrors({});
    setLoanModalOpen(true);
  };

  const handleLoanSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateLoanInput(
      {
        name: loanName,
        loanType,
        principalAmountRaw: loanPrincipalRaw,
        remainingBalanceRaw: loanRemainingRaw,
        interestRateRaw: loanRateRaw,
        monthlyPaymentRaw: loanMonthlyRaw,
        dueDayRaw: loanDueDayRaw,
        notes: loanNotes,
      },
      language
    );
    if (!res.valid) {
      setLoanErrors(res.errors);
      return;
    }
    setSavingLoan(true);
    try {
      await onSaveLoan(
        {
          name: loanName.trim(),
          loanType,
          principalAmount: res.parsedPrincipal,
          remainingBalance: res.parsedRemaining,
          interestRate: res.parsedRate,
          monthlyPayment: res.parsedMonthlyPayment,
          dueDay: res.parsedDueDay,
          currency: loanCurrency,
          linkedAccountId: loanAccountId,
          autoPay: Boolean(loanAutoPay),
          notes: loanNotes.trim(),
        },
        editingLoan
      );
      setLoanModalOpen(false);
    } finally {
      setSavingLoan(false);
    }
  };

  const openPaymentModal = (loan: Loan) => {
    const defaultAmt =
      loan.monthlyPayment > 0
        ? Math.min(loan.monthlyPayment, loan.remainingBalance || loan.monthlyPayment)
        : loan.remainingBalance;
    const defaultCat =
      expenseCategories.find((c) => c.id === 'cat_housing')?.id ?? expenseCategories[0]?.id ?? 'cat_housing';
    setPaymentLoan(loan);
    setPaymentAmountRaw(defaultAmt > 0 ? formatNumberInput(defaultAmt) : '');
    setPaymentDate(getTodayISO());
    setPaymentAccountId(
      loan.linkedAccountId && activeAccounts.some((a) => a.id === loan.linkedAccountId)
        ? loan.linkedAccountId
        : activeAccounts[0]?.id ?? ''
    );
    setPaymentCategoryId(defaultCat);
    setPaymentError('');
  };

  const handlePaymentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!paymentLoan) return;
    const amt = parseFormattedNumber(paymentAmountRaw);
    if (!paymentAmountRaw.trim() || !Number.isFinite(amt) || amt <= 0) {
      setPaymentError(tAll.validation.amountPositive);
      return;
    }
    if (amt > 1000000000000) {
      setPaymentError(tAll.validation.amountMax);
      return;
    }
    setSavingPayment(true);
    try {
      await onRecordLoanPayment(
        paymentLoan,
        amt,
        paymentDate ? normalizeISODateToMonthDays(paymentDate) : getTodayISO(),
        paymentAccountId || undefined,
        paymentCategoryId
      );
      setPaymentLoan(null);
    } finally {
      setSavingPayment(false);
    }
  };

  const loanCurMeta = getCurrencyMeta(loanCurrency);
  const paymentAccount = paymentAccountId ? accountMap.get(paymentAccountId) : undefined;
  const paymentAmtNum = parseFormattedNumber(paymentAmountRaw);
  const showPaymentFx =
    Boolean(paymentLoan) &&
    Boolean(paymentAccount) &&
    (paymentAccount?.currency ?? currency) !== paymentLoan?.currency &&
    Number.isFinite(paymentAmtNum) &&
    paymentAmtNum > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--ger-ink)]">
            {tg.tabLoans}
          </h1>
          <p className="mt-1 text-sm text-[var(--ger-muted)]">
            {language === 'mn'
              ? 'Ипотек, авто болон хувийн зээлийн үлдэгдэл, төлөлтийн хуваарийг хянах'
              : 'Track mortgages, auto loans, debt payoff schedules, and interest rates'}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateLoan}
          className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{tg.newLoanBtn}</span>
        </button>
      </div>

      {/* KPI Cards */}
      <section aria-label={tg.tabLoans} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{tg.kpiRemainingDebt}</p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-negative)] font-num tabular-nums tracking-tight">
            {formatCurrency(totalRemainingDebt, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <p className="text-xs font-medium text-[var(--ger-muted)]">{tg.kpiMonthlyDebtService}</p>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-ink-secondary)] font-num tabular-nums tracking-tight">
            {formatCurrency(totalMonthlyDebtService, currency)}
          </p>
        </div>
      </section>

      {loans.length === 0 ? (
        <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-6 py-14 text-center">
          <Landmark className="mx-auto h-7 w-7 text-[var(--ger-subtle)]" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-[var(--ger-ink-secondary)]">{tg.noLoansTitle}</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[var(--ger-muted)]">{tg.noLoansHint}</p>
          <button
            type="button"
            onClick={openCreateLoan}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tg.createFirstLoan}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {loans.some((l) => l.remainingBalance > 0) && (
            <DebtPayoffSimulator loans={loans} currency={currency} t={tAll} />
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {loans.map((loan) => {
              const isPaidOff = loan.remainingBalance <= 0;
              const paidPct =
                loan.principalAmount > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        ((loan.principalAmount - loan.remainingBalance) / loan.principalAmount) * 100
                      )
                    )
                  : isPaidOff
                    ? 100
                    : 0;
              const estMonths = estimateLoanMonthsRemaining(
                loan.remainingBalance,
                loan.interestRate,
                loan.monthlyPayment
              );
              const linkedAcc = loan.linkedAccountId ? accountMap.get(loan.linkedAccountId) : undefined;
              const convertedRemaining = convertCurrency(
                loan.remainingBalance,
                loan.currency,
                currency,
                exchangeRates
              );

              return (
                <div
                  key={loan.id}
                  className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {isPaidOff ? (
                          <CheckCircle2
                            className="h-4 w-4 text-[var(--ger-positive)] shrink-0"
                            aria-hidden="true"
                          />
                        ) : null}
                        <h2 className="font-display truncate text-base font-semibold text-[var(--ger-ink)]">
                          {loan.name}
                        </h2>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ger-muted)]">
                        <span>{localizeLoanType(loan.loanType, language)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{loan.currency}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-num tabular-nums">
                          {tg.interestAprLabel(loan.interestRate)}
                        </span>
                        {linkedAcc ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{linkedAcc.name}</span>
                          </>
                        ) : null}
                        {!isPaidOff && (linkedAcc || isLoanAutoPayEnabled(loan)) ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                isLoanAutoPayEnabled(loan) && linkedAcc
                                  ? 'font-medium text-[var(--ger-accent)]'
                                  : ''
                              }
                            >
                              {isLoanAutoPayEnabled(loan) && linkedAcc
                                ? tg.autoPayBadge
                                : tg.manualPaymentBadge}
                            </span>
                          </>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditLoan(loan)}
                        aria-label={`${tAll.transactions.editBtn} ${loan.name}`}
                        className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteLoan(loan)}
                        aria-label={`${tAll.transactions.deleteBtn} ${loan.name}`}
                        className="rounded-lg p-2 text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/15 hover:text-[var(--ger-negative)] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 font-num tabular-nums">
                      <div>
                        <span
                          className={`text-xl font-semibold ${
                            isPaidOff ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-ink)]'
                          }`}
                        >
                          {formatCurrency(loan.remainingBalance, loan.currency)}
                        </span>
                        <span className="ml-1.5 text-xs text-[var(--ger-muted)]">
                          / {formatCurrency(loan.principalAmount, loan.currency)}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[var(--ger-positive)]">
                        {isPaidOff ? tg.paidOffBadge : tg.paidOffPct(Math.round(paidPct))}
                      </span>
                    </div>

                    {loan.currency !== currency ? (
                      <p className="text-xs text-[var(--ger-subtle)] font-num tabular-nums">
                        {tAll.accounts.convertedApprox(formatCurrency(convertedRemaining, currency))}
                      </p>
                    ) : null}

                    <div
                      role="progressbar"
                      aria-valuenow={Math.round(paidPct)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={loan.name}
                      className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ger-track)] border border-[var(--ger-border)]"
                    >
                      <div
                        className="h-full rounded-full bg-[var(--ger-positive)] transition-all duration-200"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>

                  {(() => {
                    const dueStatus = computeLoanDueStatus(loan);
                    return (
                      <div className="space-y-1 text-xs text-[var(--ger-muted)] font-num tabular-nums">
                        <p className="flex flex-wrap items-center gap-1.5">
                          <span>
                            {tg.monthlyDueLabel(
                              formatCurrency(loan.monthlyPayment, loan.currency),
                              dueStatus.effectiveDueDay
                            )}
                          </span>
                          {dueStatus.wasClampedToMonthEnd ? (
                            <span className="text-[var(--ger-subtle)]">
                              ({formatAdjustedDayBadge(loan.dueDay, dueStatus.effectiveDueDay, language)})
                            </span>
                          ) : null}
                          {!isPaidOff ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {tAll.subscriptions.nextDateLabel(
                                  formatDisplayDate(dueStatus.nextDueDateISO, language)
                                )}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-semibold ${
                                  dueStatus.isDueToday
                                    ? 'text-[var(--ger-negative)]'
                                    : dueStatus.isDueSoon
                                      ? 'text-[var(--ger-warning)]'
                                      : 'text-[var(--ger-accent)]'
                                }`}
                              >
                                {formatDueDaysLeftText(dueStatus.daysUntilDue, language)}
                              </span>
                            </>
                          ) : null}
                        </p>
                        {!isPaidOff ? (
                          <p
                            className={
                              estMonths === null
                                ? 'text-[var(--ger-warning)]'
                                : 'text-[var(--ger-subtle)]'
                            }
                          >
                            {estMonths !== null
                              ? tg.estPayoffMonths(estMonths)
                              : tg.payoffExceedsPayment}
                          </p>
                        ) : null}
                        {loan.notes ? (
                          <p className="text-[var(--ger-subtle)] font-sans truncate">{loan.notes}</p>
                        ) : null}
                      </div>
                    );
                  })()}

                  {!isPaidOff ? (
                    <div className="border-t border-[var(--ger-border)] pt-3">
                      <button
                        type="button"
                        onClick={() => openPaymentModal(loan)}
                        className="h-8 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:border-[var(--ger-border-strong)] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {tg.recordPaymentBtn}
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Loan Modal */}
      {loanModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="loan-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <h2 id="loan-modal-title" className="font-display text-lg font-semibold text-[var(--ger-ink)]">
                {editingLoan ? tg.loanModalEdit : tg.loanModalCreate}
              </h2>
              <button
                type="button"
                onClick={() => setLoanModalOpen(false)}
                disabled={savingLoan}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleLoanSubmit} className="mt-5 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="loan-name"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {tg.loanNameLabel}
                </label>
                <input
                  id="loan-name"
                  type="text"
                  maxLength={80}
                  value={loanName}
                  onChange={(e) => setLoanName(e.target.value)}
                  placeholder={tg.loanNamePlaceholder}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
                {loanErrors.name ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.name}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="loan-type"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.loanTypeLabel}
                  </label>
                  <select
                    id="loan-type"
                    value={loanType}
                    onChange={(e) => setLoanType(e.target.value as LoanType)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {LOAN_TYPES.map((lt) => (
                      <option key={lt} value={lt}>
                        {localizeLoanType(lt, language)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="loan-currency"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.currencyLabel}
                  </label>
                  <select
                    id="loan-currency"
                    value={loanCurrency}
                    onChange={(e) => setLoanCurrency(e.target.value as CurrencyCode)}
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
                    htmlFor="loan-principal"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.principalAmountLabel(loanCurMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {loanCurMeta.symbol}
                    </span>
                    <input
                      id="loan-principal"
                      type="text"
                      inputMode="decimal"
                      value={loanPrincipalRaw}
                      onChange={(e) => setLoanPrincipalRaw(formatNumberInput(e.target.value))}
                      placeholder="10,000,000"
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {loanErrors.principalAmount ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.principalAmount}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="loan-remaining"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.remainingBalanceLabel(loanCurMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {loanCurMeta.symbol}
                    </span>
                    <input
                      id="loan-remaining"
                      type="text"
                      inputMode="decimal"
                      value={loanRemainingRaw}
                      onChange={(e) => setLoanRemainingRaw(formatNumberInput(e.target.value))}
                      placeholder="8,500,000"
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {loanErrors.remainingBalance ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.remainingBalance}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="loan-rate"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.interestRateLabel}
                  </label>
                  <input
                    id="loan-rate"
                    type="number"
                    step="any"
                    min="0"
                    max="100"
                    value={loanRateRaw}
                    onChange={(e) => setLoanRateRaw(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {loanErrors.interestRate ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.interestRate}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="loan-monthly"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.monthlyPaymentLabel(loanCurMeta.code)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {loanCurMeta.symbol}
                    </span>
                    <input
                      id="loan-monthly"
                      type="text"
                      inputMode="decimal"
                      value={loanMonthlyRaw}
                      onChange={(e) => setLoanMonthlyRaw(formatNumberInput(e.target.value))}
                      placeholder="500,000"
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {loanErrors.monthlyPayment ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.monthlyPayment}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="loan-dueday"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.dueDayLabel}
                  </label>
                  <input
                    id="loan-dueday"
                    type="number"
                    min="1"
                    max="31"
                    value={loanDueDayRaw}
                    onChange={(e) => setLoanDueDayRaw(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {(() => {
                    const previewDay = Math.max(
                      1,
                      Math.min(31, Math.trunc(Number(loanDueDayRaw) || 1))
                    );
                    const previewDue = computeLoanDueStatus({
                      dueDay: previewDay,
                      remainingBalance: 1,
                    });
                    return (
                      <p className="mt-1 text-[11px] text-[var(--ger-ink-secondary)] font-num tabular-nums">
                        {formatDisplayDate(previewDue.nextDueDateISO, language)} ·{' '}
                        <span className="font-semibold text-[var(--ger-accent)]">
                          {formatDueDaysLeftText(previewDue.daysUntilDue, language)}
                        </span>
                        {previewDue.wasClampedToMonthEnd ? (
                          <span className="text-[var(--ger-muted)]">
                            {' '}
                            ({formatAdjustedDayBadge(previewDay, previewDue.effectiveDueDay, language)})
                          </span>
                        ) : null}
                      </p>
                    );
                  })()}
                  {loanErrors.dueDay ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{loanErrors.dueDay}</p>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="loan-account"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.linkedAccountOptionalLabel}
                  </label>
                  <select
                    id="loan-account"
                    value={loanAccountId}
                    onChange={(e) => setLoanAccountId(e.target.value)}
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

                <div>
                  <label
                    htmlFor="loan-notes"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tAll.subscriptions.notesLabel}
                  </label>
                  <input
                    id="loan-notes"
                    type="text"
                    maxLength={300}
                    value={loanNotes}
                    onChange={(e) => setLoanNotes(e.target.value)}
                    placeholder={tAll.subscriptions.notesPlaceholder}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)]/70 p-3.5 space-y-1.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    id="loan-auto-pay"
                    type="checkbox"
                    checked={loanAutoPay}
                    onChange={(e) => setLoanAutoPay(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[var(--ger-border)] accent-[var(--ger-accent)]"
                  />
                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-[var(--ger-ink)]">
                      {tg.autoPayLabel}
                    </span>
                    <p className="text-[11px] leading-relaxed text-[var(--ger-muted)]">
                      {tg.autoPayHint}
                    </p>
                    {loanAutoPay && !loanAccountId ? (
                      <p className="text-[11px] font-medium text-[var(--ger-warning)]">
                        {tAll.subscriptions.autoPayNeedsAccountHint}
                      </p>
                    ) : null}
                  </div>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setLoanModalOpen(false)}
                  disabled={savingLoan}
                  className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingLoan}
                  className="rounded-xl bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingLoan ? tAll.txModal.saving : tg.saveLoanBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Record Loan Payment Modal */}
      {paymentLoan ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          style={{ backgroundColor: 'var(--ger-overlay)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="loan-payment-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
              <div>
                <h2
                  id="loan-payment-modal-title"
                  className="font-display text-lg font-semibold text-[var(--ger-ink)]"
                >
                  {tg.loanPaymentModalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ger-muted)]">{paymentLoan.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentLoan(null)}
                disabled={savingPayment}
                aria-label={tAll.txModal.cancel}
                className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="mt-5 space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="loan-pay-amount"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.paymentAmountLabel(paymentLoan.currency)}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                      {getCurrencyMeta(paymentLoan.currency).symbol}
                    </span>
                    <input
                      id="loan-pay-amount"
                      type="text"
                      inputMode="decimal"
                      value={paymentAmountRaw}
                      onChange={(e) => {
                        setPaymentAmountRaw(formatNumberInput(e.target.value));
                        setPaymentError('');
                      }}
                      placeholder="500,000"
                      className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums focus:border-[var(--ger-accent)] focus:outline-none"
                    />
                  </div>
                  {paymentError ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">{paymentError}</p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="loan-pay-date"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.paymentDateLabel}
                  </label>
                  <DatePicker
                    id="loan-pay-date"
                    value={paymentDate}
                    onChange={(nextIso) =>
                      setPaymentDate(
                        nextIso ? normalizeISODateToMonthDays(nextIso) : ''
                      )
                    }
                    language={language}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="loan-pay-account"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {tg.payFromAccountLabel}
                </label>
                <select
                  id="loan-pay-account"
                  value={paymentAccountId}
                  onChange={(e) => setPaymentAccountId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                >
                  <option value="">{tg.reduceBalanceOnlyOption}</option>
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.currency ?? currency})
                    </option>
                  ))}
                </select>
                {showPaymentFx && paymentAccount ? (
                  <p className="mt-1.5 text-xs text-[var(--ger-accent)] font-num tabular-nums">
                    {tAll.accounts.convertedApprox(
                      formatCurrency(
                        convertCurrency(
                          paymentAmtNum,
                          paymentLoan.currency,
                          paymentAccount.currency ?? currency,
                          exchangeRates
                        ),
                        paymentAccount.currency ?? currency
                      )
                    )}{' '}
                    ({paymentAccount.name})
                  </p>
                ) : null}
              </div>

              {paymentAccountId ? (
                <div>
                  <label
                    htmlFor="loan-pay-category"
                    className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                  >
                    {tg.loanCategoryLabel}
                  </label>
                  <select
                    id="loan-pay-category"
                    value={paymentCategoryId}
                    onChange={(e) => setPaymentCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {localizeCategoryName(c, language)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
                <button
                  type="button"
                  onClick={() => setPaymentLoan(null)}
                  disabled={savingPayment}
                  className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                >
                  {tAll.txModal.cancel}
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="rounded-xl bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] disabled:opacity-60"
                >
                  {savingPayment ? tAll.txModal.saving : tg.confirmLoanPaymentBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
