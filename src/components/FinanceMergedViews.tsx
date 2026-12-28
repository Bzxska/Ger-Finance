import { ComponentProps, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { LanguageCode } from '../types/finance';
import { BudgetsView } from './BudgetsView';
import { GoalsView } from './GoalsView';
import { LoansView } from './LoansView';
import { RecurringIncomeView } from './RecurringIncomeView';
import { SubscriptionsView } from './SubscriptionsView';
import { TransactionsView } from './TransactionsView';

export type LedgerSubMode = 'transactions' | 'subscriptions' | 'recurring_income';

type TxProps = ComponentProps<typeof TransactionsView>;
type SubProps = ComponentProps<typeof SubscriptionsView>;
type IncProps = ComponentProps<typeof RecurringIncomeView>;
type BudProps = ComponentProps<typeof BudgetsView>;
type GoalProps = ComponentProps<typeof GoalsView>;
type LoanProps = ComponentProps<typeof LoansView>;

interface FinanceLedgerHubProps {
  mode: LedgerSubMode;
  onChangeMode: (mode: LedgerSubMode) => void;
  accounts: TxProps['accounts'];
  categories: TxProps['categories'];
  transactions: TxProps['transactions'];
  subscriptions: SubProps['subscriptions'];
  loans: TxProps['loans'];
  ventures: IncProps['ventures'];
  currency: TxProps['currency'];
  exchangeRates: TxProps['exchangeRates'];
  paydayDay: number;
  language: LanguageCode;
  periodMode: TxProps['periodMode'];
  selectedMonth: string;
  selectedWeekStartISO: string;
  externalFilterRequest: TxProps['externalFilterRequest'];
  onChangePeriodMode: TxProps['onChangePeriodMode'];
  onChangeMonth: TxProps['onChangeMonth'];
  onChangeWeekStartISO: TxProps['onChangeWeekStartISO'];
  onAddTransaction: TxProps['onAddTransaction'];
  onEditTransaction: TxProps['onEditTransaction'];
  onRequestDeleteTransaction: TxProps['onRequestDeleteTransaction'];
  onImportTransactionsBatch: TxProps['onImportTransactionsBatch'];
  onSaveSubscription: SubProps['onSaveSubscription'];
  onToggleSubscriptionActive: SubProps['onToggleSubscriptionActive'];
  onRequestDeleteSubscription: SubProps['onRequestDeleteSubscription'];
  onRecordSubscriptionPayment: SubProps['onRecordSubscriptionPayment'];
  onQuickTopUpAccount: SubProps['onQuickTopUpAccount'];
  onNotify: TxProps['onNotify'];
}

export function FinanceLedgerHub(props: FinanceLedgerHubProps) {
  const isMn = props.language === 'mn';
  const tabs: Array<{ id: LedgerSubMode; label: string }> = [
    { id: 'transactions', label: isMn ? 'Гүйлгээ' : 'Transactions' },
    { id: 'subscriptions', label: isMn ? 'Төлбөр' : 'Bills' },
    { id: 'recurring_income', label: isMn ? 'Орлого' : 'Income' },
  ];

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-end">
        <div
          role="tablist"
          aria-label={isMn ? 'Бүртгэлийн төрөл' : 'Ledger view'}
          className="inline-flex items-center gap-0.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
        >
          {tabs.map((tab) => {
            const active = props.mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => props.onChangeMode(tab.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[var(--ger-ink)]'
                    : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="finance-ledger-sub-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                    className="absolute inset-0 rounded-lg bg-[var(--ger-segment-active)]"
                  />
                ) : null}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={props.mode}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        >
          {props.mode === 'transactions' ? (
            <TransactionsView
              accounts={props.accounts}
              categories={props.categories}
              transactions={props.transactions}
              subscriptions={props.subscriptions}
              loans={props.loans}
              currency={props.currency}
              exchangeRates={props.exchangeRates}
              paydayDay={props.paydayDay}
              language={props.language}
              periodMode={props.periodMode}
              selectedMonth={props.selectedMonth}
              selectedWeekStartISO={props.selectedWeekStartISO}
              externalFilterRequest={props.externalFilterRequest}
              onChangePeriodMode={props.onChangePeriodMode}
              onChangeMonth={props.onChangeMonth}
              onChangeWeekStartISO={props.onChangeWeekStartISO}
              onAddTransaction={props.onAddTransaction}
              onEditTransaction={props.onEditTransaction}
              onRequestDeleteTransaction={props.onRequestDeleteTransaction}
              onImportTransactionsBatch={props.onImportTransactionsBatch}
              onNotify={props.onNotify}
            />
          ) : props.mode === 'subscriptions' ? (
            <SubscriptionsView
              subscriptions={props.subscriptions}
              accounts={props.accounts}
              categories={props.categories}
              transactions={props.transactions}
              currency={props.currency}
              exchangeRates={props.exchangeRates}
              paydayDay={props.paydayDay}
              language={props.language}
              periodMode={props.periodMode}
              selectedMonth={props.selectedMonth}
              selectedWeekStartISO={props.selectedWeekStartISO}
              onChangePeriodMode={props.onChangePeriodMode}
              onChangeMonth={props.onChangeMonth}
              onChangeWeekStartISO={props.onChangeWeekStartISO}
              onSaveSubscription={props.onSaveSubscription}
              onToggleSubscriptionActive={props.onToggleSubscriptionActive}
              onRequestDeleteSubscription={props.onRequestDeleteSubscription}
              onRecordSubscriptionPayment={props.onRecordSubscriptionPayment}
              onQuickTopUpAccount={props.onQuickTopUpAccount}
              onOpenRecurringIncome={() => props.onChangeMode('recurring_income')}
            />
          ) : (
            <RecurringIncomeView
              subscriptions={props.subscriptions}
              accounts={props.accounts}
              categories={props.categories}
              transactions={props.transactions}
              ventures={props.ventures}
              currency={props.currency}
              exchangeRates={props.exchangeRates}
              paydayDay={props.paydayDay}
              language={props.language}
              periodMode={props.periodMode}
              selectedMonth={props.selectedMonth}
              selectedWeekStartISO={props.selectedWeekStartISO}
              onChangePeriodMode={props.onChangePeriodMode}
              onChangeMonth={props.onChangeMonth}
              onChangeWeekStartISO={props.onChangeWeekStartISO}
              onSaveSubscription={props.onSaveSubscription}
              onToggleSubscriptionActive={props.onToggleSubscriptionActive}
              onRequestDeleteSubscription={props.onRequestDeleteSubscription}
              onRecordSubscriptionPayment={props.onRecordSubscriptionPayment}
              onOpenFixedExpenses={() => props.onChangeMode('subscriptions')}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface FinancePlanHubProps {
  focusSection: 'budgets' | 'goals' | 'loans';
  budgets: BudProps['budgets'];
  accounts: BudProps['accounts'];
  categories: BudProps['categories'];
  transactions: BudProps['transactions'];
  subscriptions: BudProps['subscriptions'];
  goals: GoalProps['goals'];
  loans: LoanProps['loans'];
  currency: BudProps['currency'];
  exchangeRates: BudProps['exchangeRates'];
  paydayDay: number;
  language: LanguageCode;
  periodMode: BudProps['periodMode'];
  selectedMonth: string;
  selectedWeekStartISO: string;
  onChangePeriodMode: BudProps['onChangePeriodMode'];
  onChangeMonth: BudProps['onChangeMonth'];
  onChangeWeekStartISO: BudProps['onChangeWeekStartISO'];
  onDrillDownTransactions: BudProps['onDrillDownTransactions'];
  onSaveGoal: GoalProps['onSaveGoal'];
  onContributeToGoal: GoalProps['onContributeToGoal'];
  onRequestDeleteGoal: GoalProps['onRequestDeleteGoal'];
  onSaveLoan: LoanProps['onSaveLoan'];
  onRecordLoanPayment: LoanProps['onRecordLoanPayment'];
  onRequestDeleteLoan: LoanProps['onRequestDeleteLoan'];
}

export function FinancePlanHub(props: FinancePlanHubProps) {
  const goalsRef = useRef<HTMLDivElement | null>(null);
  const loansRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (props.focusSection === 'goals') {
      goalsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (props.focusSection === 'loans') {
      loansRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [props.focusSection]);

  return (
    <div className="space-y-10">
      <section>
        <BudgetsView
          budgets={props.budgets}
          accounts={props.accounts}
          categories={props.categories}
          transactions={props.transactions}
          subscriptions={props.subscriptions}
          loans={props.loans}
          currency={props.currency}
          exchangeRates={props.exchangeRates}
          paydayDay={props.paydayDay}
          language={props.language}
          periodMode={props.periodMode}
          selectedMonth={props.selectedMonth}
          selectedWeekStartISO={props.selectedWeekStartISO}
          onChangePeriodMode={props.onChangePeriodMode}
          onChangeMonth={props.onChangeMonth}
          onChangeWeekStartISO={props.onChangeWeekStartISO}
          onDrillDownTransactions={props.onDrillDownTransactions}
        />
      </section>

      <section ref={goalsRef} className="border-t border-[var(--ger-border)] pt-8 scroll-mt-24">
        <GoalsView
          goals={props.goals}
          accounts={props.accounts}
          categories={props.categories}
          currency={props.currency}
          exchangeRates={props.exchangeRates}
          language={props.language}
          onSaveGoal={props.onSaveGoal}
          onContributeToGoal={props.onContributeToGoal}
          onRequestDeleteGoal={props.onRequestDeleteGoal}
        />
      </section>

      <section ref={loansRef} className="border-t border-[var(--ger-border)] pt-8 scroll-mt-24">
        <LoansView
          loans={props.loans}
          accounts={props.accounts}
          categories={props.categories}
          currency={props.currency}
          exchangeRates={props.exchangeRates}
          language={props.language}
          onSaveLoan={props.onSaveLoan}
          onRecordLoanPayment={props.onRecordLoanPayment}
          onRequestDeleteLoan={props.onRequestDeleteLoan}
        />
      </section>
    </div>
  );
}
