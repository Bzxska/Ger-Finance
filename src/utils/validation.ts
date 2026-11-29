import {
  AccountType,
  BankCode,
  CurrencyCode,
  ExchangeRatesMap,
  GoalCategory,
  LanguageCode,
  LoanType,
  RecurringFrequency,
  TransactionInput,
} from '../types/finance';
import { isValidCalendarISODate, stripNumberFormatting } from './finance';
import { getTranslations } from './i18n';

export interface ValidationErrors {
  [field: string]: string;
}

const MAX_MONETARY_AMOUNT = 1000000000000;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ACCOUNT_NUM_RE = /^[a-zA-Z0-9 \-]{0,34}$/;

export function validateTransactionInput(
  input: {
    type: TransactionInput['type'];
    amountRaw: string;
    categoryId: string;
    accountId: string;
    toAccountId: string;
    date: string;
    merchant: string;
    notes: string;
    isOutgoingTransfer?: boolean;
    isCustomCategory?: boolean;
    customCategoryName?: string;
    customCategoryColor?: string;
  },
  language: LanguageCode = 'en'
): { valid: boolean; errors: ValidationErrors; parsedAmount: number } {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  const cleanAmountRaw = stripNumberFormatting(input.amountRaw);
  const parsedAmount = Number(cleanAmountRaw);

  if (!cleanAmountRaw || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    errors.amount = v.amountPositive;
  } else if (parsedAmount > MAX_MONETARY_AMOUNT) {
    errors.amount = v.amountMax;
  }

  if (!input.accountId) {
    errors.accountId = v.selectAccount;
  }

  if (input.type === 'transfer') {
    if (!input.isOutgoingTransfer) {
      if (!input.toAccountId) {
        errors.toAccountId = v.selectDestAccount;
      } else if (input.toAccountId === input.accountId) {
        errors.toAccountId = v.diffDestAccount;
      }
    } else {
      // Outgoing external transfer counts as an expense and requires an expense category
      if (!input.isCustomCategory && (!input.categoryId || input.categoryId === 'transfer')) {
        errors.categoryId = v.selectCategory;
      }
    }
  } else if (!input.isCustomCategory && (!input.categoryId || input.categoryId === 'transfer')) {
    errors.categoryId = v.selectCategory;
  }

  if (input.isCustomCategory) {
    const trimmedCustom = (input.customCategoryName ?? '').trim();
    if (!trimmedCustom) {
      errors.customCategoryName = v.categoryNameRequired;
    } else if (trimmedCustom.length > 50) {
      errors.customCategoryName = v.categoryNameMax;
    }
    if (!HEX_COLOR_RE.test(input.customCategoryColor ?? '')) {
      errors.customCategoryColor = v.validHex;
    }
  }

  if (!input.date || !isValidCalendarISODate(input.date)) {
    errors.date = v.validDate;
  }

  const trimmedMerchant = input.merchant.trim();
  if (!trimmedMerchant) {
    errors.merchant = v.merchantRequired;
  } else if (trimmedMerchant.length > 100) {
    errors.merchant = v.merchantMax;
  }

  if (input.notes.length > 500) {
    errors.notes = v.notesMax;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedAmount,
  };
}

