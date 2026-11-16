import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Account,
  AccountType,
  BANK_COLORS,
  BANK_OPTIONS,
  BankCode,
  BusinessCategory,
  BusinessEntryType,
  BusinessExpense,
  BusinessInvoice,
  BusinessVenture,
  CURRENCIES,
  CurrencyCode,
  DEFAULT_USD_EXCHANGE_RATES,
  UserProfile,
  VentureDeleteMode,
} from '../types/finance';
import {
  deleteBusinessExpense,
  deleteVentureWithCleanup,
  saveBusinessExpense,
  saveVenture,
} from '../services/firestoreService';
import { businessEntriesToCSV } from '../utils/export';
import {
  localizeAccountType,
  localizeBankName,
  Translations,
} from '../utils/i18n';
import {
  computeDateDaysLeft,
  convertCurrency,
  formatCompactTick,
  formatCurrency,
  formatMonthLabel,
  formatNumber,
  formatNumberInput,
  formatShortDate,
  getMonthKey,
  maskAccountNumber,
  normalizeISODateToMonthDays,
  parseFormattedNumber,
  resolveExchangeRates,
  shiftMonthKey,
} from '../utils/finance';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Briefcase,
  Building,
  Building2,
  Check,
  Copy,
  DollarSign,
  Download,
  Edit2,
  ListFilter,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';

interface BusinessViewProps {
  uid: string;
  profile: UserProfile;
  accounts: Account[];
  ventures: BusinessVenture[];
  invoices?: BusinessInvoice[];
  businessExpenses: BusinessExpense[];
  onSaveAccount: (
    data: {
      name: string;
      type: AccountType;
      currency?: CurrencyCode;
      bankName?: BankCode;
      customBankName?: string;
      accountNumber?: string;
      balance: number;
    },
    existing?: Account | null
  ) => Promise<void>;
  onDeleteVentureWithCleanup?: (ventureId: string, mode: VentureDeleteMode) => Promise<void>;
  t: Translations;
  addToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

type BusinessSubTab = 'overview' | 'transactions' | 'incomes' | 'expenses' | 'ventures' | 'banks';

const INCOME_CATEGORIES: { value: BusinessCategory; labelEn: string; labelMn: string }[] = [
  { value: 'sales', labelEn: 'Product Sales', labelMn: 'Бүтээгдэхүүний борлуулалт' },
  { value: 'services', labelEn: 'Client Services', labelMn: 'Үйлчилгээний орлого' },
  { value: 'consulting', labelEn: 'Consulting & Advisory', labelMn: 'Зөвлөх үйлчилгээ' },
  { value: 'digital', labelEn: 'Digital Products & Royalties', labelMn: 'Дижитал бүтээгдэхүүн' },
  { value: 'retainer', labelEn: 'Monthly Retainer', labelMn: 'Гэрээт тогтмол орлого' },
  { value: 'other', labelEn: 'Other Revenue', labelMn: 'Бусад орлого' },
];

const EXPENSE_CATEGORIES: { value: BusinessCategory; labelEn: string; labelMn: string }[] = [
  { value: 'software', labelEn: 'Software & Cloud', labelMn: 'Програм ба Үүлэн систем' },
  { value: 'marketing', labelEn: 'Marketing & Ads', labelMn: 'Маркетинг ба Сурталчилгаа' },
  { value: 'supplies', labelEn: 'Supplies & Equipment', labelMn: 'Хангамж ба Тоног төхөөрөмж' },
  { value: 'contractors', labelEn: 'Contractors & Freelancers', labelMn: 'Гэрээт гүйцэтгэгч' },
  { value: 'other', labelEn: 'Operations & Other', labelMn: 'Үйл ажиллагаа ба Бусад' },
];

function getBusinessCategoryLabel(category: BusinessCategory, lang: 'en' | 'mn'): string {
  const found = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES].find((c) => c.value === category);
  if (!found) return category;
  return lang === 'mn' ? found.labelMn : found.labelEn;
}

