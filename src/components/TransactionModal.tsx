import { FormEvent, useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  Account,
  Category,
  CurrencyCode,
  ExchangeRatesMap,
  LanguageCode,
  Transaction,
  TransactionInput,
  TransactionType,
} from '../types/finance';
import {
  computeDateDaysLeft,
  convertCurrency,
  formatCurrency,
  formatNumberInput,
  getCurrencyMeta,
  getTodayISO,
  normalizeISODateToMonthDays,
  parseFormattedNumber,
} from '../utils/finance';
import { getTranslations, localizeBankName, localizeCategoryName } from '../utils/i18n';
import { ValidationErrors, validateTransactionInput } from '../utils/validation';
import { DatePicker } from './DatePicker';

interface TransactionModalProps {
  open: boolean;
  editingTx: Transaction | null;
  prefillTx?: Partial<TransactionInput> | null;
  accounts: Account[];
  categories: Category[];
  currency: CurrencyCode;
  exchangeRates: ExchangeRatesMap;
  language: LanguageCode;
  saving: boolean;
  onSave: (input: TransactionInput, existingTx?: Transaction | null) => Promise<void>;
  onClose: () => void;
}

const EXTERNAL_RECIPIENT_VALUE = '__external__';

const CUSTOM_COLOR_PRESETS = [
  '#38BDF8',
  '#34D399',
  '#E2E8F0',
  '#818CF8',
  '#A78BFA',
  '#FBBF24',
  '#F87171',
  '#94A3B8',
];