export function validateAccountInput(
  input: {
    name: string;
    type: AccountType;
    currency?: CurrencyCode;
    bankName?: BankCode;
    customBankName?: string;
    accountNumber?: string;
    balanceRaw: string;
    isCreate: boolean;
  },
  language: LanguageCode = 'en'
): {
  valid: boolean;
  errors: ValidationErrors;
  parsedBalance: number;
  cleanAccountNumber: string;
  cleanCustomBankName: string;
} {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  const trimmedName = input.name.trim();

  if (!trimmedName) {
    errors.name = v.accountNameRequired;
  } else if (trimmedName.length > 60) {
    errors.name = v.accountNameMax;
  }

  const trimmedCustomBank = (input.customBankName ?? '').trim();
  const cleanCustomBankName = input.bankName === 'other' ? trimmedCustomBank : '';
  if (input.bankName === 'other') {
    if (!trimmedCustomBank) {
      errors.customBankName = v.customBankRequired;
    } else if (trimmedCustomBank.length > 60) {
      errors.customBankName = v.customBankMax;
    }
  }

  const cleanAccountNumber = (input.accountNumber ?? '').trim().replace(/\s+/g, ' ');
  if (cleanAccountNumber && !ACCOUNT_NUM_RE.test(cleanAccountNumber)) {
    errors.accountNumber = v.accountNumberInvalid;
  }

  const cleanBalanceRaw = stripNumberFormatting(input.balanceRaw);
  const parsedBalance = Number(cleanBalanceRaw);
  if (cleanBalanceRaw === '' || !Number.isFinite(parsedBalance)) {
    errors.balance = v.validBalance;
  } else if (input.isCreate && parsedBalance < 0) {
    errors.balance = v.negativeStartBalance;
  } else if (parsedBalance < -MAX_MONETARY_AMOUNT || parsedBalance > MAX_MONETARY_AMOUNT) {
    errors.balance = v.balanceBounds;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedBalance,
    cleanAccountNumber,
    cleanCustomBankName,
  };
}

export function validateBudgetInput(
  input: {
    categoryId: string;
    limitRaw: string;
  },
  language: LanguageCode = 'en'
): { valid: boolean; errors: ValidationErrors; parsedLimit: number } {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  if (!input.categoryId) {
    errors.categoryId = v.selectCategory;
  }
  const cleanLimitRaw = stripNumberFormatting(input.limitRaw);
  const parsedLimit = Number(cleanLimitRaw);
  if (!cleanLimitRaw || !Number.isFinite(parsedLimit) || parsedLimit <= 0) {
    errors.limit = v.limitPositive;
  } else if (parsedLimit > MAX_MONETARY_AMOUNT) {
    errors.limit = v.limitMax;
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedLimit,
  };
}

