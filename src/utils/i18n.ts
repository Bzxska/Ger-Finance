import {
  AccountType,
  BANK_OPTIONS,
  BankCode,
  Category,
  CurrencyMeta,
  GoalCategory,
  LanguageCode,
  LoanType,
  RecurringGroup,
  RecurringUtilityPreset,
  ThemeMode,
} from '../types/finance';

export interface Translations {
  brandName: string;
  nav: {
    dashboard: string;
    transactions: string;
    budgets: string;
    subscriptions: string;
    goals: string;
    loans: string;
    accounts: string;
    business: string;
    mobileDashboard: string;
    mobileLedger: string;
    mobileBudgets: string;
    mobileSubscriptions: string;
    mobileGoals: string;
    mobileLoans: string;
    mobileAccounts: string;
    mobileBusiness: string;
    addTransaction: string;
    quickAdd: string;
    addShort: string;
    displayCurrency: string;
    language: string;
    theme: string;
    darkMode: string;
    lightMode: string;
    glassMode: string;
    signOut: string;
  };
  business: {
    title: string;
    subtitle: string;
    tabVentures: string;
    tabInvoices: string;
    tabExpenses: string;
    newVentureBtn: string;
    newInvoiceBtn: string;
    newExpenseBtn: string;
    totalRevenue: string;
    totalExpenses: string;
    netProfit: string;
    outstandingInvoices: string;
    profitMargin: string;
    noVenturesTitle: string;
    noVenturesHint: string;
    createFirstVenture: string;
    noInvoicesTitle: string;
    noInvoicesHint: string;
    createFirstInvoice: string;
    noExpensesTitle: string;
    noExpensesHint: string;
    createFirstExpense: string;
    ventureModalCreate: string;
    ventureModalEdit: string;
    ventureNameLabel: string;
    ventureNamePlaceholder: string;
    ventureDescLabel: string;
    ventureStatusLabel: string;
    targetRevenueLabel: (code: string) => string;
    saveVentureBtn: string;
    invoiceModalCreate: string;
    invoiceModalEdit: string;
    ventureSelectLabel: string;
    clientNameLabel: string;
    clientNamePlaceholder: string;
    invoiceTitleLabel: string;
    invoiceTitlePlaceholder: string;
    invoiceAmountLabel: (code: string) => string;
    invoiceStatusLabel: string;
    issueDateLabel: string;
    dueDateLabel: string;
    saveInvoiceBtn: string;
    expenseModalCreate: string;
    expenseModalEdit: string;
    expenseNameLabel: string;
    expenseNamePlaceholder: string;
    expenseCategoryLabel: string;
    expenseAmountLabel: (code: string) => string;
    taxDeductibleLabel: string;
    expenseDateLabel: string;
    saveExpenseBtn: string;
  };
  auth: {
    navTag1: string;
    navTag2: string;
    navTag3: string;
    signInBtn: string;
    connecting: string;
    heroTitle: string;
    heroSubtitle: string;
    continueGoogle: string;
    signingInGoogle: string;
    autoProvisionNote: string;
    cardKicker: string;
    cardTitle: string;
    feat1Title: string;
    feat1Desc: string;
    feat2Title: string;
    feat2Desc: string;
    feat3Title: string;
    feat3Desc: string;
    pathFeatures: Array<{
      num: string;
      title: string;
      detail: string;
    }>;
  };
  dashboard: {
    title: string;
    subtitle: (count: number) => string;
    periodWeekly: string;
    periodMonthly: string;
    periodYearly: string;
    periodAllTime: string;
    prevMonth: string;
    nextMonth: string;
    prevWeek: string;
    nextWeek: string;
    prevYear: string;
    nextYear: string;
    netWorth: string;
    acrossAccounts: (count: number) => string;
    monthlyIncome: string;
    weeklyIncome: string;
    yearlyIncome: string;
    allTimeIncome: string;
    monthlyExpenses: string;
    weeklyExpenses: string;
    yearlyExpenses: string;
    allTimeExpenses: string;
    monthlyNetCashFlow: string;
    weeklyNetCashFlow: string;
    yearlyNetCashFlow: string;
    allTimeNetCashFlow: string;
    noPrevBaseline: string;
    noPrevWeekBaseline: string;
    noPrevYearBaseline: string;
    allTimeBaseline: string;
    vsPrevMonth: string;
    vsPrevWeek: string;
    vsPrevYear: string;
    incomeVsExpenses: string;
    trailing6Months: string;
    trailing6Weeks: string;
    months12Year: (year: string) => string;
    allTimeHistory: string;
    incomeLabel: string;
    expensesLabel: string;
    hoverPrompt: string;
    noChartData: string;
    spendingBreakdown: string;
    categoryDistFor: (period: string) => string;
    noExpensesForMonth: (period: string) => string;
    totalSpent: string;
    recentTransactions: string;
    latest7Entries: string;
    viewFullLedger: string;
    noTransactionsYet: string;
    noTransactionsHint: string;
    logFirstTransaction: string;
    upcomingRenewals: string;
    upcomingRenewalsHint: (count: number) => string;
    manageSubscriptions: string;
    recordPayment: string;
    renewsToday: string;
    renewsTomorrow: string;
    renewsInDays: (days: number) => string;
    dueOnDay: (day: number) => string;
    transferLabel: string;
    uncategorized: string;
    fixedVsDiscretionary: string;
    fixedVsDiscretionarySub: (period: string) => string;
    fixedCostsLabel: string;
    discretionaryLabel: string;
    fixedCountNote: (count: number) => string;
    discretionaryCountNote: (count: number) => string;
    noExpenseStructure: string;
    paydayCycleNote: (day: number) => string;
    savingsAndDebtTitle: string;
    totalAssetsLabel: string;
    totalGoalsSaved: string;
    remainingLoanDebt: string;
    availableAfterGoalsLabel: string;
    assetsMinusDebtSummary: (assets: string, debt: string) => string;
    openGoalsTab: string;
  };
  transactions: {
    title: string;
    subtitle: (shown: number, total: number, netFormatted: string) => string;
    searchPlaceholder: string;
    periodFilterLabel: string;
    periodAll: string;
    periodWeekly: string;
    periodMonthly: string;
    all: string;
    expense: string;
    income: string;
    transfer: string;
    category: string;
    allCategories: string;
    transfersOption: string;
    account: string;
    allAccounts: string;
    fromDate: string;
    resetFilters: string;
    emptyTitle: string;
    noMatchTitle: string;
    emptyHint: string;
    noMatchHint: string;
    clearFilters: string;
    colDate: string;
    colMerchantNotes: string;
    colCategory: string;
    colAccount: string;
    colAmount: string;
    colActions: string;
    editBtn: string;
    deleteBtn: string;
    externalRecipient: string;
    dateModeOn: string;
    dateModeFrom: string;
    exportFilteredCsvBtn: string;
    importCsvBtn: string;
    csvModalTitle: string;
    csvModalSubtitle: string;
    csvUploadFileBtn: string;
    csvPasteLabel: string;
    csvPastePlaceholder: string;
    csvTargetAccountLabel: string;
    csvMapDate: string;
    csvMapMerchant: string;
    csvMapAmount: string;
    csvMapDebit: string;
    csvMapCredit: string;
    csvMapType: string;
    csvMapNotes: string;
    csvNoneColumn: string;
    csvSkipDuplicates: string;
    csvDuplicateBadge: string;
    csvInvalidBadge: string;
    csvPreviewSummary: (ready: number, dupes: number, invalid: number) => string;
    csvImportConfirmBtn: (count: number) => string;
    csvImportingBtn: string;
  };
  txModal: {
    newTitle: string;
    editTitle: string;
    typeLabel: string;
    amountLabel: (code: string) => string;
    dateLabel: string;
    transferDescLabel: string;
    merchantLabel: string;
    transferPlaceholder: string;
    incomePlaceholder: string;
    expensePlaceholder: string;
    fromAccount: string;
    account: string;
    toAccount: string;
    selectAccount: string;
    selectDestination: string;
    externalRecipientOption: string;
    internalTransferHint: string;
    outgoingTransferHint: string;
    category: string;
    transferCategoryOptional: string;
    selectCategory: string;
    uncategorizedTransferOption: string;
    writeCustomExpenseBtn: string;
    chooseExistingCategoryBtn: string;
    customCategoryLabel: string;
    customCategoryPlaceholder: string;
    customCategoryColorLabel: string;
    notesOptional: string;
    notesPlaceholder: string;
    cancel: string;
    saving: string;
    saveChanges: string;
    saveTransaction: string;
  };
  budgets: {
    title: string;
    subtitle: string;
    tabBudgets: string;
    tabSubscriptions: string;
    setBudgetLimit: string;
    totalMonthlyBudget: string;
    totalWeeklyBudget: string;
    budgetedSpending: string;
    remainingAllowance: string;
    noBudgetsTitle: string;
    noBudgetsHint: string;
    createFirstBudget: string;
    overBudget: string;
    approachingLimit: string;
    onTrack: string;
    usedPct: (pct: number) => string;
    spentLabel: string;
    ofLimit: (limit: string) => string;
    remainingLabel: string;
    overByLabel: string;
    dailySafePace: string;
    perDay: (amt: string) => string;
    monthClosed: string;
    weekClosed: string;
    modalEditTitle: string;
    modalCreateTitle: string;
    expenseCategory: string;
    monthlyLimit: (code: string) => string;
    saveBudget: string;
  };
  subscriptions: {
    addSubscription: string;
    monthlyTotal: string;
    weeklyTotal: string;
    activeCount: (count: number) => string;
    dueSoonCount: string;
    noSubsTitle: string;
    noSubsHint: string;
    createFirstSub: string;
    billingDayBadge: (day: number) => string;
    weeklyBadge: (weekdayName: string) => string;
    perMonthSuffix: string;
    perWeekSuffix: string;
    nextDateLabel: (dateStr: string) => string;
    remindWindowLabel: (days: number) => string;
    activeStatus: string;
    pausedStatus: string;
    paidBadge: string;
    pauseAction: string;
    resumeAction: string;
    logPaymentAction: string;
    dueThisPeriod: string;
    notDueThisWeek: string;
    modalCreateTitle: string;
    modalEditTitle: string;
    groupLabel: string;
    groupSubscriptions: string;
    groupMemberships: string;
    groupHousingUtilities: string;
    allGroups: string;
    presetsLabel: string;
    frequencyLabel: string;
    frequencyMonthly: string;
    frequencyWeekly: string;
    weeklyDayLabel: string;
    nameLabel: string;
    namePlaceholder: string;
    amountLabel: (code: string) => string;
    billingDayLabel: string;
    billingDayHint: string;
    remindDaysLabel: string;
    remindSameDay: string;
    remindDaysOption: (days: number) => string;
    linkedCategory: string;
    linkedAccount: string;
    noneOption: string;
    currencyLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    saveSubscription: string;
  };
  goals: {
    title: string;
    subtitle: string;
    tabGoals: string;
    tabLoans: string;
    newGoalBtn: string;
    newLoanBtn: string;
    kpiTotalSaved: string;
    kpiTotalTargets: string;
    kpiRemainingDebt: string;
    kpiMonthlyDebtService: string;
    noGoalsTitle: string;
    noGoalsHint: string;
    createFirstGoal: string;
    noLoansTitle: string;
    noLoansHint: string;
    createFirstLoan: string;
    contributeBtn: string;
    recordPaymentBtn: string;
    completedBadge: string;
    paidOffBadge: string;
    targetDateLabel: (date: string) => string;
    remainingToTarget: (amt: string) => string;
    paidOffPct: (pct: number) => string;
    interestAprLabel: (rate: number) => string;
    monthlyDueLabel: (amt: string, day: number) => string;
    estPayoffMonths: (months: number) => string;
    payoffExceedsPayment: string;
    goalModalCreate: string;
    goalModalEdit: string;
    goalNameLabel: string;
    goalNamePlaceholder: string;
    goalCategoryLabel: string;
    targetAmountLabel: (code: string) => string;
    currentAmountLabel: (code: string) => string;
    currencyLabel: string;
    targetDateOptionalLabel: string;
    linkedAccountOptionalLabel: string;
    saveGoalBtn: string;
    contributeModalTitle: string;
    contributeAmountLabel: (code: string) => string;
    deductFromAccountLabel: string;
    directAdjustOption: string;
    confirmContributionBtn: string;
    loanModalCreate: string;
    loanModalEdit: string;
    loanNameLabel: string;
    loanNamePlaceholder: string;
    loanTypeLabel: string;
    principalAmountLabel: (code: string) => string;
    remainingBalanceLabel: (code: string) => string;
    interestRateLabel: string;
    monthlyPaymentLabel: (code: string) => string;
    dueDayLabel: string;
    saveLoanBtn: string;
    loanPaymentModalTitle: string;
    paymentAmountLabel: (code: string) => string;
    paymentDateLabel: string;
    payFromAccountLabel: string;
    reduceBalanceOnlyOption: string;
    loanCategoryLabel: string;
    confirmLoanPaymentBtn: string;
  };
  accounts: {
    title: string;
    subtitle: string;
    newAccount: string;
    activeAccounts: string;
    archivedAccounts: string;
    restore: string;
    categoriesTitle: string;
    categoriesCount: (count: number) => string;
    addCategory: string;
    bankDirectoryTitle: string;
    bankDirectoryCount: (count: number) => string;
    addBankAccountBtn: string;
    setBankAndNumberBtn: string;
    noAccountNumberSet: string;
    copyAccountNumber: string;
    accountNumberCopied: string;
    bankAccountModalCreateTitle: string;
    bankAccountModalEditTitle: string;
    workspaceTitle: string;
    signedInAs: (name: string, email: string) => string;
    preferredCurrency: string;
    preferredLanguage: string;
    preferredTheme: string;
    paydayCycleLabel: string;
    paydayCycleHint: string;
    paydayDayOption: (day: number) => string;
    exchangeRatesTitle: string;
    exchangeRatesSubtitle: string;
    fxAutoSyncLabel: string;
    syncRatesBtn: string;
    syncingRatesBtn: string;
    fxSyncedStatus: (dateISO: string, provider: string) => string;
    fxManualModeHint: string;
    saveRatesBtn: string;
    resetRatesBtn: string;
    convertedApprox: (formatted: string) => string;
    portabilityTitle: string;
    exportCsv: string;
    exportJson: string;
    importJson: string;
    createAccountTitle: string;
    editAccountTitle: string;
    accountNameLabel: string;
    accountNamePlaceholder: string;
    accountCurrencyLabel: string;
    bankLabel: string;
    customBankOption: string;
    noBankOption: string;
    customBankLabel: string;
    customBankPlaceholder: string;
    accountNumberLabel: string;
    accountNumberPlaceholder: string;
    showAccountNumber: string;
    hideAccountNumber: string;
    accountTypeLabel: string;
    currentBalanceLabel: (code: string) => string;
    startingBalanceLabel: (code: string) => string;
    createAccountBtn: string;
    newCategoryTitle: string;
    categoryNameLabel: string;
    categoryNamePlaceholder: string;
    categoryTypeLabel: string;
    chartColorLabel: string;
    createCategoryBtn: string;
    creating: string;
    editCategoryBtn: string;
    deleteCategoryBtn: string;
    editCategoryTitle: string;
    saveCategoryBtn: string;
    deleteCategoryTitle: string;
    deleteCategoryDesc: (name: string, txCount: number, subCount: number, budgetCount: number) => string;
    reassignCategoryLabel: string;
    confirmDeleteCategoryBtn: string;
    deleting: string;
  };
  confirm: {
    cancel: string;
    processing: string;
    deleteTxTitle: string;
    deleteTxDesc: (merchant: string) => string;
    deleteTxConfirm: string;
    deleteBudgetTitle: string;
    deleteBudgetDesc: (catName: string) => string;
    deleteBudgetConfirm: string;
    deleteSubTitle: string;
    deleteSubDesc: (name: string) => string;
    deleteSubConfirm: string;
    deleteGoalTitle: string;
    deleteGoalDesc: (name: string) => string;
    deleteGoalConfirm: string;
    deleteLoanTitle: string;
    deleteLoanDesc: (name: string) => string;
    deleteLoanConfirm: string;
    importTitle: string;
    importDesc: (accs: number, cats: number, buds: number, txs: number, subs: number, goals?: number, loans?: number) => string;
    importConfirm: string;
  };
  validation: {
    amountPositive: string;
    amountMax: string;
    selectAccount: string;
    selectDestAccount: string;
    diffDestAccount: string;
    selectCategory: string;
    validDate: string;
    merchantRequired: string;
    merchantMax: string;
    notesMax: string;
    accountNameRequired: string;
    accountNameMax: string;
    customBankRequired: string;
    customBankMax: string;
    accountNumberInvalid: string;
    validBalance: string;
    negativeStartBalance: string;
    balanceBounds: string;
    limitPositive: string;
    limitMax: string;
    categoryNameRequired: string;
    categoryNameMax: string;
    validHex: string;
    subNameRequired: string;
    subNameMax: string;
    billingDayRange: string;
    billingDayOfWeekRange: string;
    remindDaysRange: string;
    goalNameRequired: string;
    goalNameMax: string;
    targetPositive: string;
    currentNonNegative: string;
    loanNameRequired: string;
    loanNameMax: string;
    principalPositive: string;
    remainingNonNegative: string;
    interestRange: string;
    monthlyPaymentNonNegative: string;
    ratePositive: string;
    paydayRange: string;
  };
  toasts: {
    currencyUpdated: string;
    currencyUpdatedDesc: (code: string) => string;
    languageUpdated: string;
    languageUpdatedDesc: string;
    themeUpdated: string;
    themeUpdatedDesc: (theme: ThemeMode) => string;
    paydayUpdated: string;
    paydayUpdatedDesc: (day: number) => string;
    ratesUpdated: string;
    ratesUpdatedDesc: string;
    fxLiveSynced: string;
    fxLiveSyncedDesc: (ratesSummary: string) => string;
    fxSyncFailed: string;
    fxSyncFailedDesc: string;
    txSaved: string;
    txUpdated: string;
    txBalanceSynced: string;
    txDeleted: string;
    txBalanceRestored: string;
    accCreated: string;
    accUpdated: string;
    accArchived: string;
    accRestored: string;
    catCreated: string;
    budgetSaved: string;
    budgetUpdatedDesc: string;
    budgetRemoved: string;
    subSaved: string;
    subUpdated: string;
    subRemoved: string;
    subPaused: string;
    subResumed: string;
    goalSaved: string;
    goalUpdated: string;
    goalRemoved: string;
    goalContributed: string;
    loanSaved: string;
    loanUpdated: string;
    loanRemoved: string;
    loanPaymentRecorded: string;
    csvExported: string;
    csvExportedDesc: (count: number) => string;
    jsonExported: string;
    jsonExportedDesc: string;
    invalidBackup: string;
    importFailed: string;
    backupRestored: string;
    backupRestoredDesc: (count: number) => string;
    renewalAlertTitle: (count: number) => string;
    renewalAlertDesc: (summary: string) => string;
    renewalAlertAction: string;
    csvImported: string;
    csvImportedDesc: (count: number) => string;
    catUpdated: string;
    catDeleted: string;
    ventureReassigned: string;
    ventureEntriesDeleted: string;
    signedOut: string;
    signedOutDesc: string;
    genericError: string;
  };
  pwa: {
    installAppBtn: string;
    installIOSBtn: string;
    iosGuideTitle: string;
    iosGuideSteps: string;
    closeBtn: string;
    offlineBanner: string;
  };
}

