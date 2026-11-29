import { ReactNode, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  CalendarClock,
  CreditCard,
  Landmark,
  LayoutDashboard,
  LogOut,
  Moon,
  PieChart,
  Plus,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
} from 'lucide-react';
import { LanguageCode, ThemeMode, ViewTab } from '../types/finance';
import { getTranslations } from '../utils/i18n';
import { GerLogo } from './GerLogo';
import { PWAInstallButton } from './PWAInstallPrompt';

interface SidebarLayoutProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  onQuickAdd: () => void;
  userDisplayName: string;
  userEmail: string;
  userPhotoUrl: string | null;
  language: LanguageCode;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function SidebarLayout({
  activeTab,
  onSelectTab,
  onQuickAdd,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  language,
  theme,
  onChangeTheme,
  onSignOut,
  children,
}: SidebarLayoutProps) {
  const [imgError, setImgError] = useState(false);
  const t = getTranslations(language);

  const navItems: Array<{
    id: ViewTab;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
  }> = [
    {
      id: 'transactions',
      label: t.nav.transactions,
      shortLabel: t.nav.mobileLedger,
      icon: ArrowLeftRight,
    },
    {
      id: 'budgets',
      label: t.nav.budgets,
      shortLabel: t.nav.mobileBudgets,
      icon: PieChart,
    },
    {
      id: 'subscriptions',
      label: t.nav.subscriptions,
      shortLabel: t.nav.mobileSubscriptions,
      icon: CalendarClock,
    },
    {
      id: 'recurring_income',
      label: t.nav.recurringIncome,
      shortLabel: t.nav.mobileRecurringIncome,
      icon: TrendingUp,
    },
    {
      id: 'goals',
      label: t.nav.goals,
      shortLabel: t.nav.mobileGoals,
      icon: Target,
    },
    {
      id: 'loans',
      label: t.nav.loans,
      shortLabel: t.nav.mobileLoans,
      icon: CreditCard,
    },
    {
      id: 'accounts',
      label: t.nav.accounts,
      shortLabel: t.nav.mobileAccounts,
      icon: Landmark,
    },
    {
      id: 'business',
      label: t.nav.business,
      shortLabel: t.nav.mobileBusiness,
      icon: Briefcase,
    },
  ];

  const initials = (userDisplayName || userEmail || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--ger-canvas)] text-[var(--ger-ink-secondary)] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--ger-border)] bg-[var(--ger-surface)] px-4 py-6 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-4">
          <div className="px-2 mb-2">
            <GerLogo size="sm" showWordmark />
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-3 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-colors whitespace-nowrap shadow-xs ${
              activeTab === 'dashboard' ? 'ring-2 ring-[var(--ger-accent)]' : ''
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.nav.dashboard}</span>
          </button>

          <nav aria-label="Main navigation" className="space-y-1 pt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-75 whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--ger-hover)] text-[var(--ger-ink)] border border-[var(--ger-border)]'
                      : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)]/60 hover:text-[var(--ger-ink-secondary)] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Appearance & User Profile */}
        <div className="space-y-3 border-t border-[var(--ger-border)] pt-4">
          <PWAInstallButton language={language} />
          <div className="px-2">
            <span className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1.5">
              {t.nav.theme}
            </span>
            <div
              role="group"
              aria-label={t.nav.theme}
              className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
            >
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'dark'
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                    : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                }`}
              >
                <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.nav.darkMode}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'light'
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                    : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.nav.lightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('glass')}
                aria-pressed={theme === 'glass'}
                className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  theme === 'glass'
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                    : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.nav.glassMode}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {userPhotoUrl && !imgError ? (
                <img
                  src={userPhotoUrl}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-[var(--ger-border)]"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ger-hover)] text-xs font-semibold text-[var(--ger-ink)]">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[var(--ger-ink)]">
                  {userDisplayName}
                </p>
                <p className="truncate text-[11px] text-[var(--ger-muted)]">{userEmail}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t.nav.signOut}
              title={t.nav.signOut}
              className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-negative)] transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="no-print lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-[var(--ger-border)] bg-[var(--ger-surface)] px-4 py-2.5">
        <GerLogo size="sm" showWordmark wordmarkClassName="text-base" />
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton language={language} compact />
          <button
            type="button"
            onClick={() =>
              onChangeTheme(theme === 'dark' ? 'light' : theme === 'light' ? 'glass' : 'dark')
            }
            aria-label={
              theme === 'dark'
                ? t.nav.lightMode
                : theme === 'light'
                  ? t.nav.glassMode
                  : t.nav.darkMode
            }
            title={
              theme === 'dark'
                ? t.nav.lightMode
                : theme === 'light'
                  ? t.nav.glassMode
                  : t.nav.darkMode
            }
            className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : theme === 'light' ? (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onQuickAdd}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--ger-btn-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.nav.addShort}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label={t.nav.signOut}
            className="rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1.5 text-[var(--ger-muted)] hover:text-[var(--ger-negative)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 flex overflow-x-auto border-t border-[var(--ger-border)] bg-[var(--ger-surface)] h-16 no-scrollbar"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex-1 min-w-[64px] shrink-0 flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors duration-75 ${
                isActive
                  ? 'text-[var(--ger-accent)]'
                  : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate max-w-[72px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