export function validateCategoryInput(
  input: {
    name: string;
    color: string;
  },
  language: LanguageCode = 'en'
): { valid: boolean; errors: ValidationErrors } {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  const trimmed = input.name.trim();
  if (!trimmed) {
    errors.name = v.categoryNameRequired;
  } else if (trimmed.length > 50) {
    errors.name = v.categoryNameMax;
  }
  if (!HEX_COLOR_RE.test(input.color)) {
    errors.color = v.validHex;
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateSubscriptionInput(
  input: {
    name: string;
    frequency?: RecurringFrequency;
    amountRaw: string;
    billingDayRaw: string;
    billingDayOfWeekRaw?: string;
    remindDaysRaw: string;
    totalMonthsRaw?: string;
    notes: string;
  },
  language: LanguageCode = 'en'
): {
  valid: boolean;
  errors: ValidationErrors;
  parsedAmount: number;
  parsedBillingDay: number;
  parsedBillingDayOfWeek: number;
  parsedRemindDays: number;
  parsedTotalMonths: number;
} {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  const frequency: RecurringFrequency = input.frequency === 'weekly' ? 'weekly' : 'monthly';

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    errors.name = v.subNameRequired;
  } else if (trimmedName.length > 80) {
    errors.name = v.subNameMax;
  }

  const cleanAmountRaw = stripNumberFormatting(input.amountRaw);
  const parsedAmount = Number(cleanAmountRaw);
  if (!cleanAmountRaw || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    errors.amount = v.amountPositive;
  } else if (parsedAmount > MAX_MONETARY_AMOUNT) {
    errors.amount = v.amountMax;
  }

  const cleanBillingDayRaw = stripNumberFormatting(input.billingDayRaw || '1');
  const parsedBillingDay = Number(cleanBillingDayRaw);
  if (frequency === 'monthly') {
    if (
      !stripNumberFormatting(input.billingDayRaw) ||
      !Number.isInteger(parsedBillingDay) ||
      parsedBillingDay < 1 ||
      parsedBillingDay > 31
    ) {
      errors.billingDay = v.billingDayRange;
    }
  }

  const parsedBillingDayOfWeek = Number(stripNumberFormatting(input.billingDayOfWeekRaw ?? '1'));
  if (frequency === 'weekly') {
    if (
      !Number.isInteger(parsedBillingDayOfWeek) ||
      parsedBillingDayOfWeek < 1 ||
      parsedBillingDayOfWeek > 7
    ) {
      errors.billingDayOfWeek = v.billingDayOfWeekRange;
    }
  }

  const cleanRemindDaysRaw = stripNumberFormatting(input.remindDaysRaw);
  const parsedRemindDays = Number(cleanRemindDaysRaw);
  if (
    cleanRemindDaysRaw === '' ||
    !Number.isInteger(parsedRemindDays) ||
    parsedRemindDays < 0 ||
    parsedRemindDays > 14
  ) {
    errors.remindDaysBefore = v.remindDaysRange;
  }

  let parsedTotalMonths = 0;
  if (frequency === 'monthly' && input.totalMonthsRaw !== undefined && input.totalMonthsRaw.trim() !== '') {
    const cleanMonthsRaw = stripNumberFormatting(input.totalMonthsRaw);
    const parsedM = Number(cleanMonthsRaw);
    if (!cleanMonthsRaw || !Number.isInteger(parsedM) || parsedM < 0 || parsedM > 120) {
      errors.totalMonths = v.totalMonthsRange;
    } else {
      parsedTotalMonths = parsedM;
    }
  }

  if (input.notes.length > 300) {
    errors.notes = v.notesMax;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedAmount,
    parsedBillingDay: Number.isInteger(parsedBillingDay) && parsedBillingDay >= 1 && parsedBillingDay <= 31 ? parsedBillingDay : 1,
    parsedBillingDayOfWeek:
      Number.isInteger(parsedBillingDayOfWeek) && parsedBillingDayOfWeek >= 1 && parsedBillingDayOfWeek <= 7
        ? parsedBillingDayOfWeek
        : 1,
    parsedRemindDays,
    parsedTotalMonths,
  };
}

export function validatePaydayDay(day: number, language: LanguageCode = 'en'): string | null {
  if (!Number.isInteger(day) || day < 1 || day > 31) {
    return getTranslations(language).validation.paydayRange;
  }
  return null;
}

export function validateExchangeRatesInput(
  rawRates: Record<CurrencyCode, string>,
  language: LanguageCode = 'en'
): {
  valid: boolean;
  errors: ValidationErrors;
  parsedRates: ExchangeRatesMap;
} {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};
  const parsedRates: ExchangeRatesMap = {
    USD: 1,
    MNT: 3400,
    EUR: 0.92,
    CNY: 7.25,
  };

  (['MNT', 'EUR', 'CNY'] as const).forEach((code) => {
    const cleanRate = stripNumberFormatting(rawRates[code]);
    const val = Number(cleanRate);
    if (!cleanRate || !Number.isFinite(val) || val <= 0 || val > 10000000) {
      errors[code] = v.ratePositive;
    } else {
      parsedRates[code] = Math.round(val * 10000) / 10000;
    }
  });

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedRates,
  };
}