export const BusinessView: React.FC<BusinessViewProps> = ({
  uid,
  profile,
  accounts,
  ventures,
  invoices = [],
  businessExpenses,
  onSaveAccount,
  onDeleteVentureWithCleanup,
  t,
  addToast,
}) => {
  const isMn = profile.language === 'mn';
  const rates = useMemo(
    () => resolveExchangeRates(profile.exchangeRates ?? DEFAULT_USD_EXCHANGE_RATES),
    [profile.exchangeRates]
  );

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.archived),
    [accounts]
  );
  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const [activeSubTab, setActiveSubTab] = useState<BusinessSubTab>('overview');
  const [selectedVentureFilter, setSelectedVentureFilter] = useState<string>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | BusinessEntryType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Venture modal state
  const [isVentureModalOpen, setIsVentureModalOpen] = useState(false);
  const [editingVenture, setEditingVenture] = useState<BusinessVenture | null>(null);
  const [vName, setVName] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vStatus, setVStatus] = useState<'active' | 'paused' | 'completed'>('active');
  const [vCurrency, setVCurrency] = useState<CurrencyCode>(profile.currency);
  const [vTarget, setVTarget] = useState('5,000');

  // Business Entry (Income / Expense) modal state
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<BusinessExpense | null>(null);
  const [entryType, setEntryType] = useState<BusinessEntryType>('income');
  const [entryVentureId, setEntryVentureId] = useState('');
  const [entryAccountId, setEntryAccountId] = useState('');
  const [entryName, setEntryName] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryCurrency, setEntryCurrency] = useState<CurrencyCode>(profile.currency);
  const [entryCategory, setEntryCategory] = useState<BusinessCategory>('sales');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().slice(0, 10));
  const [entryNotes, setEntryNotes] = useState('');

  // Mongolian Bank Account & Number modal state
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<Account | null>(null);
  const [bankAccName, setBankAccName] = useState('');
  const [bankAccType, setBankAccType] = useState<AccountType>('checking');
  const [bankAccCurrency, setBankAccCurrency] = useState<CurrencyCode>(profile.currency);
  const [bankAccCode, setBankAccCode] = useState<BankCode>('khan');
  const [bankAccCustomName, setBankAccCustomName] = useState('');
  const [bankAccNumber, setBankAccNumber] = useState('');
  const [bankAccBalance, setBankAccBalance] = useState('0');
  const [copiedAccountId, setCopiedAccountId] = useState<string | null>(null);

  const [pendingDeleteVenture, setPendingDeleteVenture] = useState<BusinessVenture | null>(null);
  const [deletingVentureBusy, setDeletingVentureBusy] = useState(false);

  const [processing, setProcessing] = useState(false);

  // Normalize all entries with resolved type ('income' | 'expense') and converted display amount
  const normalizedEntries = useMemo(() => {
    return businessExpenses
      .map((item) => {
        const resolvedType: BusinessEntryType = item.type === 'income' ? 'income' : 'expense';
        const convertedAmount = convertCurrency(
          item.amount,
          item.currency,
          profile.currency,
          rates
        );
        return {
          ...item,
          resolvedType,
          convertedAmount,
        };
      })
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
      });
  }, [businessExpenses, profile.currency, rates]);

  // Entries scoped by the top-level Venture filter
  const ventureScopedEntries = useMemo(() => {
    if (selectedVentureFilter === 'all') return normalizedEntries;
    return normalizedEntries.filter((e) => e.ventureId === selectedVentureFilter);
  }, [normalizedEntries, selectedVentureFilter]);

  const incomeEntries = useMemo(
    () => ventureScopedEntries.filter((e) => e.resolvedType === 'income'),
    [ventureScopedEntries]
  );

  const expenseEntries = useMemo(
    () => ventureScopedEntries.filter((e) => e.resolvedType === 'expense'),
    [ventureScopedEntries]
  );

  // Filtered entries for the unified Transactions tab
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ventureScopedEntries.filter((entry) => {
      if (txTypeFilter !== 'all' && entry.resolvedType !== txTypeFilter) return false;
      if (!q) return true;
      const venName = ventures.find((v) => v.id === entry.ventureId)?.name?.toLowerCase() ?? '';
      const catLabel = getBusinessCategoryLabel(entry.category, profile.language).toLowerCase();
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q) ||
        venName.includes(q) ||
        catLabel.includes(q)
      );
    });
  }, [ventureScopedEntries, txTypeFilter, searchQuery, ventures, profile.language]);

  // High-level KPIs (in display currency)
  const totalIncome = useMemo(
    () => incomeEntries.reduce((sum, e) => sum + e.convertedAmount, 0),
    [incomeEntries]
  );

  const totalExpenses = useMemo(
    () => expenseEntries.reduce((sum, e) => sum + e.convertedAmount, 0),
    [expenseEntries]
  );

  const netProfit = totalIncome - totalExpenses;
  const profitMarginPct =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 1000) / 10 : 0;

  const scopedVentures = useMemo(() => {
    if (selectedVentureFilter === 'all') return ventures;
    return ventures.filter((v) => v.id === selectedVentureFilter);
  }, [ventures, selectedVentureFilter]);

  const totalTargetRevenue = useMemo(() => {
    return scopedVentures.reduce(
      (sum, ven) =>
        sum + convertCurrency(ven.targetRevenue, ven.currency, profile.currency, rates),
      0
    );
  }, [scopedVentures, profile.currency, rates]);

  const targetProgressPct =
    totalTargetRevenue > 0
      ? Math.min(999, Math.round((totalIncome / totalTargetRevenue) * 1000) / 10)
      : 0;

  // Chart 1: Trailing 6-Month Business Cash Flow (Income vs Expenses & Net Profit)
  const monthlyCashFlowData = useMemo(() => {
    const currentMonthKey = getMonthKey(new Date());
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      months.push(shiftMonthKey(currentMonthKey, -i));
    }

    return months.map((mKey) => {
      let monthInc = 0;
      let monthExp = 0;
      for (const entry of ventureScopedEntries) {
        if (entry.date.slice(0, 7) === mKey) {
          if (entry.resolvedType === 'income') {
            monthInc += entry.convertedAmount;
          } else {
            monthExp += entry.convertedAmount;
          }
        }
      }
      const [yr, mo] = mKey.split('-');
      const shortLabel = isMn
        ? `${Number(mo)}-р сар`
        : new Date(Number(yr), Number(mo) - 1, 1).toLocaleDateString('en-US', { month: 'short' });

      return {
        monthKey: mKey,
        label: shortLabel,
        fullLabel: formatMonthLabel(mKey),
        income: Math.round(monthInc * 100) / 100,
        expense: Math.round(monthExp * 100) / 100,
        net: Math.round((monthInc - monthExp) * 100) / 100,
      };
    });
  }, [ventureScopedEntries, isMn]);

  // Chart 2: Per-Venture Performance Data
  const venturePerformanceData = useMemo(() => {
    const rows = ventures.map((ven) => {
      const venIncomes = normalizedEntries
        .filter((e) => e.ventureId === ven.id && e.resolvedType === 'income')
        .reduce((s, e) => s + e.convertedAmount, 0);
      const venExpenses = normalizedEntries
        .filter((e) => e.ventureId === ven.id && e.resolvedType === 'expense')
        .reduce((s, e) => s + e.convertedAmount, 0);
      const targetInDisplay = convertCurrency(
        ven.targetRevenue,
        ven.currency,
        profile.currency,
        rates
      );
      return {
        id: ven.id,
        name: ven.name.length > 18 ? `${ven.name.slice(0, 18)}…` : ven.name,
        fullName: ven.name,
        status: ven.status,
        income: Math.round(venIncomes * 100) / 100,
        expense: Math.round(venExpenses * 100) / 100,
        net: Math.round((venIncomes - venExpenses) * 100) / 100,
        target: Math.round(targetInDisplay * 100) / 100,
        progressPct:
          targetInDisplay > 0 ? Math.min(100, Math.round((venIncomes / targetInDisplay) * 100)) : 0,
      };
    });

    // Include unassigned ("General Business") if any entries have empty ventureId
    const unassignedInc = normalizedEntries
      .filter((e) => !e.ventureId && e.resolvedType === 'income')
      .reduce((s, e) => s + e.convertedAmount, 0);
    const unassignedExp = normalizedEntries
      .filter((e) => !e.ventureId && e.resolvedType === 'expense')
      .reduce((s, e) => s + e.convertedAmount, 0);

    if (unassignedInc > 0 || unassignedExp > 0) {
      rows.push({
        id: 'general',
        name: isMn ? 'Ерөнхий бизнес' : 'General Business',
        fullName: isMn ? 'Ерөнхий бизнес' : 'General Business',
        status: 'active',
        income: Math.round(unassignedInc * 100) / 100,
        expense: Math.round(unassignedExp * 100) / 100,
        net: Math.round((unassignedInc - unassignedExp) * 100) / 100,
        target: 0,
        progressPct: 0,
      });
    }

    return rows;
  }, [ventures, normalizedEntries, profile.currency, rates, isMn]);

  // Chart 3: Income & Expense Category Breakdowns
  const incomeCategoryBreakdown = useMemo(() => {
    const map = new Map<BusinessCategory, { amount: number; count: number }>();
    for (const entry of incomeEntries) {
      const prev = map.get(entry.category) ?? { amount: 0, count: 0 };
      map.set(entry.category, {
        amount: prev.amount + entry.convertedAmount,
        count: prev.count + 1,
      });
    }
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        label: getBusinessCategoryLabel(category, profile.language),
        amount: stats.amount,
        count: stats.count,
        pct: totalIncome > 0 ? Math.round((stats.amount / totalIncome) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [incomeEntries, totalIncome, profile.language]);

  const expenseCategoryBreakdown = useMemo(() => {
    const map = new Map<BusinessCategory, { amount: number; count: number }>();
    for (const entry of expenseEntries) {
      const prev = map.get(entry.category) ?? { amount: 0, count: 0 };
      map.set(entry.category, {
        amount: prev.amount + entry.convertedAmount,
        count: prev.count + 1,
      });
    }
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        label: getBusinessCategoryLabel(category, profile.language),
        amount: stats.amount,
        count: stats.count,
        pct: totalExpenses > 0 ? Math.round((stats.amount / totalExpenses) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenseEntries, totalExpenses, profile.language]);

  // Venture Handlers
  const openNewVenture = () => {
    setEditingVenture(null);
    setVName('');
    setVDesc('');
    setVStatus('active');
    setVCurrency(profile.currency);
    setVTarget('5,000');
    setIsVentureModalOpen(true);
  };

  const openEditVenture = (ven: BusinessVenture) => {
    setEditingVenture(ven);
    setVName(ven.name);
    setVDesc(ven.description);
    setVStatus(ven.status);
    setVCurrency(ven.currency);
    setVTarget(formatNumberInput(ven.targetRevenue));
    setIsVentureModalOpen(true);
  };

  const handleSaveVenture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim()) return;
    const parsedTarget = parseFormattedNumber(vTarget);
    setProcessing(true);
    try {
      await saveVenture(
        uid,
        {
          name: vName,
          description: vDesc,
          status: vStatus,
          currency: vCurrency,
          targetRevenue: Number.isFinite(parsedTarget) && parsedTarget >= 0 ? parsedTarget : 0,
        },
        editingVenture
      );
      addToast(
        'success',
        editingVenture
          ? isMn
            ? 'Төсөл шинэчлэгдлээ'
            : 'Venture updated'
          : isMn
            ? 'Төсөл үүслээ'
            : 'Venture created'
      );
      setIsVentureModalOpen(false);
    } catch {
      addToast('error', t.toasts.genericError);
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmDeleteVenture = async (mode: VentureDeleteMode) => {
    if (!pendingDeleteVenture) return;
    const targetId = pendingDeleteVenture.id;
    setDeletingVentureBusy(true);
    try {
      if (onDeleteVentureWithCleanup) {
        await onDeleteVentureWithCleanup(targetId, mode);
      } else {
        await deleteVentureWithCleanup(uid, targetId, mode);
        addToast(
          'success',
          mode === 'reassign' ? t.toasts.ventureReassigned : t.toasts.ventureEntriesDeleted
        );
      }
      if (selectedVentureFilter === targetId) {
        setSelectedVentureFilter('all');
      }
      setPendingDeleteVenture(null);
    } catch {
      addToast('error', t.toasts.genericError);
    } finally {
      setDeletingVentureBusy(false);
    }
  };

  const handleExportBusinessCSV = () => {
    const entriesToExport = activeSubTab === 'transactions' ? filteredTransactions : ventureScopedEntries;
    const csv = businessEntriesToCSV(entriesToExport, ventures, accounts, profile.currency);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ger-finance-business-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addToast('success', t.toasts.csvExported, t.toasts.csvExportedDesc(entriesToExport.length));
  };

  const handlePrintPnLReport = () => {
    window.print();
  };

  // Business Entry (Income / Expense) Handlers
  const openNewEntry = (type: BusinessEntryType, prefillVentureId?: string) => {
    setEditingEntry(null);
    setEntryType(type);
    const defaultVenId =
      prefillVentureId ??
      (selectedVentureFilter !== 'all' ? selectedVentureFilter : ventures[0]?.id ?? '');
    setEntryVentureId(defaultVenId);
    setEntryAccountId(activeAccounts[0]?.id ?? '');
    setEntryName('');
    setEntryAmount('');
    const matchedVen = ventures.find((v) => v.id === defaultVenId);
    setEntryCurrency(matchedVen?.currency ?? profile.currency);
    setEntryCategory(type === 'income' ? 'sales' : 'software');
    setEntryDate(new Date().toISOString().slice(0, 10));
    setEntryNotes('');
    setIsEntryModalOpen(true);
  };

  const openEditEntry = (entry: BusinessExpense) => {
    const resolvedType: BusinessEntryType = entry.type === 'income' ? 'income' : 'expense';
    setEditingEntry(entry);
    setEntryType(resolvedType);
    setEntryVentureId(entry.ventureId);
    setEntryAccountId(entry.accountId ?? '');
    setEntryName(entry.name);
    setEntryAmount(formatNumberInput(entry.amount));
    setEntryCurrency(entry.currency);
    setEntryCategory(entry.category);
    setEntryDate(entry.date);
    setEntryNotes(entry.notes);
    setIsEntryModalOpen(true);
  };

  const handleSwitchEntryModalType = (nextType: BusinessEntryType) => {
    setEntryType(nextType);
    const validForType = (nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).some(
      (c) => c.value === entryCategory
    );
    if (!validForType) {
      setEntryCategory(nextType === 'income' ? 'sales' : 'software');
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFormattedNumber(entryAmount);
    if (!entryName.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return;

    setProcessing(true);
    try {
      await saveBusinessExpense(
        uid,
        {
          ventureId: entryVentureId,
          type: entryType,
          accountId: entryAccountId,
          name: entryName,
          amount: numericAmount,
          currency: entryCurrency,
          category: entryCategory,
          date: entryDate ? normalizeISODateToMonthDays(entryDate) : new Date().toISOString().slice(0, 10),
          taxDeductible: false,
          notes: entryNotes,
        },
        editingEntry
      );
      const linkedAcc = entryAccountId ? accountMap.get(entryAccountId) : undefined;
      const balanceSyncMsg = linkedAcc
        ? isMn
          ? `${linkedAcc.name} дансны үлдэгдэл автоматаар шинэчлэгдлээ.`
          : `${linkedAcc.name} balance updated automatically.`
        : undefined;
      addToast(
        'success',
        editingEntry
          ? isMn
            ? 'Бүртгэл шинэчлэгдлээ'
            : 'Business transaction updated'
          : entryType === 'income'
            ? isMn
              ? 'Бизнес орлого бүртгэгдлээ'
              : 'Business income recorded'
            : isMn
              ? 'Бизнес зардал бүртгэгдлээ'
              : 'Business expense recorded',
        balanceSyncMsg
      );
      setIsEntryModalOpen(false);
    } catch {
      addToast('error', t.toasts.genericError);
    } finally {
      setProcessing(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    const targetEntry = businessExpenses.find((b) => b.id === id);
    const linkedAcc = targetEntry?.accountId ? accountMap.get(targetEntry.accountId) : undefined;
    try {
      await deleteBusinessExpense(uid, id);
      addToast(
        'success',
        isMn ? 'Бүртгэл устгагдлаа' : 'Entry deleted',
        linkedAcc
          ? isMn
            ? `${linkedAcc.name} дансны үлдэгдэл буцаан сэргээгдлээ.`
            : `${linkedAcc.name} balance restored.`
          : undefined
      );
    } catch {
      addToast('error', t.toasts.genericError);
    }
  };

  const openNewBankAccountModal = () => {
    setEditingBankAccount(null);
    setBankAccName('');
    setBankAccType('checking');
    setBankAccCurrency(profile.currency);
    setBankAccCode('khan');
    setBankAccCustomName('');
    setBankAccNumber('');
    setBankAccBalance('0');
    setBankModalOpen(true);
  };

  const openEditBankAccountModal = (acc: Account) => {
    setEditingBankAccount(acc);
    setBankAccName(acc.name);
    setBankAccType(acc.type);
    setBankAccCurrency(acc.currency ?? profile.currency);
    setBankAccCode(acc.bankName && acc.bankName !== 'none' ? acc.bankName : 'khan');
    setBankAccCustomName(acc.customBankName ?? '');
    setBankAccNumber(acc.accountNumber ?? '');
    setBankAccBalance(formatNumberInput(acc.balance, { allowNegative: true }));
    setBankModalOpen(true);
  };

  const handleSaveBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccName.trim()) return;
    const parsedBal = parseFormattedNumber(bankAccBalance);
    setProcessing(true);
    try {
      await onSaveAccount(
        {
          name: bankAccName.trim(),
          type: bankAccType,
          currency: bankAccCurrency,
          bankName: bankAccCode,
          customBankName: bankAccCode === 'other' ? bankAccCustomName.trim() : '',
          accountNumber: bankAccNumber.trim(),
          balance: Number.isFinite(parsedBal) ? parsedBal : 0,
        },
        editingBankAccount
      );
      setBankModalOpen(false);
      setEditingBankAccount(null);
    } catch {
      addToast('error', t.toasts.genericError);
    } finally {
      setProcessing(false);
    }
  };

  const handleCopyAccountNumber = async (accountId: string, accountNumber: string) => {
    const clean = accountNumber.trim();
    if (!clean) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clean);
      }
      setCopiedAccountId(accountId);
      addToast('info', t.accounts.accountNumberCopied, clean);
      window.setTimeout(() => {
        setCopiedAccountId((prev) => (prev === accountId ? null : prev));
      }, 1800);
    } catch {
      setCopiedAccountId(accountId);
    }
  };

  const renderAccountBadge = (accountId?: string) => {
    if (!accountId) return null;
    const acc = accountMap.get(accountId);
    if (!acc) return null;
    const bankCode: BankCode = acc.bankName ?? 'none';
    const bankLabel = localizeBankName(bankCode, profile.language, acc.customBankName);
    const dotColor = BANK_COLORS[bankCode] ?? BANK_COLORS.none;
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ger-ink-secondary)]">
        <span
          className="h-2 w-2 rounded-xs shrink-0"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
        <span className="truncate max-w-[160px]">
          {bankLabel ? `${bankLabel} · ${acc.name}` : acc.name}
        </span>
        {acc.accountNumber?.trim() ? (
          <span className="font-mono text-[11px] text-[var(--ger-muted)]">
            ({acc.accountNumber.trim()})
          </span>
        ) : null}
      </span>
    );
  };

  const renderBankDirectorySection = () => (
    <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-4 w-4 text-[var(--ger-accent)] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[var(--ger-ink)]">
              {t.accounts.bankDirectoryTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ger-muted)]">
              {t.accounts.bankDirectoryCount(activeAccounts.length)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewBankAccountModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-1.5 text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.accounts.addBankAccountBtn}</span>
        </button>
      </div>

      {/* Mongolian Bank Chips Reference */}
      <div className="flex flex-wrap items-center gap-1.5">
        {BANK_OPTIONS.map((bank) => (
          <span
            key={bank.code}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-2 py-1 text-[11px] text-[var(--ger-muted)]"
          >
            <span
              className="h-2 w-2 rounded-xs shrink-0"
              style={{ backgroundColor: bank.color }}
              aria-hidden="true"
            />
            <span>{isMn ? bank.nameMn : bank.nameEn}</span>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {activeAccounts.map((acc) => {
          const bankCode: BankCode = acc.bankName ?? 'none';
          const bankLabel = localizeBankName(bankCode, profile.language, acc.customBankName);
          const bankDotColor = BANK_COLORS[bankCode] ?? BANK_COLORS.none;
          const hasNum = Boolean(acc.accountNumber?.trim());
          const isCopied = copiedAccountId === acc.id;
          const accCur = acc.currency ?? profile.currency;

          return (
            <div
              key={acc.id}
              className="flex flex-col justify-between gap-2.5 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 px-3.5 py-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: bankDotColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-[var(--ger-ink)]">
                      {bankLabel || t.accounts.noBankOption}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--ger-muted)]">
                    {acc.name} · {localizeAccountType(acc.type, profile.language)} ·{' '}
                    <span className="font-num tabular-nums text-[var(--ger-ink-secondary)]">
                      {formatCurrency(acc.balance, accCur)}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openEditBankAccountModal(acc)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors shrink-0 cursor-pointer"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  <span>{tAllEditLabel}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--ger-border)]/70 pt-2">
                {hasNum ? (
                  <>
                    <span className="font-mono text-xs font-medium tracking-wide text-[var(--ger-ink)] select-all">
                      {acc.accountNumber}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyAccountNumber(acc.id, acc.accountNumber ?? '')
                      }
                      aria-label={t.accounts.copyAccountNumber}
                      title={t.accounts.copyAccountNumber}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--ger-border)] bg-[var(--ger-surface)] px-2 py-1 text-[11px] font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <Check
                          className="h-3 w-3 text-[var(--ger-positive)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {isCopied
                          ? isMn
                            ? 'Хуулсан'
                            : 'Copied'
                          : isMn
                            ? 'Хуулах'
                            : 'Copy'}
                      </span>
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] text-[var(--ger-subtle)]">
                      {t.accounts.noAccountNumberSet}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditBankAccountModal(acc)}
                      className="text-[11px] font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors shrink-0 cursor-pointer"
                    >
                      {t.accounts.setBankAndNumberBtn}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const tAllEditLabel = t.transactions.editBtn;

  const activeCategoryOptions =
    entryType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const selectedVentureLabel =
    selectedVentureFilter === 'all'
      ? isMn
        ? 'Бүх төслүүд'
        : 'All Ventures'
      : ventures.find((v) => v.id === selectedVentureFilter)?.name ??
        (isMn ? 'Ерөнхий бизнес' : 'General Business');

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Primary Actions */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--ger-ink)] flex items-center gap-2.5">
            <Briefcase className="w-6 h-6 text-[var(--ger-ink)]" />
            {t.business.title}
          </h1>
          <p className="text-sm text-[var(--ger-muted)] mt-1">{t.business.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Venture Scope Filter */}
          {ventures.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-[var(--ger-surface)] border border-[var(--ger-border)] px-3 py-2 text-xs text-[var(--ger-ink-secondary)]">
              <ListFilter className="w-3.5 h-3.5 text-[var(--ger-muted)] shrink-0" />
              <select
                value={selectedVentureFilter}
                onChange={(e) => setSelectedVentureFilter(e.target.value)}
                className="bg-transparent text-[var(--ger-ink)] focus:outline-none text-xs font-medium cursor-pointer"
                aria-label="Filter by venture"
              >
                <option value="all" className="bg-[var(--ger-surface)] text-[var(--ger-ink)]">
                  {isMn ? 'Бүх төслүүд' : 'All Ventures'}
                </option>
                {ventures.map((v) => (
                  <option
                    key={v.id}
                    value={v.id}
                    className="bg-[var(--ger-surface)] text-[var(--ger-ink)]"
                  >
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={() => openNewEntry('income')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isMn ? 'Орлого нэмэх' : 'Add Income'}
          </button>

          <button
            onClick={() => openNewEntry('expense')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ger-surface)] border border-[var(--ger-border-strong)] px-4 py-2.5 text-xs font-semibold text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {isMn ? 'Зардал нэмэх' : 'Add Expense'}
          </button>

          <button
            onClick={openNewVenture}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ger-surface)] border border-[var(--ger-border)] px-3.5 py-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Building className="w-3.5 h-3.5" />
            {t.business.newVentureBtn}
          </button>

          <button
            type="button"
            onClick={handleExportBusinessCSV}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ger-surface)] border border-[var(--ger-border)] px-3 py-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPnLReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ger-surface)] border border-[var(--ger-border)] px-3 py-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isMn ? 'P&L Тайлан' : 'P&L Report'}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (Matching DashboardView styling) */}
      <section className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--ger-muted)]">
            <span>{isMn ? 'Нийт бизнес орлого' : 'Total Business Income'}</span>
            <ArrowUpRight className="w-4 h-4 text-[var(--ger-accent)]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-accent)] font-num tabular-nums tracking-tight">
            +{formatCurrency(totalIncome, profile.currency)}
          </p>
          <p className="mt-2 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {formatNumber(incomeEntries.length)} {isMn ? 'орлогын гүйлгээ' : 'income entries logged'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--ger-muted)]">
            <span>{isMn ? 'Үйл ажиллагааны зардал' : 'Operating Expenses'}</span>
            <ArrowDownRight className="w-4 h-4 text-[var(--ger-negative)]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-negative)] font-num tabular-nums tracking-tight">
            -{formatCurrency(totalExpenses, profile.currency)}
          </p>
          <p className="mt-2 text-xs text-[var(--ger-muted)] font-num tabular-nums">
            {formatNumber(expenseEntries.length)} {isMn ? 'зардлын гүйлгээ' : 'expense entries logged'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--ger-muted)]">
            <span>{isMn ? 'Цэвэр ашиг' : 'Net Business Profit'}</span>
            <TrendingUp className="w-4 h-4 text-[var(--ger-positive)]" />
          </div>
          <p
            className={`mt-2 text-2xl font-semibold font-num tabular-nums tracking-tight ${
              netProfit >= 0 ? 'text-[var(--ger-positive)]' : 'text-[var(--ger-negative)]'
            }`}
          >
            {netProfit >= 0 ? '+' : '-'}
            {formatCurrency(Math.abs(netProfit), profile.currency)}
          </p>
          <p className="mt-2 text-xs text-[var(--ger-muted)]">
            {totalIncome > 0
              ? isMn
                ? `Ашгийн хувь: ${profitMarginPct}%`
                : `${profitMarginPct}% profit margin`
              : isMn
                ? 'Орлого бүртгэж ашгийн хувиа тооцоолно уу'
                : 'Log income to calculate margin'}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--ger-muted)]">
            <span>{isMn ? 'Зорьсон орлогын биелэлт' : 'Revenue Goal Progress'}</span>
            <BarChart3 className="w-4 h-4 text-[var(--ger-muted)]" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-[var(--ger-ink)] font-num tabular-nums tracking-tight">
            {totalTargetRevenue > 0 ? `${targetProgressPct}%` : '—'}
          </p>
          <p className="mt-2 text-xs text-[var(--ger-muted)] truncate">
            {totalTargetRevenue > 0
              ? isMn
                ? `Зорилт: ${formatCurrency(totalTargetRevenue, profile.currency)}`
                : `Target: ${formatCurrency(totalTargetRevenue, profile.currency)}`
              : isMn
                ? 'Төсөл үүсгэж зорилтот орлогоо тавина уу'
                : 'Set a venture target to track goal'}
          </p>
        </div>
      </section>

      {/* Sub-Navigation Tabs */}
      <div className="no-print flex overflow-x-auto border-b border-[var(--ger-border)] gap-6">
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'overview'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {isMn ? 'Тойм ба График' : 'Overview & Graphs'}
        </button>

        <button
          onClick={() => setActiveSubTab('transactions')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'transactions'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {isMn ? 'Бүх гүйлгээ' : 'Transactions'} ({formatNumber(ventureScopedEntries.length)})
        </button>

        <button
          onClick={() => setActiveSubTab('incomes')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'incomes'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {isMn ? 'Орлого' : 'Incomes'} ({formatNumber(incomeEntries.length)})
        </button>

        <button
          onClick={() => setActiveSubTab('expenses')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'expenses'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {isMn ? 'Зардал' : 'Expenses'} ({formatNumber(expenseEntries.length)})
        </button>

        <button
          onClick={() => setActiveSubTab('ventures')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'ventures'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {t.business.tabVentures} ({formatNumber(ventures.length)})
        </button>

        <button
          onClick={() => setActiveSubTab('banks')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'banks'
              ? 'border-[var(--ger-ink)] text-[var(--ger-ink)]'
              : 'border-transparent text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
          }`}
        >
          {t.accounts.bankDirectoryTitle} ({formatNumber(activeAccounts.length)})
        </button>
      </div>

      {/* TAB 1: OVERVIEW & GRAPHS */}
      {activeSubTab === 'overview' && (
        <div className="no-print space-y-6">
          {/* Row 1: 6-Month Cash Flow Chart + Venture Performance Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 6-Month Business Cash Flow BarChart */}
            <div className="lg:col-span-7 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-5 flex flex-col justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                    {isMn
                      ? 'Бизнесийн мөнгөн урсгал (Сүүлийн 6 сар)'
                      : 'Monthly Business Cash Flow (6 Months)'}
                  </h2>
                  <p className="text-xs text-[var(--ger-muted)] mt-0.5">
                    {isMn
                      ? 'Сарын орлого ба зардлын харьцуулалт'
                      : 'Monthly business income vs. operating expenses'}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[var(--ger-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[var(--ger-accent)]" />
                    {isMn ? 'Орлого' : 'Income'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-[var(--ger-negative)]/85" />
                    {isMn ? 'Зардал' : 'Expenses'}
                  </span>
                </div>
              </div>

              <div className="h-60 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
                  <BarChart
                    data={monthlyCashFlowData}
                    margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
                    barGap={6}
                    barCategoryGap="24%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 4"
                      stroke="var(--ger-border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={{ stroke: 'var(--ger-border)' }}
                      tick={{ fill: 'var(--ger-muted)', fontSize: 11 }}
                      dy={6}
                    />
                    <YAxis
                      width={68}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatCompactTick}
                      tick={{
                        fill: 'var(--ger-muted)',
                        fontSize: 10,
                        fontFamily: 'var(--font-mono)',
                      }}
                    />
                    <Tooltip
                      cursor={{ fill: 'var(--ger-hover)', opacity: 0.45 }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const row = payload[0].payload as (typeof monthlyCashFlowData)[number];
                        return (
                          <div className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-surface)] px-3.5 py-2.5 text-xs shadow-md">
                            <p className="font-semibold text-[var(--ger-ink)] mb-1.5">
                              {row.fullLabel}
                            </p>
                            <div className="space-y-1 font-num tabular-nums">
                              <div className="flex items-center justify-between gap-6">
                                <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
                                  <span className="h-2 w-2 rounded-xs bg-[var(--ger-accent)]" />
                                  <span>{isMn ? 'Орлого' : 'Income'}</span>
                                </span>
                                <span className="font-medium text-[var(--ger-accent)]">
                                  +{formatCurrency(row.income, profile.currency)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-6">
                                <span className="inline-flex items-center gap-1.5 text-[var(--ger-muted)]">
                                  <span className="h-2 w-2 rounded-xs bg-[var(--ger-negative)]" />
                                  <span>{isMn ? 'Зардал' : 'Expenses'}</span>
                                </span>
                                <span className="font-medium text-[var(--ger-negative)]">
                                  -{formatCurrency(row.expense, profile.currency)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-6 border-t border-[var(--ger-border)] pt-1 mt-1">
                                <span className="text-[var(--ger-muted)]">
                                  {isMn ? 'Цэвэр ашиг' : 'Net Profit'}
                                </span>
                                <span
                                  className={
                                    row.net >= 0
                                      ? 'font-semibold text-[var(--ger-positive)]'
                                      : 'font-semibold text-[var(--ger-negative)]'
                                  }
                                >
                                  {row.net >= 0 ? '+' : '-'}
                                  {formatCurrency(Math.abs(row.net), profile.currency)}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="income"
                      fill="var(--ger-accent)"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="expense"
                      fill="var(--ger-negative)"
                      fillOpacity={0.88}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Monthly Net Summary Strip */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-3 border-t border-[var(--ger-border)]">
                {monthlyCashFlowData.map((m) => (
                  <div
                    key={m.monthKey}
                    className="rounded-lg p-2 bg-[var(--ger-recessed)] border border-[var(--ger-border)]"
                  >
                    <div className="text-[11px] text-[var(--ger-muted)]">{m.label}</div>
                    <div
                      className={`text-xs font-semibold font-num tabular-nums mt-0.5 truncate ${
                        m.net > 0
                          ? 'text-[var(--ger-positive)]'
                          : m.net < 0
                            ? 'text-[var(--ger-negative)]'
                            : 'text-[var(--ger-muted)]'
                      }`}
                    >
                      {m.net > 0 ? '+' : m.net < 0 ? '-' : ''}
                      {formatCurrency(Math.abs(m.net), profile.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Venture Performance & Revenue Target Progress */}
            <div className="lg:col-span-5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                      {isMn ? 'Төслүүдийн гүйцэтгэл' : 'Venture Performance'}
                    </h2>
                    <p className="text-xs text-[var(--ger-muted)] mt-0.5">
                      {isMn
                        ? 'Төсөл бүрийн орлого, зардал ба зорилтын биелэлт'
                        : 'Income, expenses, and target progress by venture'}
                    </p>
                  </div>
                  <button
                    onClick={openNewVenture}
                    className="text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors cursor-pointer"
                  >
                    + {t.business.newVentureBtn}
                  </button>
                </div>

                {venturePerformanceData.length === 0 ? (
                  <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 p-6 text-center space-y-3">
                    <p className="text-xs text-[var(--ger-muted)]">
                      {isMn
                        ? 'Төсөл эсвэл гүйлгээ нэмж гүйцэтгэлийн графикийг харна уу.'
                        : 'Add a business venture or transaction to visualize performance.'}
                    </p>
                    <button
                      onClick={openNewVenture}
                      className="rounded-lg bg-[var(--ger-btn-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
                    >
                      {t.business.createFirstVenture}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                    {venturePerformanceData.map((vp) => (
                      <div
                        key={vp.id}
                        className="rounded-lg p-3.5 bg-[var(--ger-recessed)] border border-[var(--ger-border)] space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--ger-ink)] truncate">
                            {vp.fullName}
                          </span>
                          <span
                            className={`text-xs font-semibold font-num tabular-nums ${
                              vp.net >= 0
                                ? 'text-[var(--ger-positive)]'
                                : 'text-[var(--ger-negative)]'
                            }`}
                          >
                            {isMn ? 'Цэвэр: ' : 'Net: '}
                            {vp.net >= 0 ? '+' : '-'}
                            {formatCurrency(Math.abs(vp.net), profile.currency)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="flex justify-between text-[var(--ger-muted)]">
                            <span>{isMn ? 'Орлого:' : 'Income:'}</span>
                            <span className="text-[var(--ger-accent)] font-medium font-num tabular-nums">
                              +{formatCurrency(vp.income, profile.currency)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[var(--ger-muted)]">
                            <span>{isMn ? 'Зардал:' : 'Expenses:'}</span>
                            <span className="text-[var(--ger-negative)] font-medium font-num tabular-nums">
                              -{formatCurrency(vp.expense, profile.currency)}
                            </span>
                          </div>
                        </div>

                        {vp.target > 0 && (
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-[11px] text-[var(--ger-muted)]">
                              <span>
                                {isMn ? 'Орлогын зорилт' : 'Revenue Target'}:{' '}
                                {formatCurrency(vp.target, profile.currency)}
                              </span>
                              <span className="text-[var(--ger-ink)] font-medium font-num tabular-nums">
                                {vp.progressPct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[var(--ger-progress)] transition-all duration-300"
                                style={{ width: `${Math.min(100, vp.progressPct)}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Net Profit Margin Visual Bar */}
              <div className="pt-4 border-t border-[var(--ger-border)] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--ger-muted)]">
                    {isMn ? 'Орлого ба Зардлын харьцаа' : 'Income vs. Expense Ratio'}
                  </span>
                  <span className="text-[var(--ger-ink)] font-semibold font-num tabular-nums">
                    {totalIncome + totalExpenses > 0
                      ? `${Math.round((totalIncome / (totalIncome + totalExpenses)) * 100)}% / ${Math.round((totalExpenses / (totalIncome + totalExpenses)) * 100)}%`
                      : '0% / 0%'}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[var(--ger-track)] flex overflow-hidden">
                  {totalIncome + totalExpenses > 0 && (
                    <>
                      <div
                        className="h-full bg-[var(--ger-accent)]"
                        style={{
                          width: `${(totalIncome / (totalIncome + totalExpenses)) * 100}%`,
                        }}
                        title="Income"
                      />
                      <div
                        className="h-full bg-[var(--ger-negative)]/85"
                        style={{
                          width: `${(totalExpenses / (totalIncome + totalExpenses)) * 100}%`,
                        }}
                        title="Expenses"
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Income Sources Breakdown & Expense Categories Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Income Sources Visual Breakdown */}
            <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                    {isMn ? 'Орлогын эх үүсвэрийн бүтэц' : 'Income by Revenue Source'}
                  </h2>
                  <p className="text-xs text-[var(--ger-muted)] mt-0.5">
                    {isMn
                      ? 'Бизнесийн орлогын ангиллын задаргаа'
                      : 'Distribution of business income across sources'}
                  </p>
                </div>
                <button
                  onClick={() => openNewEntry('income')}
                  className="text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors cursor-pointer"
                >
                  + {isMn ? 'Орлого нэмэх' : 'Add Income'}
                </button>
              </div>

              {incomeCategoryBreakdown.length === 0 ? (
                <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 text-center text-xs text-[var(--ger-muted)]">
                  {isMn
                    ? 'Орлогын задаргааг харахын тулд бизнесийн орлого нэмнэ үү.'
                    : 'No business income logged yet. Click "+ Add Income" to record revenue.'}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {incomeCategoryBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ger-ink)] font-medium">
                          {item.label}{' '}
                          <span className="text-[var(--ger-muted)]">({item.count})</span>
                        </span>
                        <span className="text-[var(--ger-ink)] font-semibold font-num tabular-nums">
                          {formatCurrency(item.amount, profile.currency)}{' '}
                          <span className="text-[var(--ger-muted)] font-normal">
                            ({item.pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--ger-accent)]"
                          style={{ width: `${Math.max(2, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expense Categories Visual Breakdown */}
            <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                    {isMn ? 'Үйл ажиллагааны зардлын бүтэц' : 'Expenses by Cost Category'}
                  </h2>
                  <p className="text-xs text-[var(--ger-muted)] mt-0.5">
                    {isMn
                      ? 'Бизнесийн зардлын ангиллын задаргаа'
                      : 'Distribution of operating expenses across categories'}
                  </p>
                </div>
                <button
                  onClick={() => openNewEntry('expense')}
                  className="text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors cursor-pointer"
                >
                  + {isMn ? 'Зардал нэмэх' : 'Add Expense'}
                </button>
              </div>

              {expenseCategoryBreakdown.length === 0 ? (
                <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60 px-4 text-center text-xs text-[var(--ger-muted)]">
                  {isMn
                    ? 'Зардлын задаргааг харахын тулд бизнесийн зардал нэмнэ үү.'
                    : 'No operating expenses logged yet. Click "+ Add Expense" to record costs.'}
                </div>
              ) : (
                <div className="space-y-3.5">
                  {expenseCategoryBreakdown.map((item) => (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ger-ink)] font-medium">
                          {item.label}{' '}
                          <span className="text-[var(--ger-muted)]">({item.count})</span>
                        </span>
                        <span className="text-[var(--ger-ink)] font-semibold font-num tabular-nums">
                          {formatCurrency(item.amount, profile.currency)}{' '}
                          <span className="text-[var(--ger-muted)] font-normal">
                            ({item.pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--ger-negative)]/85"
                          style={{ width: `${Math.max(2, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 3: Recent Business Transactions Preview */}
          <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--ger-ink)]">
                  {isMn ? 'Сүүлийн бизнес гүйлгээнүүд' : 'Recent Business Transactions'}
                </h2>
                <p className="text-xs text-[var(--ger-muted)] mt-0.5">
                  {isMn
                    ? 'Сүүлд бүртгэгдсэн орлого болон зардлууд'
                    : 'Latest logged business income and expense transactions'}
                </p>
              </div>
              {ventureScopedEntries.length > 0 && (
                <button
                  onClick={() => setActiveSubTab('transactions')}
                  className="text-xs font-medium text-[var(--ger-accent)] hover:text-[var(--ger-accent-hover)] transition-colors cursor-pointer"
                >
                  {isMn ? 'Бүх гүйлгээг харах' : 'View All Transactions'}
                </button>
              )}
            </div>

            {ventureScopedEntries.length === 0 ? (
              <div className="py-10 text-center space-y-3 rounded-lg border border-dashed border-[var(--ger-border)] bg-[var(--ger-recessed)]/60">
                <p className="text-sm text-[var(--ger-muted)]">
                  {isMn
                    ? 'Бизнесийн орлого эсвэл зардал бүртгэгдээгүй байна.'
                    : 'No business transactions recorded yet.'}
                </p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    onClick={() => openNewEntry('income')}
                    className="rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
                  >
                    + {isMn ? 'Орлого нэмэх' : 'Add Income'}
                  </button>
                  <button
                    onClick={() => openNewEntry('expense')}
                    className="rounded-lg border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] px-4 py-2 text-xs font-semibold text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
                  >
                    + {isMn ? 'Зардал нэмэх' : 'Add Expense'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--ger-border)] text-xs text-[var(--ger-muted)]">
                      <th className="py-3 px-4 font-medium">{isMn ? 'Огноо' : 'Date'}</th>
                      <th className="py-3 px-4 font-medium">
                        {isMn ? 'Гүйлгээний нэр' : 'Transaction'}
                      </th>
                      <th className="py-3 px-4 font-medium">{isMn ? 'Төрөл' : 'Type'}</th>
                      <th className="py-3 px-4 font-medium">{isMn ? 'Төсөл' : 'Venture'}</th>
                      <th className="py-3 px-4 font-medium">{isMn ? 'Ангилал' : 'Category'}</th>
                      <th className="py-3 px-4 text-right font-medium">
                        {isMn ? 'Дүн' : 'Amount'}
                      </th>
                      <th className="py-3 px-4 text-center font-medium">
                        {isMn ? 'Үйлдэл' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ger-border)] text-sm">
                    {ventureScopedEntries.slice(0, 6).map((entry) => {
                      const ven = ventures.find((v) => v.id === entry.ventureId);
                      const isInc = entry.resolvedType === 'income';
                      return (
                        <tr
                          key={entry.id}
                          className="hover:bg-[var(--ger-hover)]/50 transition-colors"
                        >
                          <td className="py-3 px-4 text-[var(--ger-muted)] text-xs font-num tabular-nums">
                            {formatShortDate(entry.date)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-[var(--ger-ink)]">{entry.name}</div>
                            {entry.notes && (
                              <div className="text-xs text-[var(--ger-muted)] truncate max-w-xs">
                                {entry.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span
                              className={
                                isInc
                                  ? 'text-[var(--ger-accent)] font-semibold'
                                  : 'text-[var(--ger-negative)] font-medium'
                              }
                            >
                              {isInc
                                ? isMn
                                  ? 'Орлого'
                                  : 'Income'
                                : isMn
                                  ? 'Зардал'
                                  : 'Expense'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[var(--ger-ink-secondary)] text-xs">
                            <div>{ven?.name ?? (isMn ? 'Ерөнхий бизнес' : 'General Business')}</div>
                            {entry.accountId ? (
                              <div className="mt-0.5">{renderAccountBadge(entry.accountId)}</div>
                            ) : null}
                          </td>
                          <td className="py-3 px-4 text-[var(--ger-muted)] text-xs">
                            {getBusinessCategoryLabel(entry.category, profile.language)}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-semibold font-num tabular-nums ${
                              isInc ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-negative)]'
                            }`}
                          >
                            {isInc ? '+' : '-'}
                            {formatCurrency(entry.amount, entry.currency)}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => openEditEntry(entry)}
                                className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                                title={isMn ? 'Засах' : 'Edit'}
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteEntry(entry.id)}
                                className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] cursor-pointer"
                                title={isMn ? 'Устгах' : 'Delete'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Row 4: Mongolian Bank Accounts & Numbers Directory */}
          {renderBankDirectorySection()}
        </div>
      )}

      {/* TAB 2: UNIFIED BUSINESS TRANSACTIONS LEDGER */}
      {activeSubTab === 'transactions' && (
        <div className="no-print space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--ger-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isMn
                    ? 'Орлого, зардал, төсөл эсвэл тэмдэглэлээр хайх...'
                    : 'Search business incomes, expenses, ventures, or notes...'
                }
                className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] pl-9 pr-3 py-2 text-xs text-[var(--ger-ink)] placeholder-[var(--ger-muted)] focus:outline-none focus:border-[var(--ger-accent)]"
              />
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] p-1">
              {(['all', 'income', 'expense'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setTxTypeFilter(mode)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    txTypeFilter === mode
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  {mode === 'all'
                    ? isMn
                      ? 'Бүгд'
                      : 'All'
                    : mode === 'income'
                      ? isMn
                        ? 'Орлого'
                        : 'Incomes'
                      : isMn
                        ? 'Зардал'
                        : 'Expenses'}
                </button>
              ))}
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="p-12 text-center rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] space-y-4">
              <div className="w-12 h-12 mx-auto rounded-lg bg-[var(--ger-recessed)] flex items-center justify-center text-[var(--ger-ink)]">
                <DollarSign className="w-6 h-6" />
              </div>
              <h3 className="text-base font-medium text-[var(--ger-ink)]">
                {isMn ? 'Бизнес гүйлгээ олдсонгүй' : 'No business transactions found'}
              </h3>
              <p className="text-sm text-[var(--ger-muted)] max-w-md mx-auto">
                {isMn
                  ? 'Бизнесийн орлого болон зардлаа бүртгэж мөнгөн урсгалаа хянаарай.'
                  : 'Record your business income and operating expenses to track your cash flow.'}
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => openNewEntry('income')}
                  className="rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
                >
                  + {isMn ? 'Орлого нэмэх' : 'Add Income'}
                </button>
                <button
                  onClick={() => openNewEntry('expense')}
                  className="rounded-lg border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] px-4 py-2 text-xs font-semibold text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
                >
                  + {isMn ? 'Зардал нэмэх' : 'Add Expense'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ger-border)] text-xs text-[var(--ger-muted)]">
                    <th className="p-4 font-medium">{isMn ? 'Огноо' : 'Date'}</th>
                    <th className="p-4 font-medium">
                      {isMn ? 'Гүйлгээ ба Тэмдэглэл' : 'Description & Notes'}
                    </th>
                    <th className="p-4 font-medium">{isMn ? 'Төрөл' : 'Type'}</th>
                    <th className="p-4 font-medium">{isMn ? 'Төсөл' : 'Venture'}</th>
                    <th className="p-4 font-medium">{isMn ? 'Ангилал' : 'Category'}</th>
                    <th className="p-4 text-right font-medium">{isMn ? 'Дүн' : 'Amount'}</th>
                    <th className="p-4 text-center font-medium">{isMn ? 'Үйлдэл' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ger-border)] text-sm">
                  {filteredTransactions.map((entry) => {
                    const ven = ventures.find((v) => v.id === entry.ventureId);
                    const isInc = entry.resolvedType === 'income';
                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-[var(--ger-hover)]/50 transition-colors"
                      >
                        <td className="p-4 text-[var(--ger-muted)] text-xs font-num tabular-nums">
                          {formatShortDate(entry.date)}
                        </td>
                        <td className="p-4">
                          <div className="font-medium text-[var(--ger-ink)]">{entry.name}</div>
                          {entry.notes && (
                            <div className="text-xs text-[var(--ger-muted)] mt-0.5">
                              {entry.notes}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-xs">
                          <span
                            className={
                              isInc
                                ? 'text-[var(--ger-accent)] font-semibold'
                                : 'text-[var(--ger-negative)] font-medium'
                            }
                          >
                            {isInc
                              ? isMn
                                ? 'Орлого'
                                : 'Income'
                              : isMn
                                ? 'Зардал'
                                : 'Expense'}
                          </span>
                        </td>
                        <td className="p-4 text-[var(--ger-ink-secondary)] text-xs">
                          <div>{ven?.name ?? (isMn ? 'Ерөнхий бизнес' : 'General Business')}</div>
                          {entry.accountId ? (
                            <div className="mt-0.5">{renderAccountBadge(entry.accountId)}</div>
                          ) : null}
                        </td>
                        <td className="p-4 text-[var(--ger-muted)] text-xs">
                          {getBusinessCategoryLabel(entry.category, profile.language)}
                        </td>
                        <td
                          className={`p-4 text-right font-semibold font-num tabular-nums ${
                            isInc ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-negative)]'
                          }`}
                        >
                          {isInc ? '+' : '-'}
                          {formatCurrency(entry.amount, entry.currency)}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditEntry(entry)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                              title={isMn ? 'Засах' : 'Edit'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEntry(entry.id)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] cursor-pointer"
                              title={isMn ? 'Устгах' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUSINESS INCOMES */}
      {activeSubTab === 'incomes' && (
        <div className="no-print space-y-4">
          {incomeEntries.length === 0 ? (
            <div className="p-12 text-center rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] space-y-4">
              <div className="w-12 h-12 mx-auto rounded-lg bg-[var(--ger-recessed)] flex items-center justify-center text-[var(--ger-ink)]">
                <TrendingUp className="w-6 h-6" />
              </div>
              <h3 className="text-base font-medium text-[var(--ger-ink)]">
                {isMn ? 'Бизнесийн орлого бүртгэгдээгүй байна' : 'No business income logged yet'}
              </h3>
              <p className="text-sm text-[var(--ger-muted)] max-w-md mx-auto">
                {isMn
                  ? 'Борлуулалт, үйлчилгээ, зөвлөх ажил болон бусад бизнесийн орлогоо энд бүртгэнэ үү.'
                  : 'Track product sales, client services, retainers, consulting, and other side hustle revenue.'}
              </p>
              <button
                onClick={() => openNewEntry('income')}
                className="rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-sm font-medium text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
              >
                + {isMn ? 'Анхны орлого нэмэх' : 'Add Business Income'}
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ger-border)] text-xs text-[var(--ger-muted)]">
                    <th className="p-4 font-medium">{isMn ? 'Огноо' : 'Date'}</th>
                    <th className="p-4 font-medium">
                      {isMn ? 'Орлогын эх үүсвэр / Нэр' : 'Income Source / Description'}
                    </th>
                    <th className="p-4 font-medium">{isMn ? 'Төсөл' : 'Venture'}</th>
                    <th className="p-4 font-medium">{isMn ? 'Ангилал' : 'Category'}</th>
                    <th className="p-4 text-right font-medium">{isMn ? 'Дүн' : 'Amount'}</th>
                    <th className="p-4 text-center font-medium">{isMn ? 'Үйлдэл' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ger-border)] text-sm">
                  {incomeEntries.map((inc) => {
                    const ven = ventures.find((v) => v.id === inc.ventureId);
                    return (
                      <tr
                        key={inc.id}
                        className="hover:bg-[var(--ger-hover)]/50 transition-colors"
                      >
                        <td className="p-4 text-[var(--ger-muted)] text-xs font-num tabular-nums">
                          {formatShortDate(inc.date)}
                        </td>
                        <td className="p-4">
                          <div className="font-medium text-[var(--ger-ink)]">{inc.name}</div>
                          {inc.notes && (
                            <div className="text-xs text-[var(--ger-muted)] mt-0.5">
                              {inc.notes}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-[var(--ger-ink-secondary)] text-xs">
                          <div>{ven?.name ?? (isMn ? 'Ерөнхий бизнес' : 'General Business')}</div>
                          {inc.accountId ? (
                            <div className="mt-0.5">{renderAccountBadge(inc.accountId)}</div>
                          ) : null}
                        </td>
                        <td className="p-4 text-[var(--ger-muted)] text-xs">
                          {getBusinessCategoryLabel(inc.category, profile.language)}
                        </td>
                        <td className="p-4 text-right font-semibold text-[var(--ger-accent)] font-num tabular-nums">
                          +{formatCurrency(inc.amount, inc.currency)}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditEntry(inc)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                              title={isMn ? 'Засах' : 'Edit'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEntry(inc.id)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] cursor-pointer"
                              title={isMn ? 'Устгах' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BUSINESS OPERATING EXPENSES (No Tax UI) */}
      {activeSubTab === 'expenses' && (
        <div className="no-print space-y-4">
          {expenseEntries.length === 0 ? (
            <div className="p-12 text-center rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] space-y-4">
              <div className="w-12 h-12 mx-auto rounded-lg bg-[var(--ger-recessed)] flex items-center justify-center text-[var(--ger-ink)]">
                <DollarSign className="w-6 h-6" />
              </div>
              <h3 className="text-base font-medium text-[var(--ger-ink)]">
                {t.business.noExpensesTitle}
              </h3>
              <p className="text-sm text-[var(--ger-muted)] max-w-md mx-auto">
                {t.business.noExpensesHint}
              </p>
              <button
                onClick={() => openNewEntry('expense')}
                className="rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-sm font-medium text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
              >
                + {t.business.createFirstExpense}
              </button>
            </div>
          ) : (
            <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ger-border)] text-xs text-[var(--ger-muted)]">
                    <th className="p-4 font-medium">{isMn ? 'Огноо' : 'Date'}</th>
                    <th className="p-4 font-medium">
                      {isMn ? 'Зардал / Үйлчилгээ' : 'Expense / Vendor'}
                    </th>
                    <th className="p-4 font-medium">{isMn ? 'Төсөл' : 'Venture'}</th>
                    <th className="p-4 font-medium">{isMn ? 'Ангилал' : 'Category'}</th>
                    <th className="p-4 text-right font-medium">{isMn ? 'Дүн' : 'Amount'}</th>
                    <th className="p-4 text-center font-medium">{isMn ? 'Үйлдэл' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ger-border)] text-sm">
                  {expenseEntries.map((exp) => {
                    const ven = ventures.find((v) => v.id === exp.ventureId);
                    return (
                      <tr
                        key={exp.id}
                        className="hover:bg-[var(--ger-hover)]/50 transition-colors"
                      >
                        <td className="p-4 text-[var(--ger-muted)] text-xs font-num tabular-nums">
                          {formatShortDate(exp.date)}
                        </td>
                        <td className="p-4">
                          <div className="font-medium text-[var(--ger-ink)]">{exp.name}</div>
                          {exp.notes && (
                            <div className="text-xs text-[var(--ger-muted)] mt-0.5">
                              {exp.notes}
                            </div>
                          )}
                        </td>
                        <td className="p-4 text-[var(--ger-ink-secondary)] text-xs">
                          <div>{ven?.name ?? (isMn ? 'Ерөнхий бизнес' : 'General Business')}</div>
                          {exp.accountId ? (
                            <div className="mt-0.5">{renderAccountBadge(exp.accountId)}</div>
                          ) : null}
                        </td>
                        <td className="p-4 text-[var(--ger-muted)] text-xs">
                          {getBusinessCategoryLabel(exp.category, profile.language)}
                        </td>
                        <td className="p-4 text-right font-semibold text-[var(--ger-negative)] font-num tabular-nums">
                          -{formatCurrency(exp.amount, exp.currency)}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditEntry(exp)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] cursor-pointer"
                              title={isMn ? 'Засах' : 'Edit'}
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEntry(exp.id)}
                              className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] cursor-pointer"
                              title={isMn ? 'Устгах' : 'Delete'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: BUSINESS VENTURES */}
      {activeSubTab === 'ventures' && (
        <div className="no-print space-y-4">
          {ventures.length === 0 ? (
            <div className="p-12 text-center rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] space-y-4">
              <div className="w-12 h-12 mx-auto rounded-lg bg-[var(--ger-recessed)] flex items-center justify-center text-[var(--ger-ink)]">
                <Building className="w-6 h-6" />
              </div>
              <h3 className="text-base font-medium text-[var(--ger-ink)]">
                {t.business.noVenturesTitle}
              </h3>
              <p className="text-sm text-[var(--ger-muted)] max-w-md mx-auto">
                {t.business.noVenturesHint}
              </p>
              <button
                onClick={openNewVenture}
                className="rounded-lg bg-[var(--ger-btn-bg)] px-4 py-2 text-sm font-medium text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
              >
                {t.business.createFirstVenture}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ventures.map((ven) => {
                const venInc = normalizedEntries
                  .filter((e) => e.ventureId === ven.id && e.resolvedType === 'income')
                  .reduce(
                    (sum, e) =>
                      sum + convertCurrency(e.amount, e.currency, ven.currency, rates),
                    0
                  );
                const venExp = normalizedEntries
                  .filter((e) => e.ventureId === ven.id && e.resolvedType === 'expense')
                  .reduce(
                    (sum, e) =>
                      sum + convertCurrency(e.amount, e.currency, ven.currency, rates),
                    0
                  );
                const venNet = venInc - venExp;
                const venPct =
                  ven.targetRevenue > 0
                    ? Math.min(100, Math.round((venInc / ven.targetRevenue) * 100))
                    : 0;

                return (
                  <div
                    key={ven.id}
                    className="p-6 rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-semibold text-[var(--ger-ink)]">{ven.name}</h3>
                        <span className="text-xs text-[var(--ger-muted)] capitalize">
                          {ven.status}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ger-muted)] line-clamp-2">
                        {ven.description || (isMn ? 'Тайлбар байхгүй' : 'No description')}
                      </p>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[var(--ger-border)]">
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--ger-muted)]">
                          {isMn ? 'Нийт орлого' : 'Actual Income'}
                        </span>
                        <span className="text-[var(--ger-accent)] font-semibold font-num tabular-nums">
                          +{formatCurrency(venInc, ven.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--ger-muted)]">
                          {isMn ? 'Үйл ажиллагааны зардал' : 'Operating Expenses'}
                        </span>
                        <span className="text-[var(--ger-negative)] font-medium font-num tabular-nums">
                          -{formatCurrency(venExp, ven.currency)}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs pt-1 border-t border-[var(--ger-border)]">
                        <span className="text-[var(--ger-ink-secondary)] font-medium">
                          {isMn ? 'Цэвэр ашиг' : 'Net Profit'}
                        </span>
                        <span
                          className={`font-bold font-num tabular-nums ${
                            venNet >= 0
                              ? 'text-[var(--ger-positive)]'
                              : 'text-[var(--ger-negative)]'
                          }`}
                        >
                          {venNet >= 0 ? '+' : '-'}
                          {formatCurrency(Math.abs(venNet), ven.currency)}
                        </span>
                      </div>

                      {ven.targetRevenue > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between text-[11px] text-[var(--ger-muted)]">
                            <span>
                              {isMn ? 'Зорилтот орлого' : 'Target'}:{' '}
                              {formatCurrency(ven.targetRevenue, ven.currency)}
                            </span>
                            <span className="text-[var(--ger-ink)] font-medium font-num tabular-nums">
                              {venPct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[var(--ger-track)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--ger-progress)]"
                              style={{ width: `${venPct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-[var(--ger-border)]">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openNewEntry('income', ven.id)}
                            className="rounded-md px-2.5 py-1 bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] text-xs font-medium hover:bg-[var(--ger-btn-hover)] transition-colors cursor-pointer"
                          >
                            + {isMn ? 'Орлого' : 'Income'}
                          </button>
                          <button
                            onClick={() => openNewEntry('expense', ven.id)}
                            className="rounded-md px-2.5 py-1 border border-[var(--ger-border-strong)] bg-[var(--ger-recessed)] text-[var(--ger-ink)] text-xs font-medium hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
                          >
                            + {isMn ? 'Зардал' : 'Expense'}
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEditVenture(ven)}
                            className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors cursor-pointer"
                            title={isMn ? 'Засах' : 'Edit'}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setPendingDeleteVenture(ven)}
                            className="p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)] transition-colors cursor-pointer"
                            title={isMn ? 'Устгах' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 6: MONGOLIAN BANK ACCOUNTS & NUMBERS */}
      {activeSubTab === 'banks' && (
        <div className="no-print space-y-4">
          {renderBankDirectorySection()}
        </div>
      )}

      {/* Venture Modal */}
      {isVentureModalOpen && (
        <div className="fixed inset-0 z-50 bg-[var(--ger-overlay)] flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] w-full max-w-lg p-6 space-y-6 shadow-xl">
            <h2 className="text-xl font-semibold text-[var(--ger-ink)]">
              {editingVenture ? t.business.ventureModalEdit : t.business.ventureModalCreate}
            </h2>
            <form onSubmit={handleSaveVenture} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {t.business.ventureNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  placeholder={t.business.ventureNamePlaceholder}
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {t.business.ventureDescLabel}
                </label>
                <textarea
                  value={vDesc}
                  onChange={(e) => setVDesc(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.business.ventureStatusLabel}
                  </label>
                  <select
                    value={vStatus}
                    onChange={(e) =>
                      setVStatus(e.target.value as 'active' | 'paused' | 'completed')
                    }
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    <option value="active">{isMn ? 'Идэвхтэй' : 'Active'}</option>
                    <option value="paused">{isMn ? 'Түр зогсоосон' : 'Paused'}</option>
                    <option value="completed">{isMn ? 'Дууссан' : 'Completed'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {isMn ? 'Валют' : 'Currency'}
                  </label>
                  <select
                    value={vCurrency}
                    onChange={(e) => setVCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="MNT">MNT (₮)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="CNY">CNY (¥)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {t.business.targetRevenueLabel(vCurrency)}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={vTarget}
                  onChange={(e) => setVTarget(formatNumberInput(e.target.value))}
                  placeholder="5,000"
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)] font-num tabular-nums"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ger-border)]">
                <button
                  type="button"
                  onClick={() => setIsVentureModalOpen(false)}
                  className="rounded-lg px-4 py-2 border border-[var(--ger-border)] text-[var(--ger-ink-secondary)] text-sm hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  {isMn ? 'Болих' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-lg px-4 py-2 bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] text-sm font-semibold hover:bg-[var(--ger-btn-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {processing ? (isMn ? 'Хадгалж байна...' : 'Saving...') : t.business.saveVentureBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Business Transaction Modal (Income / Expense — No Tax UI) */}
      {isEntryModalOpen && (
        <div className="fixed inset-0 z-50 bg-[var(--ger-overlay)] flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] w-full max-w-lg p-6 space-y-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-[var(--ger-ink)]">
                {editingEntry
                  ? isMn
                    ? 'Бизнес гүйлгээ засах'
                    : 'Edit Business Transaction'
                  : entryType === 'income'
                    ? isMn
                      ? 'Бизнес орлого бүртгэх'
                      : 'Add Business Income'
                    : isMn
                      ? 'Бизнес зардал бүртгэх'
                      : 'Add Business Expense'}
              </h2>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-4">
              {/* Segmented Type Selector: Income vs Expense */}
              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {isMn ? 'Гүйлгээний төрөл' : 'Transaction Type'}
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)]">
                  <button
                    type="button"
                    onClick={() => handleSwitchEntryModalType('income')}
                    className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      entryType === 'income'
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    + {isMn ? 'Орлого (Income)' : 'Business Income'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchEntryModalType('expense')}
                    className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      entryType === 'expense'
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    - {isMn ? 'Зардал (Expense)' : 'Operating Expense'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {t.business.ventureSelectLabel}
                </label>
                <select
                  value={entryVentureId}
                  onChange={(e) => setEntryVentureId(e.target.value)}
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                >
                  <option value="">
                    {isMn ? 'Ерөнхий бизнес (Төсөл сонгоогүй)' : 'General Business (Unassigned)'}
                  </option>
                  {ventures.map((ven) => (
                    <option key={ven.id} value={ven.id}>
                      {ven.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {entryType === 'income'
                    ? isMn
                      ? 'Орлогын нэр / Эх үүсвэр'
                      : 'Income Source / Description'
                    : t.business.expenseNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={entryName}
                  onChange={(e) => setEntryName(e.target.value)}
                  placeholder={
                    entryType === 'income'
                      ? isMn
                        ? 'ж.нь: Вэбсайт хөгжүүлэлтийн төлбөр, Бүтээгдэхүүн борлуулалт'
                        : 'e.g., Website Design Retainer, Online Store Order'
                      : t.business.expenseNamePlaceholder
                  }
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.business.expenseAmountLabel(entryCurrency)}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={entryAmount}
                    onChange={(e) => setEntryAmount(formatNumberInput(e.target.value))}
                    placeholder="100,000"
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)] font-num tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {isMn ? 'Валют' : 'Currency'}
                  </label>
                  <select
                    value={entryCurrency}
                    onChange={(e) => setEntryCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="MNT">MNT (₮)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="CNY">CNY (¥)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {isMn ? 'Ангилал' : 'Category'}
                  </label>
                  <select
                    value={entryCategory}
                    onChange={(e) => setEntryCategory(e.target.value as BusinessCategory)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    {activeCategoryOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isMn ? opt.labelMn : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.business.expenseDateLabel}
                  </label>
                  <input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) =>
                      setEntryDate(
                        e.target.value ? normalizeISODateToMonthDays(e.target.value) : ''
                      )
                    }
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm font-num tabular-nums focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                  {entryDate ? (
                    (() => {
                      const info = computeDateDaysLeft(entryDate);
                      if (!info) return null;
                      const daysLeftInThatMonth = Math.max(0, info.daysInTargetMonth - info.targetDay);
                      return (
                        <p className="mt-1 text-[11px] text-[var(--ger-muted)] font-num tabular-nums">
                          {isMn
                            ? `${info.targetYear} оны ${info.targetMonth}-р сар (${info.daysInTargetMonth} хоногтой) · сар дуусахад ${daysLeftInThatMonth} хоног`
                            : `${info.daysInTargetMonth} days in month · ${daysLeftInThatMonth} ${
                                daysLeftInThatMonth === 1 ? 'day' : 'days'
                              } left in month`}
                        </p>
                      );
                    })()
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {isMn ? 'Банкны данс (Сонгох)' : 'Bank Account (Optional)'}
                  </label>
                  <select
                    value={entryAccountId}
                    onChange={(e) => setEntryAccountId(e.target.value)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    <option value="">
                      {isMn ? 'Данс холбохгүй' : 'No bank account linked'}
                    </option>
                    {activeAccounts.map((acc) => {
                      const bankName = localizeBankName(
                        acc.bankName,
                        profile.language,
                        acc.customBankName
                      );
                      const masked = maskAccountNumber(acc.accountNumber);
                      const label = [bankName, acc.name, masked].filter(Boolean).join(' · ');
                      return (
                        <option key={acc.id} value={acc.id}>
                          {label} ({formatCurrency(acc.balance, acc.currency ?? profile.currency)})
                        </option>
                      );
                    })}
                  </select>
                  <p className="mt-1 text-[11px] text-[var(--ger-muted)]">
                    {entryAccountId
                      ? entryType === 'income'
                        ? isMn
                          ? 'Орлогын дүн сонгосон банкны дансны үлдэгдэл дээр автоматаар нэмэгдэнэ.'
                          : 'Income amount will be added to the selected bank account balance.'
                        : isMn
                          ? 'Зардлын дүн сонгосон банкны дансны үлдэгдлээс автоматаар хасагдана.'
                          : 'Expense amount will be deducted from the selected bank account balance.'
                      : isMn
                        ? 'Зөвхөн бизнесийн тайланд бүртгэгдэнэ (дансны үлдэгдэл өөрчлөхгүй).'
                        : 'Recorded in business ledger only (no bank account balance change).'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {isMn ? 'Тэмдэглэл (Сонгох)' : 'Notes (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={entryNotes}
                    onChange={(e) => setEntryNotes(e.target.value)}
                    placeholder={
                      isMn
                        ? 'Нэмэлт тайлбар эсвэл лавлах мэдээлэл...'
                        : 'Optional reference or memo...'
                    }
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ger-border)]">
                <button
                  type="button"
                  onClick={() => setIsEntryModalOpen(false)}
                  className="rounded-lg px-4 py-2 border border-[var(--ger-border)] text-[var(--ger-ink-secondary)] text-sm hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  {isMn ? 'Болих' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-lg px-4 py-2 bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] text-sm font-semibold hover:bg-[var(--ger-btn-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {processing
                    ? isMn
                      ? 'Хадгалж байна...'
                      : 'Saving...'
                    : editingEntry
                      ? isMn
                        ? 'Өөрчлөлт хадгалах'
                        : 'Save Changes'
                      : entryType === 'income'
                        ? isMn
                          ? 'Орлого хадгалах'
                          : 'Save Business Income'
                        : t.business.saveExpenseBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mongolian Bank Account & Number Modal */}
      {bankModalOpen && (
        <div className="fixed inset-0 z-50 bg-[var(--ger-overlay)] flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] w-full max-w-lg p-6 space-y-6 shadow-xl">
            <h2 className="text-xl font-semibold text-[var(--ger-ink)]">
              {editingBankAccount
                ? t.accounts.bankAccountModalEditTitle
                : t.accounts.bankAccountModalCreateTitle}
            </h2>
            <form onSubmit={handleSaveBankAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                  {t.accounts.bankLabel}
                </label>
                <select
                  value={bankAccCode}
                  onChange={(e) => setBankAccCode(e.target.value as BankCode)}
                  className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                >
                  {BANK_OPTIONS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {isMn ? b.nameMn : b.nameEn}
                    </option>
                  ))}
                  <option value="other">{t.accounts.customBankOption}</option>
                  <option value="none">{t.accounts.noBankOption}</option>
                </select>
              </div>

              {bankAccCode === 'other' && (
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.accounts.customBankLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccCustomName}
                    onChange={(e) => setBankAccCustomName(e.target.value)}
                    placeholder={t.accounts.customBankPlaceholder}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.accounts.accountNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccName}
                    onChange={(e) => setBankAccName(e.target.value)}
                    placeholder={t.accounts.accountNamePlaceholder}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.accounts.accountNumberLabel}
                  </label>
                  <input
                    type="text"
                    value={bankAccNumber}
                    onChange={(e) => setBankAccNumber(e.target.value)}
                    placeholder={t.accounts.accountNumberPlaceholder}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm font-mono focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.accounts.accountTypeLabel}
                  </label>
                  <select
                    value={bankAccType}
                    onChange={(e) => setBankAccType(e.target.value as AccountType)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    {(
                      ['checking', 'savings', 'credit', 'cash', 'investment'] as AccountType[]
                    ).map((tKey) => (
                      <option key={tKey} value={tKey}>
                        {localizeAccountType(tKey, profile.language)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {t.accounts.accountCurrencyLabel}
                  </label>
                  <select
                    value={bankAccCurrency}
                    onChange={(e) => setBankAccCurrency(e.target.value as CurrencyCode)}
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm focus:outline-none focus:border-[var(--ger-accent)]"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--ger-muted)] mb-1.5">
                    {editingBankAccount
                      ? t.accounts.currentBalanceLabel(bankAccCurrency)
                      : t.accounts.startingBalanceLabel(bankAccCurrency)}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={bankAccBalance}
                    onChange={(e) =>
                      setBankAccBalance(
                        formatNumberInput(e.target.value, {
                          allowNegative: Boolean(editingBankAccount),
                        })
                      )
                    }
                    placeholder="0"
                    className="w-full rounded-lg bg-[var(--ger-recessed)] border border-[var(--ger-border)] px-3 py-2 text-[var(--ger-ink)] text-sm font-num tabular-nums focus:outline-none focus:border-[var(--ger-accent)]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--ger-border)]">
                <button
                  type="button"
                  onClick={() => setBankModalOpen(false)}
                  className="rounded-lg px-4 py-2 border border-[var(--ger-border)] text-[var(--ger-ink-secondary)] text-sm hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  {isMn ? 'Болих' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-lg px-4 py-2 bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] text-sm font-semibold hover:bg-[var(--ger-btn-hover)] disabled:opacity-50 cursor-pointer"
                >
                  {processing
                    ? isMn
                      ? 'Хадгалж байна...'
                      : 'Saving...'
                    : editingBankAccount
                      ? t.txModal.saveChanges
                      : t.accounts.createAccountBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Venture Delete & Cleanup Modal */}
      {pendingDeleteVenture && (
        (() => {
          const linkedEntriesCount = businessExpenses.filter(
            (b) => b.ventureId === pendingDeleteVenture.id
          ).length;
          const linkedInvoicesCount = invoices.filter(
            (i) => i.ventureId === pendingDeleteVenture.id
          ).length;

          return (
            <div
              className="no-print fixed inset-0 z-50 bg-[var(--ger-overlay)] flex items-center justify-center p-4 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-venture-modal-title"
            >
              <div className="rounded-xl bg-[var(--ger-surface)] border border-[var(--ger-border)] w-full max-w-lg p-6 space-y-5 shadow-xl">
                <div className="flex items-start justify-between gap-3 border-b border-[var(--ger-border)] pb-3">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-[var(--ger-negative)]/12 p-2 text-[var(--ger-negative)] shrink-0">
                      <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h2
                        id="delete-venture-modal-title"
                        className="text-lg font-semibold text-[var(--ger-ink)]"
                      >
                        {isMn
                          ? `Төсөл устгах: ${pendingDeleteVenture.name}`
                          : `Delete Venture: ${pendingDeleteVenture.name}`}
                      </h2>
                      <p className="mt-1 text-xs text-[var(--ger-muted)] leading-relaxed">
                        {isMn
                          ? `Энэ төсөлд ${linkedEntriesCount} гүйлгээ болон ${linkedInvoicesCount} нэхэмжлэх холбогдсон байна. Холбоотой бүртгэлүүдийг хэрхэн шийдвэрлэхээ сонгоно уу.`
                          : `${linkedEntriesCount} business entries and ${linkedInvoicesCount} invoices are linked to this venture. Choose how to handle linked records.`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !deletingVentureBusy && setPendingDeleteVenture(null)}
                    disabled={deletingVentureBusy}
                    className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={deletingVentureBusy}
                    onClick={() => void handleConfirmDeleteVenture('reassign')}
                    className="w-full text-left rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)]/70 p-4 hover:border-[var(--ger-accent)]/60 hover:bg-[var(--ger-hover)] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[var(--ger-ink)]">
                      {isMn
                        ? 'Гүйлгээг "Ерөнхий бизнес" рүү шилжүүлж хадгалах'
                        : 'Reassign entries to General Business & delete venture'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ger-muted)]">
                      {isMn
                        ? 'Орлого, зардлын гүйлгээ болон банкны үлдэгдэл хэвээр хадгалагдана.'
                        : 'Keeps all income/expense entries intact under General Business and preserves bank balances.'}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={deletingVentureBusy}
                    onClick={() => void handleConfirmDeleteVenture('delete_entries')}
                    className="w-full text-left rounded-xl border border-[var(--ger-negative)]/35 bg-[var(--ger-negative)]/8 p-4 hover:border-[var(--ger-negative)] hover:bg-[var(--ger-negative)]/15 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <p className="text-sm font-semibold text-[var(--ger-negative)]">
                      {isMn
                        ? 'Төсөл ба бүх холбоотой гүйлгээг устгах (Дансны үлдэгдэл сэргээнэ)'
                        : 'Delete venture & all linked entries (Restore account balances)'}
                    </p>
                    <p className="mt-1 text-xs text-[var(--ger-muted)]">
                      {isMn
                        ? 'Холбоотой бүх орлого, зарлага болон нэхэмжлэхийг устгаж, банкны үлдэгдлийг буцаан тооцно.'
                        : 'Removes all linked entries and atomically reverses their impact on linked bank accounts.'}
                    </p>
                  </button>
                </div>

                <div className="flex justify-end pt-2 border-t border-[var(--ger-border)]">
                  <button
                    type="button"
                    disabled={deletingVentureBusy}
                    onClick={() => setPendingDeleteVenture(null)}
                    className="rounded-lg border border-[var(--ger-border)] px-4 py-2 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]"
                  >
                    {isMn ? 'Болих' : 'Cancel'}
                  </button>
                </div>
              </div>
            </div>
          );
        })()
      )}

      {/* Printable Profit & Loss Statement Report */}
      <section className="print-only space-y-6 p-4 text-slate-900">
        <div className="border-b border-slate-300 pb-4 flex items-baseline justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              {isMn ? 'Ger Finance — Бизнесийн Ашиг Алдагдлын Тайлан (P&L)' : 'Ger Finance — Business Profit & Loss Report'}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              {isMn ? 'Төсөл / Хамрах хүрээ' : 'Scope'}: {selectedVentureLabel} ·{' '}
              {isMn ? 'Валют' : 'Display Currency'}: {profile.currency}
            </p>
          </div>
          <span className="text-xs text-slate-600 font-num">
            {new Date().toISOString().slice(0, 10)}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="border border-slate-300 rounded-lg p-3">
            <p className="text-[11px] text-slate-600">
              {isMn ? 'Нийт орлого' : 'Total Business Income'}
            </p>
            <p className="text-lg font-bold font-num mt-1">
              +{formatCurrency(totalIncome, profile.currency)}
            </p>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <p className="text-[11px] text-slate-600">
              {isMn ? 'Нийт зардал' : 'Operating Expenses'}
            </p>
            <p className="text-lg font-bold font-num mt-1">
              -{formatCurrency(totalExpenses, profile.currency)}
            </p>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <p className="text-[11px] text-slate-600">
              {isMn ? 'Цэвэр ашиг' : 'Net Profit'}
            </p>
            <p className="text-lg font-bold font-num mt-1">
              {netProfit >= 0 ? '+' : '-'}
              {formatCurrency(Math.abs(netProfit), profile.currency)}
            </p>
          </div>
          <div className="border border-slate-300 rounded-lg p-3">
            <p className="text-[11px] text-slate-600">
              {isMn ? 'Ашгийн хувь' : 'Profit Margin'}
            </p>
            <p className="text-lg font-bold font-num mt-1">
              {totalIncome > 0 ? `${profitMarginPct}%` : '—'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <h2 className="text-sm font-bold border-b border-slate-300 pb-1.5 mb-2">
              {isMn ? 'Орлогын бүтэц' : 'Revenue by Category'}
            </h2>
            <table className="w-full text-xs">
              <tbody>
                {incomeCategoryBreakdown.map((c) => (
                  <tr key={c.category} className="border-b border-slate-200">
                    <td className="py-1.5">{c.label}</td>
                    <td className="py-1.5 text-right font-num">{c.pct}%</td>
                    <td className="py-1.5 text-right font-semibold font-num">
                      {formatCurrency(c.amount, profile.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="text-sm font-bold border-b border-slate-300 pb-1.5 mb-2">
              {isMn ? 'Зардлын бүтэц' : 'Operating Expenses by Category'}
            </h2>
            <table className="w-full text-xs">
              <tbody>
                {expenseCategoryBreakdown.map((c) => (
                  <tr key={c.category} className="border-b border-slate-200">
                    <td className="py-1.5">{c.label}</td>
                    <td className="py-1.5 text-right font-num">{c.pct}%</td>
                    <td className="py-1.5 text-right font-semibold font-num">
                      {formatCurrency(c.amount, profile.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold border-b border-slate-300 pb-1.5 mb-2">
            {isMn ? 'Бизнесийн гүйлгээний жагсаалт' : 'Business Ledger Entries'} ({ventureScopedEntries.length})
          </h2>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-left">
                <th className="py-1.5">{isMn ? 'Огноо' : 'Date'}</th>
                <th className="py-1.5">{isMn ? 'Тайлбар' : 'Description'}</th>
                <th className="py-1.5">{isMn ? 'Төрөл' : 'Type'}</th>
                <th className="py-1.5">{isMn ? 'Ангилал' : 'Category'}</th>
                <th className="py-1.5 text-right">{isMn ? 'Дүн' : 'Amount'}</th>
              </tr>
            </thead>
            <tbody>
              {ventureScopedEntries.map((e) => (
                <tr key={e.id} className="border-b border-slate-200">
                  <td className="py-1.5 font-num">{e.date}</td>
                  <td className="py-1.5">{e.name}</td>
                  <td className="py-1.5">{e.resolvedType}</td>
                  <td className="py-1.5">{getBusinessCategoryLabel(e.category, profile.language)}</td>
                  <td className="py-1.5 text-right font-num">
                    {e.resolvedType === 'income' ? '+' : '-'}
                    {formatCurrency(e.amount, e.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