export const EN_DICT: Translations = {
  brandName: 'Ger Finance',
  nav: {
    dashboard: 'Dashboard',
    transactions: 'Transactions',
    budgets: 'Insights',
    subscriptions: 'Fixed & Recurring',
    goals: 'Savings Goals',
    loans: 'Loans & Debt',
    accounts: 'Accounts & Settings',
    business: 'Side Hustle & Business',
    mobileDashboard: 'Dashboard',
    mobileLedger: 'Ledger',
    mobileBudgets: 'Insights',
    mobileSubscriptions: 'Recurring',
    mobileGoals: 'Goals',
    mobileLoans: 'Loans',
    mobileAccounts: 'Accounts',
    mobileBusiness: 'Business',
    addTransaction: 'Add Transaction',
    quickAdd: 'Quick Add',
    addShort: 'Add',
    displayCurrency: 'Display Currency',
    language: 'Language',
    theme: 'Appearance',
    darkMode: 'Dark',
    lightMode: 'Light',
    glassMode: 'Glass',
    signOut: 'Sign out',
  },
  business: {
    title: 'Side Hustle & Business Finances',
    subtitle: 'Track business ventures, incomes, operating expenses, transactions, and cash flow visuals',
    tabVentures: 'Business Ventures',
    tabInvoices: 'Client Invoices',
    tabExpenses: 'Operating Expenses',
    newVentureBtn: 'New Venture',
    newInvoiceBtn: 'Create Invoice',
    newExpenseBtn: 'Add Expense',
    totalRevenue: 'Total Business Income',
    totalExpenses: 'Operating Expenses',
    netProfit: 'Net Business Profit',
    outstandingInvoices: 'Outstanding Invoices',
    profitMargin: 'Profit Margin',
    noVenturesTitle: 'No business ventures created yet',
    noVenturesHint: 'Add your side hustle, freelance practice, or e-commerce store to track dedicated finances.',
    createFirstVenture: 'Create First Venture',
    noInvoicesTitle: 'No client invoices logged yet',
    noInvoicesHint: 'Issue invoices to clients, track payment statuses, and monitor receivables.',
    createFirstInvoice: 'Create First Invoice',
    noExpensesTitle: 'No operating expenses logged yet',
    noExpensesHint: 'Track software subscriptions, marketing, supplies, contractors, and operating costs.',
    createFirstExpense: 'Add Business Expense',
    ventureModalCreate: 'Create Business Venture',
    ventureModalEdit: 'Edit Business Venture',
    ventureNameLabel: 'Venture / Business Name',
    ventureNamePlaceholder: 'e.g., Freelance Web Dev, E-commerce Store',
    ventureDescLabel: 'Description (Optional)',
    ventureStatusLabel: 'Venture Status',
    targetRevenueLabel: (code) => `Target Revenue (${code})`,
    saveVentureBtn: 'Save Venture',
    invoiceModalCreate: 'Create Client Invoice',
    invoiceModalEdit: 'Edit Invoice',
    ventureSelectLabel: 'Business Venture',
    clientNameLabel: 'Client Name',
    clientNamePlaceholder: 'e.g., Acme Corporation',
    invoiceTitleLabel: 'Invoice Title / Deliverable',
    invoiceTitlePlaceholder: 'e.g., Phase 1 UI Design & Development',
    invoiceAmountLabel: (code) => `Invoice Amount (${code})`,
    invoiceStatusLabel: 'Invoice Status',
    issueDateLabel: 'Issue Date',
    dueDateLabel: 'Due Date',
    saveInvoiceBtn: 'Save Invoice',
    expenseModalCreate: 'Add Operating Expense',
    expenseModalEdit: 'Edit Expense',
    expenseNameLabel: 'Expense Name / Vendor',
    expenseNamePlaceholder: 'e.g., GitHub Enterprise, Google Ads',
    expenseCategoryLabel: 'Expense Category',
    expenseAmountLabel: (code) => `Amount (${code})`,
    taxDeductibleLabel: 'Tax Deductible Business Expense',
    expenseDateLabel: 'Date',
    saveExpenseBtn: 'Save Business Expense',
  },
  auth: {
    navTag1: 'Multi-Account Ledger',
    navTag2: 'Subscription Alerts',
    navTag3: 'Bilingual EN / MN',
    signInBtn: 'Sign In',
    connecting: 'Connecting...',
    heroTitle: 'Institutional clarity for personal wealth and daily cash flow.',
    heroSubtitle:
      'Wealth lives in the quiet margins. Command every single one.',
    continueGoogle: 'Continue with Google',
    signingInGoogle: 'Signing in with Google...',
    autoProvisionNote: 'Private workspace provisioned automatically on first sign-in.',
    cardKicker: 'Architecture & Guarantees',
    cardTitle: 'Zero-Drift Personal Ledger',
    feat1Title: 'Strict Per-User Firestore Isolation',
    feat1Desc:
      'Every account, transaction, category, budget, and subscription lives strictly under your authenticated user vault.',
    feat2Title: 'Atomic Balance Synchronization',
    feat2Desc:
      'Adding, editing, transferring, or deleting entries updates account balances in a single atomic database transaction.',
    feat3Title: 'Automatic Monthly Subscription Alerts',
    feat3Desc:
      'Set each subscription billing day of the month and get automatic warnings before your recurring payments renew.',
    pathFeatures: [
      {
        num: '01.',
        title: 'Atomic Ledger',
        detail:
          'Every expense, income, and transfer updates all account balances in one zero-drift Firestore transaction.',
      },
      {
        num: '02.',
        title: '4-Currency & FX',
        detail:
          'Track USD, MNT, EUR, and CNY side-by-side with daily exchange rates and cross-currency transfers.',
      },
      {
        num: '03.',
        title: 'Spending Insights',
        detail:
          'Compare fixed obligations against discretionary spend, top merchants, and weekly rhythm trends.',
      },
      {
        num: '04.',
        title: 'Payday & Alerts',
        detail:
          'Align monthly pacing to your custom payday and catch upcoming subscription renewals automatically.',
      },
      {
        num: '05.',
        title: 'Goals, Loans & Ventures',
        detail:
          'Simulate faster debt payoff, fund savings targets, and track venture profit and loss in one vault.',
      },
    ],
  },
  dashboard: {
    title: 'Financial Overview',
    subtitle: (count) =>
      `Balances and cash flow across ${count} active ${count === 1 ? 'account' : 'accounts'}`,
    periodWeekly: 'Weekly',
    periodMonthly: 'Monthly',
    periodYearly: 'Yearly',
    periodAllTime: 'All Time',
    prevMonth: 'Previous month',
    nextMonth: 'Next month',
    prevWeek: 'Previous week',
    nextWeek: 'Next week',
    prevYear: 'Previous year',
    nextYear: 'Next year',
    netWorth: 'Total Net Worth',
    acrossAccounts: (count) => `Across ${count} ${count === 1 ? 'account' : 'accounts'}`,
    monthlyIncome: 'Monthly Income',
    weeklyIncome: 'Weekly Income',
    yearlyIncome: 'Yearly Income',
    allTimeIncome: 'All-Time Income',
    monthlyExpenses: 'Monthly Expenses',
    weeklyExpenses: 'Weekly Expenses',
    yearlyExpenses: 'Yearly Expenses',
    allTimeExpenses: 'All-Time Expenses',
    monthlyNetCashFlow: 'Monthly Net Cash Flow',
    weeklyNetCashFlow: 'Weekly Net Cash Flow',
    yearlyNetCashFlow: 'Yearly Net Cash Flow',
    allTimeNetCashFlow: 'All-Time Net Cash Flow',
    noPrevBaseline: 'No prior month baseline',
    noPrevWeekBaseline: 'No prior week baseline',
    noPrevYearBaseline: 'No prior year baseline',
    allTimeBaseline: 'All recorded transactions',
    vsPrevMonth: 'vs. prev month',
    vsPrevWeek: 'vs. prev week',
    vsPrevYear: 'vs. prev year',
    incomeVsExpenses: 'Income vs. Expenses',
    trailing6Months: 'Trailing 6-month cash flow comparison',
    trailing6Weeks: 'Trailing 6-week cash flow comparison',
    months12Year: (year) => `12-month cash flow for ${year}`,
    allTimeHistory: 'All-time annual cash flow comparison',
    incomeLabel: 'Income',
    expensesLabel: 'Expenses',
    hoverPrompt: 'Hover or focus a column to inspect totals',
    noChartData: 'Record income or expense entries to visualize your 6-period cash flow trend.',
    spendingBreakdown: 'Spending Breakdown',
    categoryDistFor: (period) => `Category distribution for ${period}`,
    noExpensesForMonth: (period) => `No expenses recorded for ${period} yet.`,
    totalSpent: 'Total Spent',
    recentTransactions: 'Recent Transactions',
    latest7Entries: 'Latest 7 ledger entries',
    viewFullLedger: 'View Full Ledger',
    noTransactionsYet: 'No transactions recorded yet',
    noTransactionsHint:
      'Log your first income, expense, or transfer to update your account balances automatically.',
    logFirstTransaction: 'Log First Transaction',
    upcomingRenewals: 'Upcoming Subscription Renewals',
    upcomingRenewalsHint: (count) =>
      `${count} active ${count === 1 ? 'subscription' : 'subscriptions'} renewing soon`,
    manageSubscriptions: 'Manage Subscriptions',
    recordPayment: 'Record Payment',
    renewsToday: 'Renews today',
    renewsTomorrow: 'Renews tomorrow',
    renewsInDays: (days) => `Renews in ${days} days`,
    dueOnDay: (day) => `Monthly day ${day}`,
    transferLabel: 'Transfer',
    uncategorized: 'Uncategorized',
    fixedVsDiscretionary: 'Fixed vs. Discretionary',
    fixedVsDiscretionarySub: (period) => `Cost breakdown for ${period}`,
    fixedCostsLabel: 'Fixed & Recurring',
    discretionaryLabel: 'Discretionary',
    fixedCountNote: (count) => `${count} fixed ${count === 1 ? 'entry' : 'entries'}`,
    discretionaryCountNote: (count) => `${count} discretionary ${count === 1 ? 'entry' : 'entries'}`,
    noExpenseStructure: 'No expenses recorded in this period yet.',
    paydayCycleNote: (day) => `Payday cycle starts day ${day}`,
    savingsAndDebtTitle: 'Net Worth, Goals & Debt Snapshot',
    totalAssetsLabel: 'Account Assets',
    totalGoalsSaved: 'Goal Savings (Earmarked)',
    remainingLoanDebt: 'Remaining Loans',
    availableAfterGoalsLabel: 'Unallocated Cash',
    assetsMinusDebtSummary: (assets, debt) => `Assets ${assets} · Debt -${debt}`,
    openGoalsTab: 'Manage Goals & Loans',
  },
  transactions: {
    title: 'Transactions Ledger',
    subtitle: (shown, total, netFormatted) =>
      `Showing ${shown} of ${total} entries · Net shown ${netFormatted}`,
    searchPlaceholder: 'Search merchant, notes, category, or account...',
    periodFilterLabel: 'Period View',
    periodAll: 'All',
    periodWeekly: 'Weekly',
    periodMonthly: 'Monthly',
    all: 'All',
    expense: 'Expense',
    income: 'Income',
    transfer: 'Transfer',
    category: 'Category',
    allCategories: 'All Categories',
    transfersOption: 'Transfers',
    account: 'Account',
    allAccounts: 'All Accounts',
    fromDate: 'Date',
    resetFilters: 'Reset filters',
    emptyTitle: 'Your ledger is empty',
    noMatchTitle: 'No transactions match these filters',
    emptyHint: 'Add your first income, expense, or account transfer to start tracking.',
    noMatchHint: 'Adjust your search terms or reset the active filters.',
    clearFilters: 'Clear Filters',
    colDate: 'Date',
    colMerchantNotes: 'Merchant & Notes',
    colCategory: 'Category',
    colAccount: 'Account',
    colAmount: 'Amount',
    colActions: 'Actions',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    externalRecipient: 'External Recipient',
    dateModeOn: 'On',
    dateModeFrom: 'From',
    exportFilteredCsvBtn: 'Export CSV',
    importCsvBtn: 'Import CSV',
    csvModalTitle: 'Import Bank Statement (CSV)',
    csvModalSubtitle: 'Upload a CSV/TSV export or paste rows from Khan Bank, TDB, Golomt, XacBank, M Bank, or any bank',
    csvUploadFileBtn: 'Choose CSV File',
    csvPasteLabel: 'Or paste CSV / spreadsheet rows',
    csvPastePlaceholder: 'Date,Merchant,Amount,Notes\n2026-11-14,Whole Foods,-45.50,Groceries',
    csvTargetAccountLabel: 'Target Account',
    csvMapDate: 'Date Column',
    csvMapMerchant: 'Merchant / Description',
    csvMapAmount: 'Signed Amount',
    csvMapDebit: 'Debit / Outflow',
    csvMapCredit: 'Credit / Inflow',
    csvMapType: 'Type Column',
    csvMapNotes: 'Notes Column',
    csvNoneColumn: 'Not used',
    csvSkipDuplicates: 'Skip possible duplicates',
    csvDuplicateBadge: 'Duplicate',
    csvInvalidBadge: 'Invalid',
    csvPreviewSummary: (ready, dupes, invalid) =>
      `${ready} ready to import · ${dupes} possible duplicates · ${invalid} invalid`,
    csvImportConfirmBtn: (count) => `Import ${count} Transactions`,
    csvImportingBtn: 'Importing...',
  },
  txModal: {
    newTitle: 'New Transaction',
    editTitle: 'Edit Transaction',
    typeLabel: 'Transaction Type',
    amountLabel: (code) => `Amount (${code})`,
    dateLabel: 'Date',
    transferDescLabel: 'Transfer Description',
    merchantLabel: 'Merchant / Title',
    transferPlaceholder: 'e.g., Bank transfer to landlord or savings',
    incomePlaceholder: 'e.g., Payroll deposit',
    expensePlaceholder: 'e.g., Whole Foods Market',
    fromAccount: 'From Account',
    account: 'Account',
    toAccount: 'Transfer Destination',
    selectAccount: 'Select account',
    selectDestination: 'Select destination',
    externalRecipientOption: 'External Recipient (Count as Outgoing Expense)',
    internalTransferHint: 'Internal account transfers stay neutral in Monthly Expenses and Budgets.',
    outgoingTransferHint: 'Outgoing transfers deduct from the source account and count toward Monthly Expenses and Budgets.',
    category: 'Category',
    transferCategoryOptional: 'Expense Category (Optional for Internal)',
    selectCategory: 'Select category',
    uncategorizedTransferOption: 'Internal Transfer (Uncategorized)',
    writeCustomExpenseBtn: 'Write custom expense',
    chooseExistingCategoryBtn: 'Choose existing category',
    customCategoryLabel: 'Custom Expense Category Name',
    customCategoryPlaceholder: 'e.g., Tuition, Coffee, Gift',
    customCategoryColorLabel: 'Category Color',
    notesOptional: 'Notes (Optional)',
    notesPlaceholder: 'Receipt memo or reference details...',
    cancel: 'Cancel',
    saving: 'Saving...',
    saveChanges: 'Save Changes',
    saveTransaction: 'Save Transaction',
  },
  budgets: {
    title: 'Budgets & Recurring Expenses',
    subtitle:
      'Weekly and monthly category spending limits plus divided fixed bills (Housing & Utilities, Memberships, Subscriptions)',
    tabBudgets: 'Category Budgets',
    tabSubscriptions: 'Fixed & Recurring',
    setBudgetLimit: 'Set Budget Limit',
    totalMonthlyBudget: 'Total Monthly Budget',
    totalWeeklyBudget: 'Total Weekly Target (Prorated)',
    budgetedSpending: 'Budgeted Spending',
    remainingAllowance: 'Remaining Allowance',
    noBudgetsTitle: 'No category budgets configured yet',
    noBudgetsHint:
      'Set monthly spending limits for categories like Food & Dining, Housing, or Shopping to track your weekly and monthly spending.',
    createFirstBudget: 'Create First Budget',
    overBudget: 'Over Budget',
    approachingLimit: 'Approaching Limit',
    onTrack: 'On Track',
    usedPct: (pct) => `${pct}% used`,
    spentLabel: 'spent',
    ofLimit: (limit) => `of ${limit}`,
    remainingLabel: 'Remaining: ',
    overByLabel: 'Over by: ',
    dailySafePace: 'Daily pace: ',
    perDay: (amt) => `${amt}/day`,
    monthClosed: 'Month closed',
    weekClosed: 'Week closed',
    modalEditTitle: 'Edit Category Budget',
    modalCreateTitle: 'Set Category Budget',
    expenseCategory: 'Expense Category',
    monthlyLimit: (code) => `Monthly Limit (${code})`,
    saveBudget: 'Save Budget',
  },
  subscriptions: {
    addSubscription: 'Add Recurring Expense',
    monthlyTotal: 'Monthly Fixed Total (Prorated)',
    weeklyTotal: 'Weekly Fixed Total (Prorated)',
    activeCount: (count) => `${count} active recurring ${count === 1 ? 'item' : 'items'}`,
    dueSoonCount: 'Renewing Soon',
    noSubsTitle: 'No fixed or recurring expenses added yet',
    noSubsHint:
      'Organize Rent, Electricity, Water, Internet, Phone, Gym Memberships, and Subscriptions on weekly or monthly schedules.',
    createFirstSub: 'Add First Recurring Expense',
    billingDayBadge: (day) => `Monthly day ${day}`,
    weeklyBadge: (weekdayName) => `Every ${weekdayName}`,
    perMonthSuffix: '/mo',
    perWeekSuffix: '/wk',
    nextDateLabel: (dateStr) => `Next due: ${dateStr}`,
    remindWindowLabel: (days) =>
      days === 0 ? 'Alert on due day' : `Alert ${days}d before`,
    activeStatus: 'Active',
    pausedStatus: 'Paused',
    paidBadge: 'Paid this period',
    pauseAction: 'Pause',
    resumeAction: 'Resume',
    logPaymentAction: 'Record Payment',
    dueThisPeriod: 'Due this period',
    notDueThisWeek: 'Not due this week',
    modalCreateTitle: 'Add Fixed / Recurring Expense',
    modalEditTitle: 'Edit Recurring Expense',
    groupLabel: 'Expense Group',
    groupSubscriptions: 'Subscriptions',
    groupMemberships: 'Memberships',
    groupHousingUtilities: 'Housing & Utilities',
    allGroups: 'All Groups',
    presetsLabel: 'Quick Presets',
    frequencyLabel: 'Schedule Cadence',
    frequencyMonthly: 'Monthly',
    frequencyWeekly: 'Weekly',
    weeklyDayLabel: 'Billing Day of Week',
    nameLabel: 'Expense Name',
    namePlaceholder: 'e.g., Rent, Electricity Bill, Gym, Netflix',
    amountLabel: (code) => `Bill Amount (${code})`,
    billingDayLabel: 'Billing Day of Month (1–31)',
    billingDayHint: 'For days 29–31, shorter months automatically use the final day of the month.',
    remindDaysLabel: 'Reminder Lead Time',
    remindSameDay: 'On due day only',
    remindDaysOption: (days) => `${days} ${days === 1 ? 'day' : 'days'} before renewal`,
    linkedCategory: 'Category (Optional)',
    linkedAccount: 'Payment Account (Optional)',
    noneOption: 'None',
    currencyLabel: 'Bill Currency',
    notesLabel: 'Notes (Optional)',
    notesPlaceholder: 'Meter ID, apartment unit, plan tier...',
    saveSubscription: 'Save Recurring Expense',
  },
  goals: {
    title: 'Goals & Loans',
    subtitle: 'Track multi-currency savings targets, mortgages, and installment payoff progress',
    tabGoals: 'Savings Goals',
    tabLoans: 'Loans & Mortgages',
    newGoalBtn: 'New Goal',
    newLoanBtn: 'New Loan',
    kpiTotalSaved: 'Total Goal Savings',
    kpiTotalTargets: 'Combined Targets',
    kpiRemainingDebt: 'Total Remaining Debt',
    kpiMonthlyDebtService: 'Monthly Loan Service',
    noGoalsTitle: 'No savings goals yet',
    noGoalsHint: 'Set targets for an emergency reserve, housing down payment, travel, or education.',
    createFirstGoal: 'Create First Goal',
    noLoansTitle: 'No loans or mortgages tracked',
    noLoansHint: 'Monitor mortgage, auto, or personal loan balances, interest rates, and estimated payoff dates.',
    createFirstLoan: 'Add First Loan',
    contributeBtn: 'Add Contribution',
    recordPaymentBtn: 'Record Payment',
    completedBadge: 'Goal reached',
    paidOffBadge: 'Paid off',
    targetDateLabel: (date) => `Target: ${date}`,
    remainingToTarget: (amt) => `${amt} left to target`,
    paidOffPct: (pct) => `${pct}% paid off`,
    interestAprLabel: (rate) => `${rate}% APR`,
    monthlyDueLabel: (amt, day) => `${amt}/mo · Due day ${day}`,
    estPayoffMonths: (months) => `Est. ${months} ${months === 1 ? 'month' : 'months'} remaining`,
    payoffExceedsPayment: 'Monthly payment does not cover accrued interest',
    goalModalCreate: 'New Savings Goal',
    goalModalEdit: 'Edit Savings Goal',
    goalNameLabel: 'Goal Name',
    goalNamePlaceholder: 'e.g., Emergency Reserve, Apartment Down Payment',
    goalCategoryLabel: 'Goal Category',
    targetAmountLabel: (code) => `Target Amount (${code})`,
    currentAmountLabel: (code) => `Current Saved (${code})`,
    currencyLabel: 'Currency',
    targetDateOptionalLabel: 'Target Date (Optional)',
    linkedAccountOptionalLabel: 'Linked Account (Optional)',
    saveGoalBtn: 'Save Goal',
    contributeModalTitle: 'Add Goal Contribution',
    contributeAmountLabel: (code) => `Contribution Amount (${code})`,
    deductFromAccountLabel: 'Funding Account (Optional)',
    directAdjustOption: 'Progress update only (do not debit account)',
    confirmContributionBtn: 'Add to Goal',
    loanModalCreate: 'Add Loan or Mortgage',
    loanModalEdit: 'Edit Loan Details',
    loanNameLabel: 'Loan Name',
    loanNamePlaceholder: 'e.g., 8% Housing Mortgage, Auto Loan',
    loanTypeLabel: 'Loan Type',
    principalAmountLabel: (code) => `Original Principal (${code})`,
    remainingBalanceLabel: (code) => `Remaining Balance (${code})`,
    interestRateLabel: 'Interest Rate (% APR)',
    monthlyPaymentLabel: (code) => `Monthly Payment (${code})`,
    dueDayLabel: 'Monthly Due Day (1–31)',
    saveLoanBtn: 'Save Loan',
    loanPaymentModalTitle: 'Record Loan Payment',
    paymentAmountLabel: (code) => `Payment Amount (${code})`,
    paymentDateLabel: 'Payment Date',
    payFromAccountLabel: 'Payment Account (Optional)',
    reduceBalanceOnlyOption: 'Reduce loan balance only (do not log ledger expense)',
    loanCategoryLabel: 'Expense Category',
    confirmLoanPaymentBtn: 'Record Loan Payment',
  },
  accounts: {
    title: 'Accounts & Settings',
    subtitle: 'Manage multi-currency accounts, exchange rates, payday cycle, categories, and portable backups',
    newAccount: 'New Account',
    activeAccounts: 'Active Accounts',
    archivedAccounts: 'Archived Accounts',
    restore: 'Restore',
    categoriesTitle: 'Categories',
    categoriesCount: (count) => `${count} configured income & expense categories`,
    addCategory: 'Add Category',
    bankDirectoryTitle: 'Mongolian Bank Accounts & Numbers',
    bankDirectoryCount: (count) => `${count} registered bank ${count === 1 ? 'account' : 'accounts'} & numbers`,
    addBankAccountBtn: 'Add Bank & Number',
    setBankAndNumberBtn: 'Set bank & number',
    noAccountNumberSet: 'No account number set',
    copyAccountNumber: 'Copy account number',
    accountNumberCopied: 'Account number copied to clipboard',
    bankAccountModalCreateTitle: 'Add Mongolian Bank Account',
    bankAccountModalEditTitle: 'Edit Bank Account & Number',
    workspaceTitle: 'Workspace & Data Management',
    signedInAs: (name, email) => `Signed in as ${name} · ${email}`,
    preferredCurrency: 'Display Currency',
    preferredLanguage: 'Interface Language',
    preferredTheme: 'Appearance Theme',
    paydayCycleLabel: 'Payday Cycle Start Day',
    paydayCycleHint: 'Monthly cash flow, charts, and budgets start on this day of the month.',
    paydayDayOption: (day) => (day === 1 ? 'Day 1 (Calendar month)' : `Day ${day} of month`),
    exchangeRatesTitle: 'Exchange Rates (Units per 1 USD)',
    exchangeRatesSubtitle: 'Automatically syncs once per day online, or customize rates anytime.',
    fxAutoSyncLabel: 'Auto-sync daily',
    syncRatesBtn: 'Sync Daily Rates',
    syncingRatesBtn: 'Syncing...',
    fxSyncedStatus: (dateISO, provider) => `Daily rates synced · ${dateISO} · ${provider}`,
    fxManualModeHint: 'Manual custom rates active. Enable Auto-sync daily or click Sync Daily Rates anytime.',
    saveRatesBtn: 'Save Rates',
    resetRatesBtn: 'Reset Defaults',
    convertedApprox: (formatted) => `≈ ${formatted}`,
    portabilityTitle: 'Export & Backup Portability',
    exportCsv: 'Export Transactions to CSV',
    exportJson: 'Export Full Backup (JSON)',
    importJson: 'Import JSON Backup',
    createAccountTitle: 'Create Account',
    editAccountTitle: 'Edit Account',
    accountNameLabel: 'Account Name',
    accountNamePlaceholder: 'e.g., Khan Bank Salary Card',
    accountCurrencyLabel: 'Account Currency',
    bankLabel: 'Bank / Institution',
    customBankOption: 'Custom Bank',
    noBankOption: 'No Bank',
    customBankLabel: 'Custom Bank Name',
    customBankPlaceholder: 'e.g., State Bank, Bogd Bank, Cash Wallet',
    accountNumberLabel: 'Account Number (Optional)',
    accountNumberPlaceholder: 'e.g., 5021 4892 10',
    showAccountNumber: 'Reveal account number',
    hideAccountNumber: 'Hide account number',
    accountTypeLabel: 'Account Type',
    currentBalanceLabel: (code) => `Current Balance (${code})`,
    startingBalanceLabel: (code) => `Starting Balance (${code})`,
    createAccountBtn: 'Create Account',
    newCategoryTitle: 'New Category',
    categoryNameLabel: 'Category Name',
    categoryNamePlaceholder: 'e.g., Subscriptions',
    categoryTypeLabel: 'Type',
    chartColorLabel: 'Chart Color',
    createCategoryBtn: 'Create Category',
    creating: 'Creating...',
    editCategoryBtn: 'Edit category',
    deleteCategoryBtn: 'Delete category',
    editCategoryTitle: 'Edit Category',
    saveCategoryBtn: 'Save Category',
    deleteCategoryTitle: 'Delete Category & Reassign',
    deleteCategoryDesc: (name, txCount, subCount, budgetCount) =>
      `"${name}" is referenced by ${txCount} transactions, ${subCount} recurring bills, and ${budgetCount} budgets. Choose a category to reassign existing entries before deleting.`,
    reassignCategoryLabel: 'Reassign Existing Entries To',
    confirmDeleteCategoryBtn: 'Reassign & Delete',
    deleting: 'Deleting...',
  },
  confirm: {
    cancel: 'Cancel',
    processing: 'Processing...',
    deleteTxTitle: 'Delete Transaction',
    deleteTxDesc: (merchant) =>
      `Permanently delete "${merchant}"? The affected account balance will be automatically reversed.`,
    deleteTxConfirm: 'Delete Transaction',
    deleteBudgetTitle: 'Remove Category Budget',
    deleteBudgetDesc: (catName) =>
      `Remove the monthly spending limit for ${catName}? Existing transactions will not be affected.`,
    deleteBudgetConfirm: 'Remove Budget',
    deleteSubTitle: 'Delete Subscription',
    deleteSubDesc: (name) =>
      `Remove "${name}" from your monthly subscriptions? Past transactions in your ledger will remain untouched.`,
    deleteSubConfirm: 'Delete Subscription',
    deleteGoalTitle: 'Delete Savings Goal',
    deleteGoalDesc: (name) =>
      `Delete savings goal "${name}"? Existing account balances and transactions will not be modified.`,
    deleteGoalConfirm: 'Delete Goal',
    deleteLoanTitle: 'Delete Loan',
    deleteLoanDesc: (name) =>
      `Remove loan "${name}"? Existing payment entries in your transaction ledger remain untouched.`,
    deleteLoanConfirm: 'Delete Loan',
    importTitle: 'Import JSON Backup',
    importDesc: (accs, cats, buds, txs, subs, goals = 0, loans = 0) =>
      `Import ${accs} accounts, ${cats} categories, ${buds} budgets, ${subs} recurring items, ${goals} goals, ${loans} loans, and ${txs} transactions? Matching IDs will be updated.`,
    importConfirm: 'Import Backup',
  },
  validation: {
    amountPositive: 'Enter a positive amount greater than zero.',
    amountMax: 'Amount exceeds maximum allowed limit.',
    selectAccount: 'Select an account.',
    selectDestAccount: 'Select a destination account.',
    diffDestAccount: 'Destination account must differ from source account.',
    selectCategory: 'Select a category.',
    validDate: 'Enter a valid date (YYYY-MM-DD).',
    merchantRequired: 'Enter a merchant or title.',
    merchantMax: 'Merchant name must be 100 characters or fewer.',
    notesMax: 'Notes must be 500 characters or fewer.',
    accountNameRequired: 'Account name is required.',
    accountNameMax: 'Account name must be 60 characters or fewer.',
    customBankRequired: 'Enter a bank name or choose No Bank.',
    customBankMax: 'Bank name must be 60 characters or fewer.',
    accountNumberInvalid: 'Account number may only contain letters, numbers, spaces, or hyphens (max 34).',
    validBalance: 'Enter a valid starting balance.',
    negativeStartBalance: 'Starting balance cannot be negative.',
    balanceBounds: 'Balance is outside allowed bounds.',
    limitPositive: 'Monthly limit must be greater than zero.',
    limitMax: 'Limit exceeds maximum allowed value.',
    categoryNameRequired: 'Category name is required.',
    categoryNameMax: 'Category name must be 50 characters or fewer.',
    validHex: 'Pick a valid hex color.',
    subNameRequired: 'Subscription name is required.',
    subNameMax: 'Subscription name must be 80 characters or fewer.',
    billingDayRange: 'Enter a billing day between 1 and 31.',
    billingDayOfWeekRange: 'Select a weekday from Monday to Sunday.',
    remindDaysRange: 'Reminder lead time must be between 0 and 14 days.',
    goalNameRequired: 'Goal name is required.',
    goalNameMax: 'Goal name must be 80 characters or fewer.',
    targetPositive: 'Target amount must be greater than zero.',
    currentNonNegative: 'Current saved amount cannot be negative.',
    loanNameRequired: 'Loan name is required.',
    loanNameMax: 'Loan name must be 80 characters or fewer.',
    principalPositive: 'Principal amount must be greater than zero.',
    remainingNonNegative: 'Remaining balance cannot be negative.',
    interestRange: 'Interest rate must be between 0% and 100%.',
    monthlyPaymentNonNegative: 'Monthly payment cannot be negative.',
    ratePositive: 'Exchange rates must be positive numbers greater than zero.',
    paydayRange: 'Payday start day must be between 1 and 31.',
  },
  toasts: {
    currencyUpdated: 'Currency updated',
    currencyUpdatedDesc: (code) => `Display currency changed to ${code}.`,
    languageUpdated: 'Language updated',
    languageUpdatedDesc: 'Interface switched to English.',
    themeUpdated: 'Appearance updated',
    themeUpdatedDesc: (theme) =>
      `Switched to ${theme === 'dark' ? 'Dark' : theme === 'glass' ? 'Glass' : 'Light'} mode.`,
    paydayUpdated: 'Payday cycle updated',
    paydayUpdatedDesc: (day) =>
      day === 1 ? 'Monthly cycle set to Calendar Month (Day 1).' : `Monthly cycle now begins on day ${day}.`,
    ratesUpdated: 'Exchange rates saved',
    ratesUpdatedDesc: 'Multi-currency conversions updated across your workspace.',
    fxLiveSynced: 'Daily exchange rates synced',
    fxLiveSyncedDesc: (summary) => summary,
    fxSyncFailed: 'Could not fetch live exchange rates',
    fxSyncFailedDesc: 'Using your existing saved rates. Check your connection and try again.',
    txSaved: 'Transaction saved',
    txUpdated: 'Transaction updated',
    txBalanceSynced: 'Account balances synchronized atomically.',
    txDeleted: 'Transaction deleted',
    txBalanceRestored: 'Account balance restored.',
    accCreated: 'Account created',
    accUpdated: 'Account updated',
    accArchived: 'Account archived',
    accRestored: 'Account restored',
    catCreated: 'Category created',
    budgetSaved: 'Budget saved',
    budgetUpdatedDesc: 'Monthly limit updated.',
    budgetRemoved: 'Budget removed',
    subSaved: 'Subscription added',
    subUpdated: 'Subscription updated',
    subRemoved: 'Subscription removed',
    subPaused: 'Subscription paused',
    subResumed: 'Subscription resumed',
    goalSaved: 'Savings goal created',
    goalUpdated: 'Savings goal updated',
    goalRemoved: 'Savings goal removed',
    goalContributed: 'Goal contribution added',
    loanSaved: 'Loan added',
    loanUpdated: 'Loan updated',
    loanRemoved: 'Loan removed',
    loanPaymentRecorded: 'Loan payment recorded',
    csvExported: 'CSV exported',
    csvExportedDesc: (count) => `${count} transactions downloaded.`,
    jsonExported: 'Full backup exported',
    jsonExportedDesc: 'All Ger Finance workspace records saved.',
    invalidBackup: 'Invalid backup file',
    importFailed: 'Import failed',
    backupRestored: 'Backup restored',
    backupRestoredDesc: (count) => `${count} transactions imported.`,
    renewalAlertTitle: (count) =>
      `${count} ${count === 1 ? 'subscription renewing soon' : 'subscriptions renewing soon'}`,
    renewalAlertDesc: (summary) => summary,
    renewalAlertAction: 'Review Renewals',
    csvImported: 'Bank statement imported',
    csvImportedDesc: (count) => `${count} transactions added & account balance updated.`,
    catUpdated: 'Category updated',
    catDeleted: 'Category deleted & reassigned',
    ventureReassigned: 'Venture deleted & entries moved to General Business',
    ventureEntriesDeleted: 'Venture & linked entries deleted',
    signedOut: 'Signed out',
    signedOutDesc: 'Your session has been closed.',
    genericError: 'Action failed. Please try again.',
  },
  pwa: {
    installAppBtn: 'Install App',
    installIOSBtn: 'Install on iOS',
    iosGuideTitle: 'Install on iPhone / iPad',
    iosGuideSteps: '1. Tap the Share button in Safari.\n2. Scroll down and tap Add to Home Screen.',
    closeBtn: 'Close',
    offlineBanner: 'Offline Mode — Cached data active. Changes sync automatically when online.',
  },
};

