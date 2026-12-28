import { useEffect, useState } from 'react';
import { AccountsSettingsView } from './components/AccountsSettingsView';
import { AuthScreen } from './components/AuthScreen';
import { BusinessView } from './components/BusinessView';
import { BudgetsView } from './components/BudgetsView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { GoalsView } from './components/GoalsView';
import { LoansView } from './components/LoansView';
import { RecurringIncomeView } from './components/RecurringIncomeView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { OfflineIndicator } from './components/PWAInstallPrompt';
import { SidebarLayout } from './components/SidebarLayout';
import { DashboardSkeleton } from './components/SkeletonLoader';
import { ToastContainer } from './components/ToastContainer';
import { TransactionModal } from './components/TransactionModal';
import { TransactionsView } from './components/TransactionsView';
import { CalendarView } from './components/planner/CalendarView';
import { CommandPalette } from './components/planner/CommandPalette';
import { EventModal } from './components/planner/EventModal';
import { NotesView } from './components/planner/NotesView';
import { QuickAddMenu } from './components/planner/QuickAddMenu';
import { TasksView } from './components/planner/TasksView';
import { TodayHubView } from './components/planner/TodayHubView';
import { useFinanceWorkspace } from './hooks/useFinanceWorkspace';
import { usePlannerWorkspace } from './hooks/usePlannerWorkspace';
import {
  Account,
  BackupPayload,
  Budget,
  Goal,
  Loan,
  PeriodMode,
  Subscription,
  Transaction,
  TransactionFilters,
  TransactionInput,
  ViewTab,
} from './types/finance';
import { PlannerEvent, PlannerEventInput } from './types/planner';
import {
  convertCurrency,
  getCycleMonthKey,
  getNormalizedRecurringKind,
  getTodayISO,
  getWeekStartISO,
} from './utils/finance';
import { getTranslations } from './utils/i18n';

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('today');
  const ws = useFinanceWorkspace({
    onNavigateToSubscriptions: () => setActiveTab('subscriptions'),
  });

  const planner = usePlannerWorkspace({
    authReady: ws.authReady,
    uid: ws.user?.uid ?? null,
    language: ws.language,
    pushToast: ws.pushToast,
  });

  const [txFilterRequest, setTxFilterRequest] = useState<{
    key: number;
    filters: Partial<TransactionFilters>;
    periodScope?: 'all' | PeriodMode;
  } | null>(null);
  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCycleMonthKey(new Date(), ws.paydayDay)
  );
  const [selectedWeekStartISO, setSelectedWeekStartISO] = useState<string>(() =>
    getWeekStartISO(new Date())
  );

  // Transaction Modal
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [prefillTx, setPrefillTx] = useState<Partial<TransactionInput> | null>(null);
  const [savingTx, setSavingTx] = useState(false);

  // Planner Modals & Cross-Linking State
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<PlannerEvent | null>(null);
  const [prefillEvent, setPrefillEvent] = useState<Partial<PlannerEventInput> | null>(null);
  const [savingEvent, setSavingEvent] = useState(false);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [calendarFocusDate, setCalendarFocusDate] = useState<string | undefined>(undefined);

  // Confirm Dialogs
  const [pendingDeleteTx, setPendingDeleteTx] = useState<Transaction | null>(null);
  const [pendingDeleteBudget, setPendingDeleteBudget] = useState<{
    budget: Budget;
    categoryName: string;
  } | null>(null);
  const [pendingDeleteSub, setPendingDeleteSub] = useState<Subscription | null>(null);
  const [pendingDeleteGoal, setPendingDeleteGoal] = useState<Goal | null>(null);
  const [pendingDeleteLoan, setPendingDeleteLoan] = useState<Loan | null>(null);
  const [pendingImportBackup, setPendingImportBackup] = useState<BackupPayload | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const t = getTranslations(ws.language);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openNewTx = (prefill?: Partial<TransactionInput>) => {
    setEditingTx(null);
    setPrefillTx(prefill ?? null);
    setTxModalOpen(true);
  };

  const openEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setPrefillTx(null);
    setTxModalOpen(true);
  };

  const openNewEvent = (prefill?: Partial<PlannerEventInput>) => {
    setEditingEvent(null);
    setPrefillEvent(prefill ?? null);
    setEventModalOpen(true);
  };

  const openEditEvent = (event: PlannerEvent) => {
    setEditingEvent(event);
    setPrefillEvent(null);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (input: PlannerEventInput, existingId?: string) => {
    setSavingEvent(true);
    try {
      await planner.handleSaveEvent(input, existingId);
      setEventModalOpen(false);
      setEditingEvent(null);
      setPrefillEvent(null);
    } finally {
      setSavingEvent(false);
    }
  };

  const openNoteById = (noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveTab('notes');
  };

  const handleCreateAndOpenNote = async () => {
    const id = await planner.handleCreateNote();
    if (id) {
      setSelectedNoteId(id);
      setActiveTab('notes');
    }
  };

  const openRecordSubscriptionPayment = (sub: Subscription) => {
    setEditingTx(null);
    setPrefillTx({
      type: getNormalizedRecurringKind(sub),
      amount: sub.amount,
      currency: sub.currency,
      merchant: sub.name,
      categoryId: sub.categoryId,
      accountId: sub.accountId,
      recurringId: sub.id,
      date: getTodayISO(),
      notes: sub.notes,
    });
    setTxModalOpen(true);
  };

  const openQuickTopUpAccount = (targetAccount: Account, suggestedAmount: number) => {
    const activeAccs = ws.accounts.filter((a) => !a.archived);
    const targetCur = targetAccount.currency ?? ws.currency;
    const fundingAcc =
      activeAccs.find(
        (a) => a.id !== targetAccount.id && (a.currency ?? ws.currency) === targetCur
      ) ?? activeAccs.find((a) => a.id !== targetAccount.id);
    const srcCur = fundingAcc?.currency ?? targetCur;
    const converted = convertCurrency(
      Math.max(0, suggestedAmount),
      targetCur,
      srcCur,
      ws.exchangeRates
    );
    const roundedAmt = srcCur === 'MNT' ? Math.round(converted) : Math.round(converted * 100) / 100;

    setEditingTx(null);
    setPrefillTx({
      type: 'transfer',
      amount: roundedAmt > 0 ? roundedAmt : undefined,
      currency: srcCur,
      categoryId: 'transfer',
      accountId: fundingAcc?.id ?? '',
      toAccountId: targetAccount.id,
      date: getTodayISO(),
      merchant: targetAccount.name,
      notes: '',
    });
    setTxModalOpen(true);
  };

  const handleSaveTx = async (input: TransactionInput, existing?: Transaction | null) => {
    setSavingTx(true);
    try {
      await ws.handleSaveTransaction(input, existing);
      setTxModalOpen(false);
      setEditingTx(null);
      setPrefillTx(null);
    } finally {
      setSavingTx(false);
    }
  };

  const handlePaydayDayChange = async (nextDay: number) => {
    await ws.handleChangePaydayDay(nextDay);
    setSelectedMonth(getCycleMonthKey(new Date(), nextDay));
  };

  const handleDrillDownTransactions = (
    partial: Partial<TransactionFilters>,
    nextPeriodScope: 'all' | PeriodMode = 'all'
  ) => {
    setTxFilterRequest((prev) => ({
      key: (prev?.key ?? 0) + 1,
      filters: partial,
      periodScope: nextPeriodScope,
    }));
    setActiveTab('transactions');
  };

  if (!ws.authReady) {
    return (
      <div className="min-h-screen bg-[var(--ger-canvas)] p-6 lg:p-10">
        <div className="mx-auto max-w-6xl">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  if (!ws.user) {
    return (
      <>
        <AuthScreen
          currency={ws.currency}
          onChangeCurrency={ws.handleChangeCurrency}
          language={ws.language}
          onChangeLanguage={ws.handleChangeLanguage}
          theme={ws.theme}
          onSignIn={ws.handleSignIn}
          signingIn={ws.signingIn}
          errorMessage={ws.authError}
        />
        <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
      </>
    );
  }

  return (
    <>
      <SidebarLayout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={() => setQuickAddOpen(true)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        userDisplayName={ws.user.displayName}
        userEmail={ws.user.email}
        userPhotoUrl={ws.user.photoURL}
        language={ws.language}
        theme={ws.theme}
        onChangeTheme={ws.handleChangeTheme}
        onSignOut={ws.handleSignOut}
      >
        {ws.loadingData ? (
          <DashboardSkeleton />
        ) : activeTab === 'today' ? (
          <TodayHubView
            userDisplayName={ws.user.displayName}
            events={planner.events}
            tasks={planner.tasks}
            notes={planner.notes}
            accounts={ws.accounts}
            transactions={ws.transactions}
            subscriptions={ws.subscriptions}
            goals={ws.goals}
            loans={ws.loans}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            onCreateEvent={openNewEvent}
            onEditEvent={openEditEvent}
            onToggleEventCompleted={planner.handleToggleEventCompleted}
            onQuickAddTask={planner.handleQuickAddTask}
            onUpdateTaskStatus={planner.handleUpdateTaskStatus}
            onScheduleTaskOnCalendar={planner.handleScheduleTaskOnCalendar}
            onCreateNote={planner.handleCreateNote}
            onSaveNote={planner.handleSaveNote}
            onOpenNote={openNoteById}
            onOpenCalendar={() => setActiveTab('calendar')}
            onOpenTasks={() => setActiveTab('tasks')}
            onOpenFinance={() => setActiveTab('dashboard')}
            onQuickAddTransaction={() => openNewTx()}
            onRecordSubscriptionPayment={openRecordSubscriptionPayment}
          />
        ) : activeTab === 'calendar' ? (
          <CalendarView
            events={planner.events}
            tasks={planner.tasks}
            notes={planner.notes}
            subscriptions={ws.subscriptions}
            loans={ws.loans}
            goals={ws.goals}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            language={ws.language}
            initialDateISO={calendarFocusDate}
            onCreateEvent={openNewEvent}
            onEditEvent={openEditEvent}
            onToggleEventCompleted={planner.handleToggleEventCompleted}
            onRecordSubscriptionPayment={openRecordSubscriptionPayment}
            onOpenNote={openNoteById}
            onOpenTasks={() => setActiveTab('tasks')}
            onExportICS={planner.handleExportICS}
          />
        ) : activeTab === 'tasks' ? (
          <TasksView
            tasks={planner.tasks}
            notes={planner.notes}
            language={ws.language}
            onSaveTask={planner.handleSaveTask}
            onQuickAddTask={planner.handleQuickAddTask}
            onUpdateTaskStatus={planner.handleUpdateTaskStatus}
            onUpdateTaskChecklist={planner.handleUpdateTaskChecklist}
            onDeleteTask={planner.handleDeleteTask}
            onScheduleTaskOnCalendar={planner.handleScheduleTaskOnCalendar}
            onOpenNote={openNoteById}
          />
        ) : activeTab === 'notes' ? (
          <NotesView
            notes={planner.notes}
            language={ws.language}
            initialSelectedNoteId={selectedNoteId}
            onCreateNote={planner.handleCreateNote}
            onSaveNote={planner.handleSaveNote}
            onTogglePinned={planner.handleToggleNotePinned}
            onDeleteNote={planner.handleDeleteNote}
            onExportMarkdown={planner.handleExportNoteMarkdown}
            onJumpToCalendarDate={(dateISO) => {
              setCalendarFocusDate(dateISO);
              setActiveTab('calendar');
            }}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardView
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            subscriptions={ws.subscriptions}
            goals={ws.goals}
            loans={ws.loans}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            periodMode={periodMode}
            selectedMonth={selectedMonth}
            selectedWeekStartISO={selectedWeekStartISO}
            onChangePeriodMode={setPeriodMode}
            onChangeMonth={setSelectedMonth}
            onChangeWeekStartISO={setSelectedWeekStartISO}
            onQuickAdd={openNewTx}
            onEditTransaction={openEditTx}
            onViewAllTransactions={() => setActiveTab('transactions')}
            onManageSubscriptions={() => setActiveTab('subscriptions')}
            onManageGoalsLoans={() => setActiveTab('goals')}
            onManageAccounts={() => setActiveTab('accounts')}
            onRecordSubscriptionPayment={openRecordSubscriptionPayment}
            onDrillDownTransactions={handleDrillDownTransactions}
          />
        ) : activeTab === 'transactions' ? (
          <TransactionsView
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            subscriptions={ws.subscriptions}
            loans={ws.loans}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            periodMode={periodMode}
            selectedMonth={selectedMonth}
            selectedWeekStartISO={selectedWeekStartISO}
            externalFilterRequest={txFilterRequest}
            onChangePeriodMode={setPeriodMode}
            onChangeMonth={setSelectedMonth}
            onChangeWeekStartISO={setSelectedWeekStartISO}
            onAddTransaction={() => openNewTx()}
            onEditTransaction={openEditTx}
            onRequestDeleteTransaction={setPendingDeleteTx}
            onImportTransactionsBatch={ws.handleImportTransactionsBatch}
            onNotify={ws.pushToast}
          />
        ) : activeTab === 'budgets' ? (
          <BudgetsView
            budgets={ws.budgets}
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            subscriptions={ws.subscriptions}
            loans={ws.loans}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            periodMode={periodMode}
            selectedMonth={selectedMonth}
            selectedWeekStartISO={selectedWeekStartISO}
            onChangePeriodMode={setPeriodMode}
            onChangeMonth={setSelectedMonth}
            onChangeWeekStartISO={setSelectedWeekStartISO}
            onDrillDownTransactions={handleDrillDownTransactions}
          />
        ) : activeTab === 'subscriptions' ? (
          <SubscriptionsView
            subscriptions={ws.subscriptions}
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            periodMode={periodMode}
            selectedMonth={selectedMonth}
            selectedWeekStartISO={selectedWeekStartISO}
            onChangePeriodMode={setPeriodMode}
            onChangeMonth={setSelectedMonth}
            onChangeWeekStartISO={setSelectedWeekStartISO}
            onSaveSubscription={ws.handleSaveSubscription}
            onToggleSubscriptionActive={ws.handleToggleSubscriptionActive}
            onRequestDeleteSubscription={setPendingDeleteSub}
            onRecordSubscriptionPayment={openRecordSubscriptionPayment}
            onQuickTopUpAccount={openQuickTopUpAccount}
            onOpenRecurringIncome={() => setActiveTab('recurring_income')}
          />
        ) : activeTab === 'recurring_income' ? (
          <RecurringIncomeView
            subscriptions={ws.subscriptions}
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            ventures={ws.ventures}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            paydayDay={ws.paydayDay}
            language={ws.language}
            periodMode={periodMode}
            selectedMonth={selectedMonth}
            selectedWeekStartISO={selectedWeekStartISO}
            onChangePeriodMode={setPeriodMode}
            onChangeMonth={setSelectedMonth}
            onChangeWeekStartISO={setSelectedWeekStartISO}
            onSaveSubscription={ws.handleSaveSubscription}
            onToggleSubscriptionActive={ws.handleToggleSubscriptionActive}
            onRequestDeleteSubscription={setPendingDeleteSub}
            onRecordSubscriptionPayment={openRecordSubscriptionPayment}
            onOpenFixedExpenses={() => setActiveTab('subscriptions')}
          />
        ) : activeTab === 'goals' ? (
          <GoalsView
            goals={ws.goals}
            accounts={ws.accounts}
            categories={ws.categories}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            language={ws.language}
            onSaveGoal={ws.handleSaveGoal}
            onContributeToGoal={ws.handleContributeToGoal}
            onRequestDeleteGoal={setPendingDeleteGoal}
          />
        ) : activeTab === 'loans' ? (
          <LoansView
            loans={ws.loans}
            accounts={ws.accounts}
            categories={ws.categories}
            currency={ws.currency}
            exchangeRates={ws.exchangeRates}
            language={ws.language}
            onSaveLoan={ws.handleSaveLoan}
            onRecordLoanPayment={ws.handleRecordLoanPayment}
            onRequestDeleteLoan={setPendingDeleteLoan}
          />
        ) : activeTab === 'business' ? (
          <BusinessView
            uid={ws.user.uid}
            profile={{
              uid: ws.user.uid,
              currency: ws.currency,
              language: ws.language,
              theme: ws.theme,
              paydayDay: ws.paydayDay,
              exchangeRates: ws.exchangeRates,
              initialized: true,
            }}
            accounts={ws.accounts}
            ventures={ws.ventures}
            invoices={ws.invoices}
            businessExpenses={ws.businessExpenses}
            onSaveBusinessEntry={ws.handleSaveBusinessEntry}
            onDeleteBusinessEntry={ws.handleDeleteBusinessEntry}
            onDeleteVentureWithCleanup={ws.handleDeleteVentureWithCleanup}
            t={t}
            addToast={ws.pushToast}
          />
        ) : (
          <AccountsSettingsView
            accounts={ws.accounts}
            categories={ws.categories}
            transactions={ws.transactions}
            budgets={ws.budgets}
            subscriptions={ws.subscriptions}
            goals={ws.goals}
            loans={ws.loans}
            currency={ws.currency}
            paydayDay={ws.paydayDay}
            exchangeRates={ws.exchangeRates}
            fxAutoSync={ws.fxAutoSync}
            fxSyncing={ws.fxSyncing}
            fxSyncMeta={ws.fxSyncMeta}
            language={ws.language}
            theme={ws.theme}
            userDisplayName={ws.user.displayName}
            userEmail={ws.user.email}
            onChangeCurrency={ws.handleChangeCurrency}
            onChangePaydayDay={handlePaydayDayChange}
            onSaveExchangeRates={ws.handleSaveExchangeRates}
            onSyncLiveRates={() => ws.handleSyncLiveExchangeRates(false)}
            onToggleFxAutoSync={ws.handleToggleFxAutoSync}
            onChangeLanguage={ws.handleChangeLanguage}
            onChangeTheme={ws.handleChangeTheme}
            onSaveAccount={ws.handleSaveAccount}
            onToggleArchiveAccount={ws.handleToggleArchiveAccount}
            onQuickTopUpAccount={openQuickTopUpAccount}
            onCreateCategory={ws.handleCreateCategory}
            onUpdateCategory={ws.handleUpdateCategory}
            onDeleteCategory={ws.handleDeleteCategory}
            onRequestImportBackup={setPendingImportBackup}
            onNotify={ws.pushToast}
          />
        )}
      </SidebarLayout>

      {/* Quick Create Menu */}
      <QuickAddMenu
        open={quickAddOpen}
        language={ws.language}
        onClose={() => setQuickAddOpen(false)}
        onNewEvent={() => openNewEvent()}
        onNewTask={() => setActiveTab('tasks')}
        onNewNote={handleCreateAndOpenNote}
        onNewTransaction={() => openNewTx()}
      />

      {/* Global Command Palette (Cmd+K / Ctrl+K) */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        language={ws.language}
        events={planner.events}
        tasks={planner.tasks}
        notes={planner.notes}
        onSelectTab={setActiveTab}
        onOpenNote={openNoteById}
        onEditEvent={openEditEvent}
        onCreateEvent={() => openNewEvent()}
        onCreateTask={() => setActiveTab('tasks')}
        onCreateNote={handleCreateAndOpenNote}
        onCreateTransaction={() => openNewTx()}
      />

      {/* Calendar Event Modal */}
      <EventModal
        open={eventModalOpen}
        editingEvent={editingEvent}
        prefill={prefillEvent}
        notes={planner.notes}
        language={ws.language}
        saving={savingEvent}
        onSave={handleSaveEvent}
        onDelete={planner.handleDeleteEvent}
        onOpenNote={openNoteById}
        onClose={() => {
          if (!savingEvent) {
            setEventModalOpen(false);
            setEditingEvent(null);
            setPrefillEvent(null);
          }
        }}
      />

      <TransactionModal
        open={txModalOpen}
        editingTx={editingTx}
        prefillTx={prefillTx}
        accounts={ws.accounts}
        categories={ws.categories}
        currency={ws.currency}
        exchangeRates={ws.exchangeRates}
        language={ws.language}
        saving={savingTx}
        onSave={handleSaveTx}
        onClose={() => {
          if (!savingTx) {
            setTxModalOpen(false);
            setEditingTx(null);
            setPrefillTx(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteTx)}
        title={t.confirm.deleteTxTitle}
        description={
          pendingDeleteTx ? t.confirm.deleteTxDesc(pendingDeleteTx.merchant) : ''
        }
        confirmLabel={t.confirm.deleteTxConfirm}
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingDeleteTx(null)}
        onConfirm={async () => {
          if (!pendingDeleteTx) return;
          setConfirmBusy(true);
          try {
            await ws.handleDeleteTransaction(pendingDeleteTx);
            setPendingDeleteTx(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteBudget)}
        title={t.confirm.deleteBudgetTitle}
        description={
          pendingDeleteBudget
            ? t.confirm.deleteBudgetDesc(pendingDeleteBudget.categoryName)
            : ''
        }
        confirmLabel={t.confirm.deleteBudgetConfirm}
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingDeleteBudget(null)}
        onConfirm={async () => {
          if (!pendingDeleteBudget) return;
          setConfirmBusy(true);
          try {
            await ws.handleDeleteBudget(pendingDeleteBudget.budget.id);
            setPendingDeleteBudget(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteSub)}
        title={
          pendingDeleteSub && getNormalizedRecurringKind(pendingDeleteSub) === 'income'
            ? t.confirm.deleteIncomeTitle
            : t.confirm.deleteSubTitle
        }
        description={
          pendingDeleteSub
            ? getNormalizedRecurringKind(pendingDeleteSub) === 'income'
              ? t.confirm.deleteIncomeDesc(pendingDeleteSub.name)
              : t.confirm.deleteSubDesc(pendingDeleteSub.name)
            : ''
        }
        confirmLabel={
          pendingDeleteSub && getNormalizedRecurringKind(pendingDeleteSub) === 'income'
            ? t.confirm.deleteIncomeConfirm
            : t.confirm.deleteSubConfirm
        }
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingDeleteSub(null)}
        onConfirm={async () => {
          if (!pendingDeleteSub) return;
          setConfirmBusy(true);
          try {
            await ws.handleDeleteSubscription(pendingDeleteSub.id);
            setPendingDeleteSub(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteGoal)}
        title={t.confirm.deleteGoalTitle}
        description={
          pendingDeleteGoal ? t.confirm.deleteGoalDesc(pendingDeleteGoal.name) : ''
        }
        confirmLabel={t.confirm.deleteGoalConfirm}
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingDeleteGoal(null)}
        onConfirm={async () => {
          if (!pendingDeleteGoal) return;
          setConfirmBusy(true);
          try {
            await ws.handleDeleteGoal(pendingDeleteGoal.id);
            setPendingDeleteGoal(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeleteLoan)}
        title={t.confirm.deleteLoanTitle}
        description={
          pendingDeleteLoan ? t.confirm.deleteLoanDesc(pendingDeleteLoan.name) : ''
        }
        confirmLabel={t.confirm.deleteLoanConfirm}
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingDeleteLoan(null)}
        onConfirm={async () => {
          if (!pendingDeleteLoan) return;
          setConfirmBusy(true);
          try {
            await ws.handleDeleteLoan(pendingDeleteLoan.id);
            setPendingDeleteLoan(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingImportBackup)}
        title={t.confirm.importTitle}
        description={
          pendingImportBackup
            ? t.confirm.importDesc(
                pendingImportBackup.accounts.length,
                pendingImportBackup.categories.length,
                pendingImportBackup.budgets.length,
                pendingImportBackup.transactions.length,
                pendingImportBackup.subscriptions?.length ?? 0,
                pendingImportBackup.goals?.length ?? 0,
                pendingImportBackup.loans?.length ?? 0
              )
            : ''
        }
        confirmLabel={t.confirm.importConfirm}
        cancelLabel={t.confirm.cancel}
        processingLabel={t.confirm.processing}
        destructive={false}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setPendingImportBackup(null)}
        onConfirm={async () => {
          if (!pendingImportBackup) return;
          setConfirmBusy(true);
          try {
            await ws.handleImportBackup(pendingImportBackup);
            setPendingImportBackup(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <OfflineIndicator language={ws.language} />
      <ToastContainer toasts={ws.toasts} onDismiss={ws.dismissToast} />
    </>
  );
}