export function validateGoalInput(
  input: {
    name: string;
    category: GoalCategory;
    targetAmountRaw: string;
    currentAmountRaw: string;
    targetDate: string;
    notes: string;
  },
  language: LanguageCode = 'en'
): {
  valid: boolean;
  errors: ValidationErrors;
  parsedTarget: number;
  parsedCurrent: number;
} {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    errors.name = v.goalNameRequired;
  } else if (trimmedName.length > 80) {
    errors.name = v.goalNameMax;
  }

  const cleanTargetRaw = stripNumberFormatting(input.targetAmountRaw);
  const parsedTarget = Number(cleanTargetRaw);
  if (!cleanTargetRaw || !Number.isFinite(parsedTarget) || parsedTarget <= 0) {
    errors.targetAmount = v.targetPositive;
  } else if (parsedTarget > MAX_MONETARY_AMOUNT) {
    errors.targetAmount = v.amountMax;
  }

  const cleanCurrentRaw = stripNumberFormatting(input.currentAmountRaw);
  const parsedCurrent = cleanCurrentRaw === '' ? 0 : Number(cleanCurrentRaw);
  if (!Number.isFinite(parsedCurrent) || parsedCurrent < 0) {
    errors.currentAmount = v.currentNonNegative;
  } else if (parsedCurrent > MAX_MONETARY_AMOUNT) {
    errors.currentAmount = v.amountMax;
  }

  if (input.targetDate && !isValidCalendarISODate(input.targetDate)) {
    errors.targetDate = v.validDate;
  }

  if (input.notes.length > 300) {
    errors.notes = v.notesMax;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedTarget,
    parsedCurrent,
  };
}

export function validateLoanInput(
  input: {
    name: string;
    loanType: LoanType;
    principalAmountRaw: string;
    remainingBalanceRaw: string;
    interestRateRaw: string;
    monthlyPaymentRaw: string;
    dueDayRaw: string;
    notes: string;
  },
  language: LanguageCode = 'en'
): {
  valid: boolean;
  errors: ValidationErrors;
  parsedPrincipal: number;
  parsedRemaining: number;
  parsedRate: number;
  parsedMonthlyPayment: number;
  parsedDueDay: number;
} {
  const v = getTranslations(language).validation;
  const errors: ValidationErrors = {};

  const trimmedName = input.name.trim();
  if (!trimmedName) {
    errors.name = v.loanNameRequired;
  } else if (trimmedName.length > 80) {
    errors.name = v.loanNameMax;
  }

  const cleanPrincipalRaw = stripNumberFormatting(input.principalAmountRaw);
  const parsedPrincipal = Number(cleanPrincipalRaw);
  if (!cleanPrincipalRaw || !Number.isFinite(parsedPrincipal) || parsedPrincipal <= 0) {
    errors.principalAmount = v.principalPositive;
  } else if (parsedPrincipal > MAX_MONETARY_AMOUNT) {
    errors.principalAmount = v.amountMax;
  }

  const cleanRemainingRaw = stripNumberFormatting(input.remainingBalanceRaw);
  const parsedRemaining = Number(cleanRemainingRaw);
  if (cleanRemainingRaw === '' || !Number.isFinite(parsedRemaining) || parsedRemaining < 0) {
    errors.remainingBalance = v.remainingNonNegative;
  } else if (parsedRemaining > MAX_MONETARY_AMOUNT) {
    errors.remainingBalance = v.amountMax;
  }

  const cleanRateRaw = stripNumberFormatting(input.interestRateRaw);
  const parsedRate = cleanRateRaw === '' ? 0 : Number(cleanRateRaw);
  if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
    errors.interestRate = v.interestRange;
  }

  const cleanMonthlyRaw = stripNumberFormatting(input.monthlyPaymentRaw);
  const parsedMonthlyPayment = cleanMonthlyRaw === '' ? 0 : Number(cleanMonthlyRaw);
  if (!Number.isFinite(parsedMonthlyPayment) || parsedMonthlyPayment < 0) {
    errors.monthlyPayment = v.monthlyPaymentNonNegative;
  } else if (parsedMonthlyPayment > MAX_MONETARY_AMOUNT) {
    errors.monthlyPayment = v.amountMax;
  }

  const parsedDueDay = Number(stripNumberFormatting(input.dueDayRaw || '1'));
  if (!Number.isInteger(parsedDueDay) || parsedDueDay < 1 || parsedDueDay > 31) {
    errors.dueDay = v.billingDayRange;
  }

  if (input.notes.length > 300) {
    errors.notes = v.notesMax;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedPrincipal,
    parsedRemaining,
    parsedRate,
    parsedMonthlyPayment,
    parsedDueDay: Number.isInteger(parsedDueDay) ? parsedDueDay : 1,
  };
}