export const MN_DICT: Translations = {
  brandName: 'Ger Finance',
  nav: {
    dashboard: 'Хянах самбар',
    transactions: 'Гүйлгээнүүд',
    budgets: 'Дүн шинжилгээ',
    subscriptions: 'Тогтмол зардал',
    goals: 'Хуримтлалын зорилго',
    loans: 'Зээл ба Өр',
    accounts: 'Данс ба Тохиргоо',
    business: 'Бизнес ба Хобби',
    mobileDashboard: 'Самбар',
    mobileLedger: 'Гүйлгээ',
    mobileBudgets: 'Дүн шинжилгээ',
    mobileSubscriptions: 'Тогтмол',
    mobileGoals: 'Зорилго',
    mobileLoans: 'Зээл',
    mobileAccounts: 'Данс',
    mobileBusiness: 'Бизнес',
    addTransaction: 'Гүйлгээ нэмэх',
    quickAdd: 'Шуурхай нэмэх',
    addShort: 'Нэмэх',
    displayCurrency: 'Үндсэн валют',
    language: 'Хэл',
    theme: 'Харагдац',
    darkMode: 'Харанхуй',
    lightMode: 'Цагаан',
    glassMode: 'Шилэн',
    signOut: 'Гарах',
  },
  business: {
    title: 'Бизнес ба Хобби төслийн санхүү',
    subtitle: 'Бизнес төслүүд, орлого, үйл ажиллагааны зардал, гүйлгээ ба график шинжилгээ',
    tabVentures: 'Бизнес төслүүд',
    tabInvoices: 'Нэхэмжлэхүүд',
    tabExpenses: 'Үйл ажиллагааны зардал',
    newVentureBtn: 'Шинэ төсөл',
    newInvoiceBtn: 'Нэхэмжлэх үүсгэх',
    newExpenseBtn: 'Зардал нэмэх',
    totalRevenue: 'Нийт бизнес орлого',
    totalExpenses: 'Үйл ажиллагааны зардал',
    netProfit: 'Цэвэр ашиг',
    outstandingInvoices: 'Хүлээгдэж буй нэхэмжлэх',
    profitMargin: 'Ашгийн хувь',
    noVenturesTitle: 'Бизнес төсөл бүртгэгдээгүй байна',
    noVenturesHint: 'Хажуугийн бизнес, фриланс ажил эсвэл цахим дэлгүүрээ нэмж санхүүг нь хянаарай.',
    createFirstVenture: 'Анхны төсөл нэмэх',
    noInvoicesTitle: 'Үйлчлүүлэгчийн нэхэмжлэх байхгүй байна',
    noInvoicesHint: 'Үйлчлүүлэгчид рүү нэхэмжлэх илгээж, төлөлтийн төлөвийг хянах.',
    createFirstInvoice: 'Нэхэмжлэх үүсгэх',
    noExpensesTitle: 'Үйл ажиллагааны зардал бүртгэгдээгүй байна',
    noExpensesHint: 'Програм хангамж, маркетинг, хангамж болон гэрээт ажилчдын зардлаа бүртгээрэй.',
    createFirstExpense: 'Зардал нэмэх',
    ventureModalCreate: 'Шинэ бизнес төсөл',
    ventureModalEdit: 'Төсөл засах',
    ventureNameLabel: 'Төслийн нэр',
    ventureNamePlaceholder: 'ж.нь: Вэб хөгжүүлэлт, цахим дэлгүүр',
    ventureDescLabel: 'Тайлбар (Заавал биш)',
    ventureStatusLabel: 'Төлөв',
    targetRevenueLabel: (code) => `Зорьсон орлого (${code})`,
    saveVentureBtn: 'Хадгалах',
    invoiceModalCreate: 'Нэхэмжлэх үүсгэх',
    invoiceModalEdit: 'Нэхэмжлэх засах',
    ventureSelectLabel: 'Бизнес төсөл',
    clientNameLabel: 'Үйлчлүүлэгч',
    clientNamePlaceholder: 'ж.нь: Acme ХХК',
    invoiceTitleLabel: 'Нэхэмжлэхийн нэр / Ажил',
    invoiceTitlePlaceholder: 'ж.нь: 1-р үе шатны дизайны ажил',
    invoiceAmountLabel: (code) => `Дүн (${code})`,
    invoiceStatusLabel: 'Төлөв',
    issueDateLabel: 'Гаргасан огноо',
    dueDateLabel: 'Төлөх эцсийн огноо',
    saveInvoiceBtn: 'Нэхэмжлэх хадгалах',
    expenseModalCreate: 'Зардал бүртгэх',
    expenseModalEdit: 'Зардал засах',
    expenseNameLabel: 'Зардлын нэр / Үйлчилгээ',
    expenseNamePlaceholder: 'ж.нь: Сервер түрээс, зар сурталчилгаа',
    expenseCategoryLabel: 'Ангилал',
    expenseAmountLabel: (code) => `Дүн (${code})`,
    taxDeductibleLabel: 'Татварт хөнгөлөгдөх бизнес зардал',
    expenseDateLabel: 'Огноо',
    saveExpenseBtn: 'Зардал хадгалах',
  },
  auth: {
    navTag1: 'Олон дансны бүртгэл',
    navTag2: 'Захиалгын сануулга',
    navTag3: 'Монгол / Англи',
    signInBtn: 'Нэвтрэх',
    connecting: 'Холбогдож байна...',
    heroTitle: 'Хувийн санхүү ба өдөр тутмын мөнгөн урсгалын цэгцтэй удирдлага.',
    heroSubtitle:
      'Хөрөнгө нарийн нандин зөрүү бүрд бүрэлддэг. Бүгдийг нь гартаа ав.',
    continueGoogle: 'Google-ээр үргэлжлүүлэх',
    signingInGoogle: 'Google-ээр нэвтэрч байна...',
    autoProvisionNote: 'Анх нэвтрэхэд таны хувийн ажлын талбар автоматаар үүснэ.',
    cardKicker: 'Бүтэц ба Баталгаа',
    cardTitle: 'Алдаагүй Хувийн Санхүүгийн Бүртгэл',
    feat1Title: 'Хэрэглэгч бүрийн тусгаарлагдсан сан',
    feat1Desc:
      'Таны данс, гүйлгээ, ангилал, төсөв болон сарын захиалгууд зөвхөн таны баталгаажсан бүртгэлд хадгалагдана.',
    feat2Title: 'Дансны үлдэгдлийн атомик синк',
    feat2Desc:
      'Гүйлгээ нэмэх, засах, шилжүүлэх эсвэл устгах бүрд харгалзах дансны үлдэгдэл нэг гүйлгээгээр зөрүүгүй шинэчлэгдэнэ.',
    feat3Title: 'Сарын захиалгын автомат сануулга',
    feat3Desc:
      'Захиалга бүрийн сар бүрийн төлбөр гарах өдрийг тохируулж, сунгагдахаас өмнө автомат мэдэгдэл авна.',
    pathFeatures: [
      {
        num: '01.',
        title: 'Атомик бүртгэл',
        detail:
          'Зарлага, орлого, шилжүүлэг бүр бүх дансны үлдэгдлийг нэг зөрүүгүй гүйлгээгээр шинэчилнэ.',
      },
      {
        num: '02.',
        title: '4 валют ба ханш',
        detail:
          'USD, MNT, EUR, CNY данснуудаа өдөр тутмын ханш болон валют хоорондын шилжүүлэгтэй хянана.',
      },
      {
        num: '03.',
        title: 'Зарлагын шинжилгээ',
        detail:
          'Тогтмол ба хувьсах зардал, гол худалдаачид болон долоо хоногийн зарцуулалтын хэмнэлийг харна.',
      },
      {
        num: '04.',
        title: 'Цалин ба сануулга',
        detail:
          'Цалин буух өдрөөр мөчлөгөө тохируулж, сунгагдах төлбөрийн сануулгыг автоматаар авна.',
      },
      {
        num: '05.',
        title: 'Зорилго, зээл ба бизнес',
        detail:
          'Зээл төлөлтийн симулятор, хуримтлалын зорилго болон бизнесийн ашиг алдагдлыг нэг дор удирдана.',
      },
    ],
  },
  dashboard: {
    title: 'Санхүүгийн тойм',
    subtitle: (count) => `Идэвхтэй ${count} дансны үлдэгдэл ба мөнгөн урсгал`,
    periodWeekly: '7 хоног',
    periodMonthly: 'Сар',
    periodYearly: 'Жил',
    periodAllTime: 'Бүх цаг үе',
    prevMonth: 'Өмнөх сар',
    nextMonth: 'Дараагийн сар',
    prevWeek: 'Өмнөх 7 хоног',
    nextWeek: 'Дараагийн 7 хоног',
    prevYear: 'Өмнөх жил',
    nextYear: 'Дараагийн жил',
    netWorth: 'Нийт цэвэр хөрөнгө',
    acrossAccounts: (count) => `Нийт ${count} дансаар`,
    monthlyIncome: 'Сарын орлого',
    weeklyIncome: '7 хоногийн орлого',
    yearlyIncome: 'Жилийн орлого',
    allTimeIncome: 'Нийт орлого (Бүх цаг үе)',
    monthlyExpenses: 'Сарын зардал',
    weeklyExpenses: '7 хоногийн зардал',
    yearlyExpenses: 'Жилийн зардал',
    allTimeExpenses: 'Нийт зардал (Бүх цаг үе)',
    monthlyNetCashFlow: 'Сарын цэвэр урсгал',
    weeklyNetCashFlow: '7 хоногийн цэвэр урсгал',
    yearlyNetCashFlow: 'Жилийн цэвэр урсгал',
    allTimeNetCashFlow: 'Нийт цэвэр урсгал',
    noPrevBaseline: 'Өмнөх сарын мэдээлэлгүй',
    noPrevWeekBaseline: 'Өмнөх 7 хоногийн мэдээлэлгүй',
    noPrevYearBaseline: 'Өмнөх жилийн мэдээлэлгүй',
    allTimeBaseline: 'Бүх бүртгэгдсэн гүйлгээний нийлбэр',
    vsPrevMonth: 'өмнөх сараас',
    vsPrevWeek: 'өмнөх 7 хоногоос',
    vsPrevYear: 'өмнөх жилээс',
    incomeVsExpenses: 'Орлого ба Зардал',
    trailing6Months: 'Сүүлийн 6 сарын мөнгөн урсгалын харьцуулалт',
    trailing6Weeks: 'Сүүлийн 6 долоо хоногийн мөнгөн урсгалын харьцуулалт',
    months12Year: (year) => `${year} оны 12 сарын мөнгөн урсгал`,
    allTimeHistory: 'Бүх цаг үеийн жилийн мөнгөн урсгалын харьцуулалт',
    incomeLabel: 'Орлого',
    expensesLabel: 'Зардал',
    hoverPrompt: 'Багана дээр хулганаа аваачиж дэлгэрэнгүй харна уу',
    noChartData: 'Сүүлийн 6 үеийн графикийг харахын тулд орлого эсвэл зардал бүртгэнэ үү.',
    spendingBreakdown: 'Зардлын бүтэц',
    categoryDistFor: (period) => `${period} хугацааны ангиллын хуваарилалт`,
    noExpensesForMonth: (period) => `${period} хугацаанд зардал бүртгэгдээгүй байна.`,
    totalSpent: 'Нийт зардал',
    recentTransactions: 'Сүүлийн гүйлгээнүүд',
    latest7Entries: 'Сүүлийн 7 бүртгэл',
    viewFullLedger: 'Бүх гүйлгээг харах',
    noTransactionsYet: 'Одоогоор гүйлгээ бүртгэгдээгүй байна',
    noTransactionsHint:
      'Дансны үлдэгдлээ автоматаар шинэчлэхийн тулд анхны орлого, зардал эсвэл шилжүүлгээ бүртгэнэ үү.',
    logFirstTransaction: 'Анхны гүйлгээ нэмэх',
    upcomingRenewals: 'Удахгүй сунгагдах захиалгууд',
    upcomingRenewalsHint: (count) => `Тун удахгүй сунгагдах ${count} идэвхтэй захиалга`,
    manageSubscriptions: 'Захиалга удирдах',
    recordPayment: 'Төлбөр бүртгэх',
    renewsToday: 'Өнөөдөр сунгагдана',
    renewsTomorrow: 'Маргааш сунгагдана',
    renewsInDays: (days) => `${days} хоногийн дараа сунгагдана`,
    dueOnDay: (day) => `Сар бүрийн ${day}-нд`,
    transferLabel: 'Шилжүүлэг',
    uncategorized: 'Ангилалгүй',
    fixedVsDiscretionary: 'Тогтмол ба Чөлөөт зардал',
    fixedVsDiscretionarySub: (period) => `${period} хугацааны зардлын бүтэц`,
    fixedCostsLabel: 'Тогтмол ба Хуваарьт',
    discretionaryLabel: 'Чөлөөт зардал',
    fixedCountNote: (count) => `${count} тогтмол бүртгэл`,
    discretionaryCountNote: (count) => `${count} чөлөөт бүртгэл`,
    noExpenseStructure: 'Энэ хугацаанд зардал бүртгэгдээгүй байна.',
    paydayCycleNote: (day) => `Цалингийн мөчлөг сарын ${day}-нд эхэлнэ`,
    savingsAndDebtTitle: 'Цэвэр хөрөнгө, Зорилго ба Зээл',
    totalAssetsLabel: 'Дансны нийт хөрөнгө',
    totalGoalsSaved: 'Хадгаламжийн зорилго',
    remainingLoanDebt: 'Үлдэгдэл зээл',
    availableAfterGoalsLabel: 'Чөлөөт үлдэгдэл',
    assetsMinusDebtSummary: (assets, debt) => `Хөрөнгө ${assets} · Зээл -${debt}`,
    openGoalsTab: 'Удирдах',
  },
  transactions: {
    title: 'Гүйлгээний дэвтэр',
    subtitle: (shown, total, netFormatted) =>
      `Нийт ${total}-аас ${shown} гүйлгээ · Цэвэр дүн ${netFormatted}`,
    searchPlaceholder: 'Байгууллага, тайлбар, ангилал эсвэл дансаар хайх...',
    periodFilterLabel: 'Хугацааны харагдац',
    periodAll: 'Бүгд',
    periodWeekly: '7 хоног',
    periodMonthly: 'Сар',
    all: 'Бүгд',
    expense: 'Зардал',
    income: 'Орлого',
    transfer: 'Шилжүүлэг',
    category: 'Ангилал',
    allCategories: 'Бүх ангилал',
    transfersOption: 'Шилжүүлэг',
    account: 'Данс',
    allAccounts: 'Бүх данс',
    fromDate: 'Огноо',
    resetFilters: 'Шүүлтүүр цэвэрлэх',
    emptyTitle: 'Гүйлгээний дэвтэр хоосон байна',
    noMatchTitle: 'Шүүлтүүрт тохирох гүйлгээ олдсонгүй',
    emptyHint: 'Хянаж эхлэхийн тулд анхны орлого, зардал эсвэл шилжүүлгээ нэмнэ үү.',
    noMatchHint: 'Хайлтын үг эсвэл огнооны шүүлтүүрээ өөрчилж үзнэ үү.',
    clearFilters: 'Шүүлтүүр арилгах',
    colDate: 'Огноо',
    colMerchantNotes: 'Байгууллага ба Тэмдэглэл',
    colCategory: 'Ангилал',
    colAccount: 'Данс',
    colAmount: 'Дүн',
    colActions: 'Үйлдэл',
    editBtn: 'Засах',
    deleteBtn: 'Устгах',
    externalRecipient: 'Гадны хүлээн авагч',
    dateModeOn: 'Яг өдөр',
    dateModeFrom: 'Эхлэх',
    exportFilteredCsvBtn: 'CSV татах',
    importCsvBtn: 'CSV оруулах',
    csvModalTitle: 'Банкны хуулга оруулах (CSV)',
    csvModalSubtitle: 'ХААН, ХХБ, Голомт, Хас, М Банк болон бусад банкны CSV/TSV файл оруулах эсвэл мөр хуулж тавина уу',
    csvUploadFileBtn: 'CSV файл сонгох',
    csvPasteLabel: 'Эсвэл CSV мөрүүдийг шууд хуулж тавих',
    csvPastePlaceholder: 'Date,Merchant,Amount,Notes\n2026-11-14,Номин,-45000,Хүнс',
    csvTargetAccountLabel: 'Оруулах данс',
    csvMapDate: 'Огнооны багана',
    csvMapMerchant: 'Утга / Байгууллага',
    csvMapAmount: 'Дүнгийн багана',
    csvMapDebit: 'Зарлага (Debit)',
    csvMapCredit: 'Орлого (Credit)',
    csvMapType: 'Төрлийн багана',
    csvMapNotes: 'Тэмдэглэлийн багана',
    csvNoneColumn: 'Ашиглахгүй',
    csvSkipDuplicates: 'Давхардсан байж болзошгүй гүйлгээг алгасах',
    csvDuplicateBadge: 'Давхардсан',
    csvInvalidBadge: 'Буруу',
    csvPreviewSummary: (ready, dupes, invalid) =>
      `${ready} бэлэн · ${dupes} давхардсан байж болзошгүй · ${invalid} алдаатай`,
    csvImportConfirmBtn: (count) => `${count} гүйлгээ оруулах`,
    csvImportingBtn: 'Оруулж байна...',
  },
  txModal: {
    newTitle: 'Шинэ гүйлгээ',
    editTitle: 'Гүйлгээ засах',
    typeLabel: 'Гүйлгээний төрөл',
    amountLabel: (code) => `Дүн (${code})`,
    dateLabel: 'Огноо',
    transferDescLabel: 'Шилжүүлгийн тайлбар',
    merchantLabel: 'Байгууллага / Гарчиг',
    transferPlaceholder: 'ж.нь: Түрээсийн шилжүүлэг эсвэл Хадгаламж',
    incomePlaceholder: 'ж.нь: Сарын цалин',
    expensePlaceholder: 'ж.нь: Хүнсний дэлгүүр',
    fromAccount: 'Эх үүсвэр данс',
    account: 'Данс',
    toAccount: 'Хүлээн авах чиглэл',
    selectAccount: 'Данс сонгох',
    selectDestination: 'Очих данс сонгох',
    externalRecipientOption: 'Гадны хүлээн авагч (Зардалд тооцох)',
    internalTransferHint: 'Өөрийн данс хоорондын шилжүүлэг нь сарын зардал болон төсөвт давхар тооцогдохгүй.',
    outgoingTransferHint: 'Гадагш шилжүүлэг нь дансны үлдэгдлээс хасагдаж, сарын зардал болон төсөвт тооцогдоно.',
    category: 'Ангилал',
    transferCategoryOptional: 'Зардлын ангилал (Дотоод бол сонгох)',
    selectCategory: 'Ангилал сонгох',
    uncategorizedTransferOption: 'Дотоод шилжүүлэг (Ангилалгүй)',
    writeCustomExpenseBtn: 'Өөр зардал бичих',
    chooseExistingCategoryBtn: 'Бэлэн ангиллаас сонгох',
    customCategoryLabel: 'Шинэ зардлын ангиллын нэр',
    customCategoryPlaceholder: 'ж.нь: Сургалт, Кофе, Бэлэг',
    customCategoryColorLabel: 'Ангиллын өнгө',
    notesOptional: 'Тэмдэглэл (Сонгох)',
    notesPlaceholder: 'Баримт эсвэл нэмэлт мэдээлэл...',
    cancel: 'Болих',
    saving: 'Хадгалж байна...',
    saveChanges: 'Өөрчлөлт хадгалах',
    saveTransaction: 'Гүйлгээ хадгалах',
  },
  budgets: {
    title: 'Төсөв ба Тогтмол зардал',
    subtitle:
      '7 хоног ба сарын ангиллын төсвийн хязгаар болон ангилсан тогтмол төлбөрүүд (Орон сууц, Гишүүнчлэл, Захиалга)',
    tabBudgets: 'Ангиллын төсөв',
    tabSubscriptions: 'Тогтмол ба Захиалга',
    setBudgetLimit: 'Төсөв тохируулах',
    totalMonthlyBudget: 'Нийт сарын төсөв',
    totalWeeklyBudget: '7 хоногийн зорилт (Хувь тэнцүүлсэн)',
    budgetedSpending: 'Төсөвлөсөн зарцуулалт',
    remainingAllowance: 'Үлдсэн боломжит дүн',
    noBudgetsTitle: 'Ангиллын төсөв тохируулаагүй байна',
    noBudgetsHint:
      'Хоол хүнс, Орон сууц, Худалдан авалт зэрэг ангилалд сарын хязгаар тавьж 7 хоног ба сарын зарцуулалтаа хянаарай.',
    createFirstBudget: 'Анхны төсөв үүсгэх',
    overBudget: 'Хэтэрсэн',
    approachingLimit: 'Хязгаарт ойртсон',
    onTrack: 'Хэвийн',
    usedPct: (pct) => `${pct}% ашигласан`,
    spentLabel: 'зарцуулсан',
    ofLimit: (limit) => `/ ${limit}`,
    remainingLabel: 'Үлдэгдэл: ',
    overByLabel: 'Хэтэрсэн: ',
    dailySafePace: 'Өдрийн хязгаар: ',
    perDay: (amt) => `${amt}/өдөр`,
    monthClosed: 'Сар хаагдсан',
    weekClosed: '7 хоног хаагдсан',
    modalEditTitle: 'Ангиллын төсөв засах',
    modalCreateTitle: 'Ангиллын төсөв тохируулах',
    expenseCategory: 'Зардлын ангилал',
    monthlyLimit: (code) => `Сарын хязгаар (${code})`,
    saveBudget: 'Төсөв хадгалах',
  },
  subscriptions: {
    addSubscription: 'Тогтмол зардал нэмэх',
    monthlyTotal: 'Сарын тогтмол зардлын нийлбэр',
    weeklyTotal: '7 хоногийн тогтмол зардлын нийлбэр',
    activeCount: (count) => `Нийт ${count} идэвхтэй тогтмол зардал`,
    dueSoonCount: 'Удахгүй төлөгдөх',
    noSubsTitle: 'Тогтмол зардал бүртгээгүй байна',
    noSubsHint:
      'Байрны түрээс, цахилгаан, ус, интернэт, утас, гишүүнчлэл болон захиалгуудаа 7 хоног эсвэл сарын хуваариар бүртгээрэй.',
    createFirstSub: 'Анхны тогтмол зардал нэмэх',
    billingDayBadge: (day) => `Сар бүрийн ${day}-нд`,
    weeklyBadge: (weekdayName) => `${weekdayName} бүр`,
    perMonthSuffix: '/сар',
    perWeekSuffix: '/7 хоног',
    nextDateLabel: (dateStr) => `Дараагийн өдөр: ${dateStr}`,
    remindWindowLabel: (days) =>
      days === 0 ? 'Тухайн өдөр сануулах' : `${days} хоногийн өмнө сануулах`,
    activeStatus: 'Идэвхтэй',
    pausedStatus: 'Түр зогсоосон',
    paidBadge: 'Энэ хугацаанд төлөгдсөн',
    pauseAction: 'Зогсоох',
    resumeAction: 'Сэргээх',
    logPaymentAction: 'Төлбөр бүртгэх',
    dueThisPeriod: 'Энэ хугацаанд төлөгдөнө',
    notDueThisWeek: 'Энэ 7 хоногт төлөгдөхгүй',
    modalCreateTitle: 'Тогтмол зардал нэмэх',
    modalEditTitle: 'Тогтмол зардал засах',
    groupLabel: 'Зардлын бүлэг',
    groupSubscriptions: 'Захиалгууд',
    groupMemberships: 'Гишүүнчлэл',
    groupHousingUtilities: 'Орон сууц ба Ахуйн төлбөр',
    allGroups: 'Бүх бүлэг',
    presetsLabel: 'Шуурхай загвар',
    frequencyLabel: 'Төлбөрийн давтамж',
    frequencyMonthly: 'Сар бүр',
    frequencyWeekly: '7 хоног бүр',
    weeklyDayLabel: '7 хоногийн өдөр',
    nameLabel: 'Төлбөрийн нэр',
    namePlaceholder: 'ж.нь: Түрээс, Цахилгаан, Фитнес, Netflix',
    amountLabel: (code) => `Төлбөрийн дүн (${code})`,
    billingDayLabel: 'Сарын төлбөр гарах өдөр (1–31)',
    billingDayHint: '29–31-ний өдрүүд богино сард тухайн сарын сүүлийн өдөрт автоматаар шилжинэ.',
    remindDaysLabel: 'Урьдчилан сануулах хугацаа',
    remindSameDay: 'Зөвхөн тухайн өдөр',
    remindDaysOption: (days) => `${days} хоногийн өмнө сануулах`,
    linkedCategory: 'Ангилал (Сонгох)',
    linkedAccount: 'Төлбөрийн данс (Сонгох)',
    noneOption: 'Сонгоогүй',
    currencyLabel: 'Төлбөрийн валют',
    notesLabel: 'Тэмдэглэл (Сонгох)',
    notesPlaceholder: 'Тоолуур, багц эсвэл нэмэлт мэдээлэл...',
    saveSubscription: 'Хадгалах',
  },
  goals: {
    title: 'Зорилго ба Зээл',
    subtitle: 'Олон валютын хадгаламжийн зорилго болон зээл, ипотекийн эргэн төлөлтийг хянах',
    tabGoals: 'Хадгаламжийн зорилго',
    tabLoans: 'Зээл ба Ипотек',
    newGoalBtn: 'Шинэ зорилго',
    newLoanBtn: 'Шинэ зээл',
    kpiTotalSaved: 'Зорилгод хуримтлуулсан',
    kpiTotalTargets: 'Нийт зорилтот дүн',
    kpiRemainingDebt: 'Нийт зээлийн үлдэгдэл',
    kpiMonthlyDebtService: 'Сарын зээлийн төлбөр',
    noGoalsTitle: 'Хадгаламжийн зорилго үүсгээгүй байна',
    noGoalsHint: 'Яаралтай сан, байрны урьдчилгаа, аялал эсвэл сургалтын зорилтоо бүртгээрэй.',
    createFirstGoal: 'Анхны зорилго үүсгэх',
    noLoansTitle: 'Бүртгэгдсэн зээл алга',
    noLoansHint: 'Орон сууцны ипотек, авто болон хэрэглээний зээлийн үлдэгдэл, хүү, төлөлтөө хянаарай.',
    createFirstLoan: 'Анхны зээл нэмэх',
    contributeBtn: 'Хуримтлал нэмэх',
    recordPaymentBtn: 'Төлөлт бүртгэх',
    completedBadge: 'Биелсэн',
    paidOffBadge: 'Төлөгдөж дууссан',
    targetDateLabel: (date) => `Хугацаа: ${date}`,
    remainingToTarget: (amt) => `Дутуу: ${amt}`,
    paidOffPct: (pct) => `${pct}% төлөгдсөн`,
    interestAprLabel: (rate) => `Жилийн ${rate}% хүү`,
    monthlyDueLabel: (amt, day) => `${amt}/сар · Сарын ${day}-нд`,
    estPayoffMonths: (months) => `Тооцоолсон: ${months} сар үлдсэн`,
    payoffExceedsPayment: 'Сарын төлбөр хүүнээс бага тул төлөгдөхгүй байна',
    goalModalCreate: 'Шинэ хадгаламжийн зорилго',
    goalModalEdit: 'Зорилго засах',
    goalNameLabel: 'Зорилгын нэр',
    goalNamePlaceholder: 'ж.нь: Яаралтай сан, Байрны урьдчилгаа',
    goalCategoryLabel: 'Төрөл',
    targetAmountLabel: (code) => `Зорилтот дүн (${code})`,
    currentAmountLabel: (code) => `Одоо цугларсан (${code})`,
    currencyLabel: 'Валют',
    targetDateOptionalLabel: 'Зорилтот огноо (Сонгох)',
    linkedAccountOptionalLabel: 'Холбосон данс (Сонгох)',
    saveGoalBtn: 'Зорилго хадгалах',
    contributeModalTitle: 'Зорилгод мөнгө нэмэх',
    contributeAmountLabel: (code) => `Нэмэх дүн (${code})`,
    deductFromAccountLabel: 'Санхүүжүүлэх данс (Сонгох)',
    directAdjustOption: 'Зөвхөн зорилгын явцыг нэмэх (данснаас хасахгүй)',
    confirmContributionBtn: 'Зорилгод нэмэх',
    loanModalCreate: 'Зээл эсвэл Ипотек нэмэх',
    loanModalEdit: 'Зээлийн мэдээлэл засах',
    loanNameLabel: 'Зээлийн нэр',
    loanNamePlaceholder: 'ж.нь: 8% Ипотекийн зээл, Машины зээл',
    loanTypeLabel: 'Зээлийн төрөл',
    principalAmountLabel: (code) => `Үндсэн зээлийн дүн (${code})`,
    remainingBalanceLabel: (code) => `Үлдэгдэл дүн (${code})`,
    interestRateLabel: 'Жилийн хүү (%)',
    monthlyPaymentLabel: (code) => `Сарын төлбөр (${code})`,
    dueDayLabel: 'Төлөх өдөр (1–31)',
    saveLoanBtn: 'Зээл хадгалах',
    loanPaymentModalTitle: 'Зээлийн төлөлт бүртгэх',
    paymentAmountLabel: (code) => `Төлөх дүн (${code})`,
    paymentDateLabel: 'Төлсөн огноо',
    payFromAccountLabel: 'Төлбөр төлөх данс (Сонгох)',
    reduceBalanceOnlyOption: 'Зөвхөн зээлийн үлдэгдэл хасах (гүйлгээ бүртгэхгүй)',
    loanCategoryLabel: 'Зардлын ангилал',
    confirmLoanPaymentBtn: 'Төлөлт хадгалах',
  },
  accounts: {
    title: 'Данс ба Тохиргоо',
    subtitle: 'Олон валютын данс, ханш, цалингийн мөчлөг, ангилал болон нөөцлөлтөө удирдах',
    newAccount: 'Шинэ данс',
    activeAccounts: 'Идэвхтэй дансууд',
    archivedAccounts: 'Архивласан дансууд',
    restore: 'Сэргээх',
    categoriesTitle: 'Ангиллууд',
    categoriesCount: (count) => `Нийт ${count} орлого, зардлын ангилал`,
    addCategory: 'Ангилал нэмэх',
    bankDirectoryTitle: 'Монгол банкны данс ба дугаарууд',
    bankDirectoryCount: (count) => `Бүртгэлтэй ${count} банкны данс ба дугаар`,
    addBankAccountBtn: 'Данс / Дугаар нэмэх',
    setBankAndNumberBtn: 'Банк, дугаар оруулах',
    noAccountNumberSet: 'Дансны дугаар оруулаагүй',
    copyAccountNumber: 'Дансны дугаар хуулах',
    accountNumberCopied: 'Дансны дугаар хуулагдлаа',
    bankAccountModalCreateTitle: 'Монгол банкны данс нэмэх',
    bankAccountModalEditTitle: 'Банкны данс ба дугаар засах',
    workspaceTitle: 'Ажлын талбар ба Өгөгдөл',
    signedInAs: (name, email) => `${name} · ${email}`,
    preferredCurrency: 'Үндсэн валют',
    preferredLanguage: 'Програмын хэл',
    preferredTheme: 'Өнгөний горим',
    paydayCycleLabel: 'Сарын мөчлөг эхлэх өдөр',
    paydayCycleHint: 'Сарын орлого, зардал болон төсвийн тооцоолол эхлэх өдрийг заана.',
    paydayDayOption: (day) => (day === 1 ? '1-ний өдөр (Хуанлийн сар)' : `Сар бүрийн ${day}-нд`),
    exchangeRatesTitle: 'Валютын ханш (1 USD-тэй тэнцэх дүн)',
    exchangeRatesSubtitle: 'Өдөр бүр автоматаар онлайн ханш татна, эсвэл хүссэнээрээ гараар засна уу.',
    fxAutoSyncLabel: 'Өдөр бүр автоматаар татах',
    syncRatesBtn: 'Өнөөдрийн ханш татах',
    syncingRatesBtn: 'Татаж байна...',
    fxSyncedStatus: (dateISO, provider) => `Өдрийн ханш татагдсан · ${dateISO} · ${provider}`,
    fxManualModeHint: 'Гараар оруулсан ханш идэвхтэй. Автоматаар татах эсвэл товч дарж шинэчилж болно.',
    saveRatesBtn: 'Ханш хадгалах',
    resetRatesBtn: 'Анхны ханш',
    convertedApprox: (formatted) => `≈ ${formatted}`,
    portabilityTitle: 'Өгөгдөл татах ба сэргээх',
    exportCsv: 'Гүйлгээг CSV-ээр татах',
    exportJson: 'Бүрэн нөөцлөлт татах (JSON)',
    importJson: 'JSON нөөцлөлт оруулах',
    createAccountTitle: 'Данс үүсгэх',
    editAccountTitle: 'Данс засах',
    accountNameLabel: 'Дансны нэр',
    accountNamePlaceholder: 'ж.нь: Хаан Банк Цалингийн карт',
    accountCurrencyLabel: 'Дансны валют',
    bankLabel: 'Банк сонгох',
    customBankOption: 'Бусад банк',
    noBankOption: 'Банкгүй',
    customBankLabel: 'Банкны нэр оруулах',
    customBankPlaceholder: 'ж.нь: Төрийн банк, Богд банк, Бэлэн хэтэвч',
    accountNumberLabel: 'Дансны дугаар (Сонгох)',
    accountNumberPlaceholder: 'ж.нь: 5021 4892 10',
    showAccountNumber: 'Дансны дугаар харах',
    hideAccountNumber: 'Дансны дугаар нуух',
    accountTypeLabel: 'Дансны төрөл',
    currentBalanceLabel: (code) => `Одоогийн үлдэгдэл (${code})`,
    startingBalanceLabel: (code) => `Эхний үлдэгдэл (${code})`,
    createAccountBtn: 'Данс үүсгэх',
    newCategoryTitle: 'Шинэ ангилал',
    categoryNameLabel: 'Ангиллын нэр',
    categoryNamePlaceholder: 'ж.нь: Захиалга',
    categoryTypeLabel: 'Төрөл',
    chartColorLabel: 'Графикийн өнгө',
    createCategoryBtn: 'Ангилал үүсгэх',
    creating: 'Үүсгэж байна...',
    editCategoryBtn: 'Ангилал засах',
    deleteCategoryBtn: 'Ангилал устгах',
    editCategoryTitle: 'Ангилал засах',
    saveCategoryBtn: 'Хадгалах',
    deleteCategoryTitle: 'Ангилал устгаж шилжүүлэх',
    deleteCategoryDesc: (name, txCount, subCount, budgetCount) =>
      `"${name}" ангилалд ${txCount} гүйлгээ, ${subCount} тогтмол зардал, ${budgetCount} төсөв холбогдсон байна. Устгахаасаа өмнө шилжүүлэх ангиллыг сонгоно уу.`,
    reassignCategoryLabel: 'Одоо байгаа бүртгэлүүдийг шилжүүлэх ангилал',
    confirmDeleteCategoryBtn: 'Шилжүүлж устгах',
    deleting: 'Устгаж байна...',
  },
  confirm: {
    cancel: 'Болих',
    processing: 'Боловсруулж байна...',
    deleteTxTitle: 'Гүйлгээ устгах',
    deleteTxDesc: (merchant) =>
      `"${merchant}" гүйлгээг бүрмөсөн устгах уу? Харгалзах дансны үлдэгдэл автоматаар буцаагдана.`,
    deleteTxConfirm: 'Гүйлгээ устгах',
    deleteBudgetTitle: 'Ангиллын төсөв устгах',
    deleteBudgetDesc: (catName) =>
      `${catName} ангиллын сарын төсвийн хязгаарыг устгах уу? Өмнөх гүйлгээнүүд устахгүй.`,
    deleteBudgetConfirm: 'Төсөв устгах',
    deleteSubTitle: 'Захиалга устгах',
    deleteSubDesc: (name) =>
      `"${name}" сарын захиалгыг устгах уу? Өмнө бүртгэсэн гүйлгээнүүд дэвтэрт хэвээр үлдэнэ.`,
    deleteSubConfirm: 'Захиалга устгах',
    deleteGoalTitle: 'Хадгаламжийн зорилго устгах',
    deleteGoalDesc: (name) =>
      `"${name}" зорилгыг устгах уу? Дансны үлдэгдэл болон гүйлгээнүүд хэвээр үлдэнэ.`,
    deleteGoalConfirm: 'Зорилго устгах',
    deleteLoanTitle: 'Зээл устгах',
    deleteLoanDesc: (name) =>
      `"${name}" зээлийг устгах уу? Гүйлгээний түүхэнд бүртгэгдсэн төлбөрүүд хэвээр үлдэнэ.`,
    deleteLoanConfirm: 'Зээл устгах',
    importTitle: 'JSON нөөцлөлт оруулах',
    importDesc: (accs, cats, buds, txs, subs, goals = 0, loans = 0) =>
      `${accs} данс, ${cats} ангилал, ${buds} төсөв, ${subs} тогтмол зардал, ${goals} зорилго, ${loans} зээл болон ${txs} гүйлгээг сэргээх үү?`,
    importConfirm: 'Нөөцлөлт оруулах',
  },
  validation: {
    amountPositive: 'Тэгээс их эерэг дүн оруулна уу.',
    amountMax: 'Дүн зөвшөөрөгдөх дээд хязгаараас хэтэрсэн байна.',
    selectAccount: 'Данс сонгоно уу.',
    selectDestAccount: 'Хүлээн авах данс сонгоно уу.',
    diffDestAccount: 'Хүлээн авах данс нь эх үүсвэр данснаас өөр байх ёстой.',
    selectCategory: 'Ангилал сонгоно уу.',
    validDate: 'Зөв огноо оруулна уу (YYYY-MM-DD).',
    merchantRequired: 'Байгууллага эсвэл гарчиг оруулна уу.',
    merchantMax: 'Нэр 100 тэмдэгтээс хэтрэхгүй байх ёстой.',
    notesMax: 'Тэмдэглэл 500 тэмдэгтээс хэтрэхгүй байх ёстой.',
    accountNameRequired: 'Дансны нэр шаардлагатай.',
    accountNameMax: 'Дансны нэр 60 тэмдэгтээс хэтрэхгүй байх ёстой.',
    customBankRequired: 'Банкны нэр оруулна уу эсвэл Банкгүйг сонгоно уу.',
    customBankMax: 'Банкны нэр 60 тэмдэгтээс хэтрэхгүй байх ёстой.',
    accountNumberInvalid: 'Дансны дугаар зөвхөн үсэг, тоо, зай эсвэл зураас агуулна (дээд тал нь 34).',
    validBalance: 'Зөв үлдэгдлийн дүн оруулна уу.',
    negativeStartBalance: 'Эхний үлдэгдэл сөрөг байж болохгүй.',
    balanceBounds: 'Үлдэгдэл зөвшөөрөгдөх хязгаараас хэтэрсэн байна.',
    limitPositive: 'Сарын хязгаар тэгээс их байх ёстой.',
    limitMax: 'Хязгаар зөвшөөрөгдөх дээд утгаас хэтэрсэн байна.',
    categoryNameRequired: 'Ангиллын нэр шаардлагатай.',
    categoryNameMax: 'Ангиллын нэр 50 тэмдэгтээс хэтрэхгүй байх ёстой.',
    validHex: 'Зөв өнгөний код сонгоно уу.',
    subNameRequired: 'Захиалгын нэр шаардлагатай.',
    subNameMax: 'Захиалгын нэр 80 тэмдэгтээс хэтрэхгүй байх ёстой.',
    billingDayRange: 'Сар бүрийн төлбөр гарах өдрийг 1–31 хооронд бүхэл тоогоор оруулна уу.',
    billingDayOfWeekRange: 'Даваа-Ням гарагийн аль нэгийг сонгоно уу.',
    remindDaysRange: 'Сануулах хугацаа 0–14 хоногийн хооронд байх ёстой.',
    goalNameRequired: 'Зорилгын нэр шаардлагатай.',
    goalNameMax: 'Зорилгын нэр 80 тэмдэгтээс хэтрэхгүй байх ёстой.',
    targetPositive: 'Зорилтот дүн тэгээс их байх ёстой.',
    currentNonNegative: 'Одоо цугларсан дүн сөрөг байж болохгүй.',
    loanNameRequired: 'Зээлийн нэр шаардлагатай.',
    loanNameMax: 'Зээлийн нэр 80 тэмдэгтээс хэтрэхгүй байх ёстой.',
    principalPositive: 'Үндсэн зээлийн дүн тэгээс их байх ёстой.',
    remainingNonNegative: 'Үлдэгдэл зээл сөрөг байж болохгүй.',
    interestRange: 'Жилийн хүү 0–100% хооронд байх ёстой.',
    monthlyPaymentNonNegative: 'Сарын төлбөр сөрөг байж болохгүй.',
    ratePositive: 'Валютын ханш тэгээс их тоо байх ёстой.',
    paydayRange: 'Мөчлөг эхлэх өдөр 1–31 хооронд байх ёстой.',
  },
  toasts: {
    currencyUpdated: 'Валют шинэчлэгдлээ',
    currencyUpdatedDesc: (code) => `Үндсэн валют ${code} болж өөрчлөгдлөө.`,
    languageUpdated: 'Хэл шинэчлэгдлээ',
    languageUpdatedDesc: 'Програмын хэл Монгол боллоо.',
    themeUpdated: 'Харагдац шинэчлэгдлээ',
    themeUpdatedDesc: (theme) =>
      `${theme === 'dark' ? 'Харанхуй' : theme === 'glass' ? 'Шилэн' : 'Цагаан'} горим идэвхжилээ.`,
    paydayUpdated: 'Цалингийн мөчлөг шинэчлэгдлээ',
    paydayUpdatedDesc: (day) =>
      day === 1 ? 'Сарын мөчлөг 1-ний өдрөөр тохируулагдлаа.' : `Сарын мөчлөг ${day}-нд эхлэхээр тохируулагдлаа.`,
    ratesUpdated: 'Валютын ханш хадгалагдлаа',
    ratesUpdatedDesc: 'Олон валютын хөрвүүлэлт шинэчлэгдлээ.',
    fxLiveSynced: 'Өдрийн валютын ханш шинэчлэгдлээ',
    fxLiveSyncedDesc: (summary) => summary,
    fxSyncFailed: 'Валютын ханш татаж чадсангүй',
    fxSyncFailedDesc: 'Өмнөх хадгалсан ханшийг ашиглаж байна. Холболтоо шалгаад дахин оролдоно уу.',
    txSaved: 'Гүйлгээ хадгалагдлаа',
    txUpdated: 'Гүйлгээ шинэчлэгдлээ',
    txBalanceSynced: 'Дансны үлдэгдэл атомик байдлаар шинэчлэгдлээ.',
    txDeleted: 'Гүйлгээ устгагдлаа',
    txBalanceRestored: 'Дансны үлдэгдэл буцаан сэргээгдлээ.',
    accCreated: 'Данс үүсгэлээ',
    accUpdated: 'Данс шинэчлэгдлээ',
    accArchived: 'Данс архивлагдлаа',
    accRestored: 'Данс сэргээгдлээ',
    catCreated: 'Ангилал үүсгэлээ',
    budgetSaved: 'Төсөв хадгалагдлаа',
    budgetUpdatedDesc: 'Сарын хязгаар шинэчлэгдлээ.',
    budgetRemoved: 'Төсөв устгагдлаа',
    subSaved: 'Захиалга нэмэгдлээ',
    subUpdated: 'Захиалга шинэчлэгдлээ',
    subRemoved: 'Захиалга устгагдлаа',
    subPaused: 'Захиалга түр зогслоо',
    subResumed: 'Захиалга сэргээгдлээ',
    goalSaved: 'Хадгаламжийн зорилго үүслээ',
    goalUpdated: 'Зорилго шинэчлэгдлээ',
    goalRemoved: 'Зорилго устгагдлаа',
    goalContributed: 'Зорилгод хуримтлал нэмэгдлээ',
    loanSaved: 'Зээл нэмэгдлээ',
    loanUpdated: 'Зээл шинэчлэгдлээ',
    loanRemoved: 'Зээл устгагдлаа',
    loanPaymentRecorded: 'Зээлийн төлбөр бүртгэгдлээ',
    csvExported: 'CSV татагдлаа',
    csvExportedDesc: (count) => `${count} гүйлгээний файл татагдлаа.`,
    jsonExported: 'Бүрэн нөөцлөлт татагдлаа',
    jsonExportedDesc: 'Ger Finance-ийн бүх мэдээлэл хадгалагдлаа.',
    invalidBackup: 'Нөөцлөлтийн файл буруу байна',
    importFailed: 'Импорт амжилтгүй боллоо',
    backupRestored: 'Нөөцлөлт сэргээгдлээ',
    backupRestoredDesc: (count) => `${count} гүйлгээ сэргээгдлээ.`,
    renewalAlertTitle: (count) =>
      `Удахгүй сунгагдах ${count} захиалга байна`,
    renewalAlertDesc: (summary) => summary,
    renewalAlertAction: 'Захиалга харах',
    csvImported: 'Банкны хуулга орлоо',
    csvImportedDesc: (count) => `${count} гүйлгээ нэмэгдэж дансны үлдэгдэл шинэчлэгдлээ.`,
    catUpdated: 'Ангилал шинэчлэгдлээ',
    catDeleted: 'Ангилал устгагдаж бүртгэлүүд шилжлээ',
    ventureReassigned: 'Төсөл устгагдаж бүртгэлүүд Ерөнхий бизнес рүү шилжлээ',
    ventureEntriesDeleted: 'Төсөл болон холбогдох бүртгэлүүд устгагдлаа',
    signedOut: 'Системээс гарлаа',
    signedOutDesc: 'Таны холболт амжилттай хаагдлаа.',
    genericError: 'Үйлдэл амжилтгүй боллоо. Дахин оролдоно уу.',
  },
  pwa: {
    installAppBtn: 'Апп суулгах',
    installIOSBtn: 'iOS дээр суулгах',
    iosGuideTitle: 'iPhone / iPad дээр суулгах',
    iosGuideSteps: '1. Safari дотор Share товчийг дарна уу.\n2. Доош гүйлгэж Add to Home Screen дарна уу.',
    closeBtn: 'Хаах',
    offlineBanner: 'Офлайн горим — Хадгалагдсан өгөгдөл ажиллаж байна. Сүлжээ ормогц синк хийгдэнэ.',
  },
};