export function TransactionModal({
  open,
  editingTx,
  prefillTx,
  accounts,
  categories,
  currency,
  exchangeRates,
  language,
  saving,
  onSave,
  onClose,
}: TransactionModalProps) {
  const activeAccounts = accounts.filter(
    (a) => !a.archived || (editingTx && (a.id === editingTx.accountId || a.id === editingTx.toAccountId))
  );

  const [type, setType] = useState<TransactionType>('expense');
  const [amountRaw, setAmountRaw] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [merchant, setMerchant] = useState('');
  const [notes, setNotes] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [customCategoryColor, setCustomCategoryColor] = useState('#38BDF8');
  const [errors, setErrors] = useState<ValidationErrors>({});

  const t = getTranslations(language);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setIsCustomCategory(false);
    setCustomCategoryName('');
    setCustomCategoryColor('#38BDF8');

    if (editingTx) {
      setType(editingTx.type);
      setAmountRaw(formatNumberInput(editingTx.amount));
      setCategoryId(editingTx.categoryId);
      setAccountId(editingTx.accountId);
      setToAccountId(
        editingTx.type === 'transfer' && !editingTx.toAccountId
          ? EXTERNAL_RECIPIENT_VALUE
          : editingTx.toAccountId
      );
      setDate(editingTx.date);
      setMerchant(editingTx.merchant);
      setNotes(editingTx.notes);
    } else {
      const nextType = prefillTx?.type ?? 'expense';
      const matchingCat =
        prefillTx?.categoryId && categories.some((c) => c.id === prefillTx.categoryId)
          ? prefillTx.categoryId
          : categories.find((c) => c.type === (nextType === 'income' ? 'income' : 'expense'))?.id ?? '';
      const defaultAcc =
        prefillTx?.accountId && activeAccounts.some((a) => a.id === prefillTx.accountId)
          ? prefillTx.accountId
          : activeAccounts[0]?.id ?? '';
      const secondAcc =
        activeAccounts.find((a) => a.id !== defaultAcc)?.id ?? EXTERNAL_RECIPIENT_VALUE;
      setType(nextType);
      setAmountRaw(prefillTx?.amount !== undefined ? formatNumberInput(prefillTx.amount) : '');
      setCategoryId(nextType === 'transfer' ? 'transfer' : matchingCat);
      setAccountId(defaultAcc);
      setToAccountId(
        nextType === 'transfer'
          ? prefillTx?.toAccountId !== undefined
            ? prefillTx.toAccountId || EXTERNAL_RECIPIENT_VALUE
            : secondAcc
          : ''
      );
      setDate(prefillTx?.date ?? getTodayISO());
      setMerchant(prefillTx?.merchant ?? '');
      setNotes(prefillTx?.notes ?? '');
    }
  }, [open, editingTx, prefillTx]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open) return null;

  const filteredCategories = categories.filter(
    (c) => c.type === (type === 'income' ? 'income' : 'expense')
  );
  const selectedAccount = accounts.find((a) => a.id === accountId);
  const sourceCurrency: CurrencyCode =
    selectedAccount?.currency ?? editingTx?.currency ?? prefillTx?.currency ?? currency;
  const currencyMeta = getCurrencyMeta(sourceCurrency);
  const isOutgoingTransfer = type === 'transfer' && toAccountId === EXTERNAL_RECIPIENT_VALUE;
  const resolvedDestId =
    type === 'transfer'
      ? isOutgoingTransfer
        ? ''
        : toAccountId
      : '';
  const destAccount = resolvedDestId ? accounts.find((a) => a.id === resolvedDestId) : undefined;
  const destCurrency = destAccount?.currency ?? currency;
  const parsedAmountNum = parseFormattedNumber(amountRaw);
  const showTransferFxHint =
    type === 'transfer' &&
    !isOutgoingTransfer &&
    Boolean(destAccount) &&
    destCurrency !== sourceCurrency &&
    Number.isFinite(parsedAmountNum) &&
    parsedAmountNum > 0;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    setErrors({});
    setIsCustomCategory(false);
    setCustomCategoryName('');

    if (nextType === 'transfer') {
      setCategoryId('transfer');
      if (!toAccountId || toAccountId === accountId) {
        const alt =
          activeAccounts.find((a) => a.id !== accountId)?.id ?? EXTERNAL_RECIPIENT_VALUE;
        setToAccountId(alt);
      }
    } else {
      const matchingCats = categories.filter((c) => c.type === nextType);
      if (!matchingCats.some((c) => c.id === categoryId)) {
        setCategoryId(matchingCats[0]?.id ?? '');
      }
    }
  };

  const handleDestinationChange = (nextDest: string) => {
    setToAccountId(nextDest);
    if (nextDest === EXTERNAL_RECIPIENT_VALUE && categoryId === 'transfer') {
      setCategoryId(filteredCategories[0]?.id ?? '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalizedDate = date ? normalizeISODateToMonthDays(date) : '';
    const validation = validateTransactionInput(
      {
        type,
        amountRaw,
        categoryId: type === 'transfer' ? categoryId || 'transfer' : categoryId,
        accountId,
        toAccountId: resolvedDestId,
        date: normalizedDate,
        merchant,
        notes,
        isOutgoingTransfer,
        isCustomCategory,
        customCategoryName,
        customCategoryColor,
      },
      language
    );

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    await onSave(
      {
        type,
        amount: validation.parsedAmount,
        currency: sourceCurrency,
        categoryId: type === 'transfer' ? categoryId || 'transfer' : categoryId,
        accountId,
        toAccountId: resolvedDestId,
        recurringId: editingTx?.recurringId ?? prefillTx?.recurringId ?? '',
        loanId: editingTx?.loanId ?? prefillTx?.loanId ?? '',
        goalId: editingTx?.goalId ?? prefillTx?.goalId ?? '',
        businessEntryId: editingTx?.businessEntryId ?? prefillTx?.businessEntryId ?? '',
        date: normalizedDate,
        merchant: merchant.trim(),
        notes: notes.trim(),
        inlineCategoryName: isCustomCategory ? customCategoryName.trim() : undefined,
        inlineCategoryColor: isCustomCategory ? customCategoryColor : undefined,
      },
      editingTx
    );
  };

  const typeLabelMap: Record<TransactionType, string> = {
    expense: t.transactions.expense,
    income: t.transactions.income,
    transfer: t.transactions.transfer,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md"
      style={{ backgroundColor: 'var(--ger-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-6 max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--ger-border)] pb-4">
          <h2 id="tx-modal-title" className="font-display text-lg font-semibold tracking-[-0.015em] text-[var(--ger-ink)]">
            {editingTx ? t.txModal.editTitle : t.txModal.newTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t.txModal.cancel}
            className="rounded-xl p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {/* Segmented Transaction Type */}
          <div>
            <span className="block text-xs font-medium text-[var(--ger-muted)] mb-2">
              {t.txModal.typeLabel}
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1">
              {(['expense', 'income', 'transfer'] as TransactionType[]).map((txType) => {
                const active = type === txType;
                return (
                  <button
                    key={txType}
                    type="button"
                    onClick={() => handleTypeChange(txType)}
                    className={`rounded-lg py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                    }`}
                  >
                    {typeLabelMap[txType]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
              >
                {t.txModal.amountLabel(currencyMeta.code)}
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--ger-muted)] font-num">
                  {currencyMeta.symbol}
                </span>
                <input
                  id="tx-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountRaw}
                  onChange={(e) => setAmountRaw(formatNumberInput(e.target.value))}
                  placeholder={currencyMeta.decimals === 0 ? '0' : '0.00'}
                  className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2.5 pl-9 pr-3 text-sm text-[var(--ger-ink)] font-num tabular-nums placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                />
              </div>
              {errors.amount ? (
                <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.amount}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
              >
                {t.txModal.dateLabel}
              </label>
              <DatePicker
                id="tx-date"
                value={date}
                onChange={(nextIso) =>
                  setDate(nextIso ? normalizeISODateToMonthDays(nextIso) : '')
                }
                language={language}
              />
              {date ? (
                (() => {
                  const info = computeDateDaysLeft(date);
                  if (!info) return null;
                  const daysLeftInThatMonth = Math.max(0, info.daysInTargetMonth - info.targetDay);
                  return (
                    <p className="mt-1 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                      {language === 'mn'
                        ? `${info.targetYear} оны ${info.targetMonth}-р сар (${info.daysInTargetMonth} хоногтой) · сар дуусахад ${daysLeftInThatMonth} хоног`
                        : `${info.daysInTargetMonth} days in month · ${daysLeftInThatMonth} ${
                            daysLeftInThatMonth === 1 ? 'day' : 'days'
                          } left in month`}
                    </p>
                  );
                })()
              ) : null}
              {errors.date ? (
                <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.date}</p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-merchant"
              className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
            >
              {type === 'transfer' ? t.txModal.transferDescLabel : t.txModal.merchantLabel}
            </label>
            <input
              id="tx-merchant"
              type="text"
              maxLength={100}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder={
                type === 'transfer'
                  ? t.txModal.transferPlaceholder
                  : type === 'income'
                    ? t.txModal.incomePlaceholder
                    : t.txModal.expensePlaceholder
              }
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
            />
            {errors.merchant ? (
              <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.merchant}</p>
            ) : null}
          </div>

          {/* Accounts Row */}
          <div className={type === 'transfer' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
            <div>
              <label
                htmlFor="tx-account"
                className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
              >
                {type === 'transfer' ? t.txModal.fromAccount : t.txModal.account}
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
              >
                <option value="">{t.txModal.selectAccount}</option>
                {activeAccounts.map((acc) => {
                  const bankLabel = localizeBankName(acc.bankName, language, acc.customBankName);
                  const accCur = acc.currency ?? currency;
                  return (
                    <option key={acc.id} value={acc.id}>
                      {bankLabel ? `${acc.name} (${bankLabel} · ${accCur})` : `${acc.name} (${accCur})`}
                    </option>
                  );
                })}
              </select>
              {errors.accountId ? (
                <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.accountId}</p>
              ) : null}
            </div>

            {type === 'transfer' ? (
              <div>
                <label
                  htmlFor="tx-to-account"
                  className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
                >
                  {t.txModal.toAccount}
                </label>
                <select
                  id="tx-to-account"
                  value={toAccountId}
                  onChange={(e) => handleDestinationChange(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                >
                  <option value="">{t.txModal.selectDestination}</option>
                  {activeAccounts
                    .filter((acc) => acc.id !== accountId)
                    .map((acc) => {
                      const bankLabel = localizeBankName(acc.bankName, language, acc.customBankName);
                      const accCur = acc.currency ?? currency;
                      return (
                        <option key={acc.id} value={acc.id}>
                          {bankLabel ? `${acc.name} (${bankLabel} · ${accCur})` : `${acc.name} (${accCur})`}
                        </option>
                      );
                    })}
                  <option value={EXTERNAL_RECIPIENT_VALUE}>
                    {t.txModal.externalRecipientOption}
                  </option>
                </select>
                {errors.toAccountId ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.toAccountId}</p>
                ) : null}
              </div>
            ) : null}
          </div>

          {type === 'transfer' ? (
            <div className="space-y-1">
              <p className="text-[11px] text-[var(--ger-muted)] leading-relaxed">
                {isOutgoingTransfer ? t.txModal.outgoingTransferHint : t.txModal.internalTransferHint}
              </p>
              {showTransferFxHint && destAccount ? (
                <p className="text-xs text-[var(--ger-accent)] font-num tabular-nums">
                  {destAccount.name}:{' '}
                  {t.accounts.convertedApprox(
                    formatCurrency(
                      convertCurrency(parsedAmountNum, sourceCurrency, destCurrency, exchangeRates),
                      destCurrency
                    )
                  )}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Category Selector & Inline Custom Category */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={isCustomCategory ? 'tx-custom-cat-name' : 'tx-category'}
                className="block text-xs font-medium text-[var(--ger-muted)]"
              >
                {isCustomCategory
                  ? t.txModal.customCategoryLabel
                  : type === 'transfer' && !isOutgoingTransfer
                    ? t.txModal.transferCategoryOptional
                    : t.txModal.category}
              </label>

              {type !== 'income' ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsCustomCategory((prev) => !prev);
                    setErrors((prev) => ({
                      ...prev,
                      categoryId: '',
                      customCategoryName: '',
                    }));
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors whitespace-nowrap"
                >
                  {!isCustomCategory ? <Plus className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  <span>
                    {isCustomCategory
                      ? t.txModal.chooseExistingCategoryBtn
                      : t.txModal.writeCustomExpenseBtn}
                  </span>
                </button>
              ) : null}
            </div>

            {isCustomCategory ? (
              <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-3.5 space-y-3">
                <div>
                  <input
                    id="tx-custom-cat-name"
                    type="text"
                    maxLength={50}
                    value={customCategoryName}
                    onChange={(e) => setCustomCategoryName(e.target.value)}
                    placeholder={t.txModal.customCategoryPlaceholder}
                    className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none"
                  />
                  {errors.customCategoryName ? (
                    <p className="mt-1 text-xs text-[var(--ger-negative)]">
                      {errors.customCategoryName}
                    </p>
                  ) : null}
                </div>

                <div>
                  <span className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.txModal.customCategoryColorLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {CUSTOM_COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCustomCategoryColor(hex)}
                        aria-label={`Color ${hex}`}
                        className={`h-6 w-6 rounded-md border transition-transform ${
                          customCategoryColor === hex
                            ? 'border-[var(--ger-ink)] scale-110'
                            : 'border-[var(--ger-border)]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <select
                  id="tx-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5 text-sm text-[var(--ger-ink)] focus:border-[var(--ger-accent)] focus:outline-none"
                >
                  {type === 'transfer' && !isOutgoingTransfer ? (
                    <option value="transfer">{t.txModal.uncategorizedTransferOption}</option>
                  ) : (
                    <option value="">{t.txModal.selectCategory}</option>
                  )}
                  {filteredCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {localizeCategoryName(cat, language)}
                    </option>
                  ))}
                </select>
                {errors.categoryId ? (
                  <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.categoryId}</p>
                ) : null}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5"
            >
              {t.txModal.notesOptional}
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.txModal.notesPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2 text-sm text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:border-[var(--ger-accent)] focus:outline-none resize-none"
            />
            {errors.notes ? (
              <p className="mt-1 text-xs text-[var(--ger-negative)]">{errors.notes}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[var(--ger-border)] pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-2 text-sm font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              {t.txModal.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--ger-btn-bg)] px-5 py-2 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {saving
                ? t.txModal.saving
                : editingTx
                  ? t.txModal.saveChanges
                  : t.txModal.saveTransaction}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