export function getTranslations(language: LanguageCode): Translations {
  return language === 'mn' ? MN_DICT : EN_DICT;
}

const DEFAULT_CAT_MN: Record<string, string> = {
  cat_salary: 'Цалин',
  cat_freelance: 'Чөлөөт ажил',
  cat_investments: 'Хөрөнгө оруулалт',
  cat_housing: 'Орон сууц',
  cat_food: 'Хоол хүнс',
  cat_transport: 'Тээвэр',
  cat_utilities: 'Ахуйн төлбөр',
  cat_entertainment: 'Энтертайнмент',
  cat_shopping: 'Худалдан авалт',
  cat_healthcare: 'Эрүүл мэнд',
};

export function localizeCategoryName(
  category: Pick<Category, 'id' | 'name' | 'isDefault'>,
  language: LanguageCode
): string {
  if (language === 'mn' && category.isDefault && DEFAULT_CAT_MN[category.id]) {
    return DEFAULT_CAT_MN[category.id];
  }
  return category.name;
}

const ACCOUNT_TYPE_MN: Record<AccountType, string> = {
  checking: 'Харилцах',
  savings: 'Хадгаламж',
  credit: 'Зээлийн карт',
  cash: 'Бэлэн мөнгө',
  investment: 'Хөрөнгө оруулалт',
};

const ACCOUNT_TYPE_EN: Record<AccountType, string> = {
  checking: 'Checking',
  savings: 'Savings',
  credit: 'Credit Card',
  cash: 'Cash',
  investment: 'Investment',
};

export function localizeAccountType(type: AccountType, language: LanguageCode): string {
  return language === 'mn' ? ACCOUNT_TYPE_MN[type] : ACCOUNT_TYPE_EN[type];
}

export function localizeBankName(
  bankCode: BankCode | undefined,
  language: LanguageCode,
  customBankName?: string
): string {
  const code = bankCode ?? 'none';
  if (code === 'none') {
    return '';
  }
  if (code === 'other') {
    const trimmed = customBankName?.trim();
    if (trimmed) return trimmed;
    return language === 'mn' ? 'Бусад банк' : 'Custom Bank';
  }
  if (code === 'mbank') {
    return language === 'mn' ? 'М Банк' : 'M Bank';
  }
  const match = BANK_OPTIONS.find((b) => b.code === code);
  if (!match) return '';
  return language === 'mn' ? match.nameMn : match.nameEn;
}

export function localizeCurrencyName(meta: CurrencyMeta, language: LanguageCode): string {
  return language === 'mn' ? meta.nameMn : meta.nameEn;
}

export function localizeRecurringGroup(
  group: RecurringGroup | undefined,
  language: LanguageCode
): string {
  const ts = getTranslations(language).subscriptions;
  if (group === 'housing_utilities') return ts.groupHousingUtilities;
  if (group === 'memberships') return ts.groupMemberships;
  return ts.groupSubscriptions;
}

const WEEKDAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKDAYS_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS_MN = ['Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба', 'Ням'];
const WEEKDAYS_SHORT_MN = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'];

export function localizeWeekday(
  isoDay1To7: number | undefined,
  language: LanguageCode,
  short = false
): string {
  const idx = Math.max(0, Math.min(6, Math.trunc(isoDay1To7 ?? 1) - 1));
  if (language === 'mn') {
    return short ? WEEKDAYS_SHORT_MN[idx] : WEEKDAYS_MN[idx];
  }
  return short ? WEEKDAYS_SHORT_EN[idx] : WEEKDAYS_EN[idx];
}

export function localizePresetName(
  preset: RecurringUtilityPreset,
  language: LanguageCode
): string {
  return language === 'mn' ? preset.defaultNameMn : preset.defaultNameEn;
}

const GOAL_CAT_EN: Record<GoalCategory, string> = {
  emergency: 'Emergency Fund',
  housing: 'Housing & Home',
  travel: 'Travel',
  education: 'Education',
  general: 'General Savings',
};

const GOAL_CAT_MN: Record<GoalCategory, string> = {
  emergency: 'Яаралтай сан',
  housing: 'Орон сууц',
  travel: 'Аялал',
  education: 'Боловсрол',
  general: 'Ерөнхий хадгаламж',
};

export function localizeGoalCategory(
  category: GoalCategory | undefined,
  language: LanguageCode
): string {
  const key = category ?? 'general';
  return language === 'mn' ? GOAL_CAT_MN[key] : GOAL_CAT_EN[key];
}

const LOAN_TYPE_EN: Record<LoanType, string> = {
  mortgage: 'Mortgage',
  auto: 'Auto Loan',
  personal: 'Personal Loan',
  installment: 'Installment Plan',
};

const LOAN_TYPE_MN: Record<LoanType, string> = {
  mortgage: 'Ипотекийн зээл',
  auto: 'Авто зээл',
  personal: 'Хэрэглээний зээл',
  installment: 'Хуваан төлөлт',
};

export function localizeLoanType(loanType: LoanType, language: LanguageCode): string {
  return language === 'mn' ? LOAN_TYPE_MN[loanType] : LOAN_TYPE_EN[loanType];
}

export function formatPeriodDaysBadge(
  info: {
    totalDays: number;
    daysLeft: number;
    isCurrentPeriod: boolean;
    isPastPeriod: boolean;
    isFuturePeriod: boolean;
    isLeapYear?: boolean;
  },
  language: LanguageCode,
  isYearly = false
): string {
  if (info.totalDays <= 0) return '';
  if (language === 'mn') {
    const leapSuffix = isYearly && info.isLeapYear ? ' (Өндөр жил)' : '';
    const totalLabel = `Нийт ${info.totalDays} хоног${leapSuffix}`;
    if (info.isCurrentPeriod) {
      if (info.daysLeft === 0) {
        return `${totalLabel} · Өнөөдөр сүүлийн өдөр`;
      }
      return `${totalLabel} · ${info.daysLeft} хоног үлдсэн`;
    }
    if (info.isFuturePeriod) {
      return `${totalLabel} · Ирээдүйн хугацаа`;
    }
    return `${totalLabel} · Дууссан`;
  }

  const leapSuffix = isYearly && info.isLeapYear ? ' (Leap year)' : '';
  const totalLabel = `${info.totalDays} days${leapSuffix}`;
  if (info.isCurrentPeriod) {
    if (info.daysLeft === 0) {
      return `${totalLabel} · Last day today`;
    }
    return `${totalLabel} · ${info.daysLeft} ${info.daysLeft === 1 ? 'day' : 'days'} left`;
  }
  if (info.isFuturePeriod) {
    return `${totalLabel} · Upcoming`;
  }
  return `${totalLabel} · Ended`;
}

export function formatBudgetDaysLeftText(
  daysLeft: number,
  totalDays: number,
  isClosed: boolean,
  language: LanguageCode
): string {
  if (isClosed) {
    return language === 'mn'
      ? `0 / ${totalDays} хоног үлдсэн`
      : `0 of ${totalDays} days left`;
  }
  if (daysLeft === 0) {
    return language === 'mn'
      ? `Өнөөдөр сүүлийн өдөр (${totalDays} хоногоос)`
      : `Last day today (of ${totalDays}d)`;
  }
  return language === 'mn'
    ? `${totalDays} хоногоос ${daysLeft} хоног үлдсэн`
    : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left of ${totalDays}d`;
}

export function formatDueDaysLeftText(
  daysUntilDue: number,
  language: LanguageCode
): string {
  if (daysUntilDue <= 0) {
    return language === 'mn' ? 'Өнөөдөр төлөгдөнө' : 'Due today';
  }
  if (daysUntilDue === 1) {
    return language === 'mn' ? 'Маргааш төлөгдөнө (1 хоног үлдсэн)' : 'Due tomorrow (1 day left)';
  }
  return language === 'mn'
    ? `${daysUntilDue} хоног үлдсэн`
    : `${daysUntilDue} days left`;
}

export function formatTargetDaysLeftText(
  daysLeft: number,
  language: LanguageCode
): string {
  if (daysLeft === 0) {
    return language === 'mn' ? 'Өнөөдөр дуусна' : 'Target is today';
  }
  if (daysLeft > 0) {
    return language === 'mn'
      ? `${daysLeft} хоног үлдсэн`
      : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  }
  const past = Math.abs(daysLeft);
  return language === 'mn'
    ? `${past} хоног хэтэрсэн`
    : `${past} ${past === 1 ? 'day' : 'days'} past target`;
}

export function formatAdjustedDayBadge(
  originalDay: number,
  effectiveDay: number,
  language: LanguageCode
): string {
  if (originalDay === effectiveDay) {
    return language === 'mn' ? `Сарын ${originalDay}-нд` : `Monthly day ${originalDay}`;
  }
  return language === 'mn'
    ? `Сарын ${originalDay}-нд (энэ сард ${effectiveDay}-нд)`
    : `Day ${originalDay} (adjusted to day ${effectiveDay})`;
}

