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
      id: 'dashboard',
      label: t.nav.dashboard,
      shortLabel: t.nav.mobileDashboard,
      icon: LayoutDashboard,
    },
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
    <div className="relative min-h-screen bg-[var(--ger-canvas)] text-[var(--ger-ink-secondary)] flex flex-col lg:flex-row">
      {/* Unified atmospheric backdrop matching Login Screen */}
      {theme === 'dark' ? (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-[0.22]"
            style={{
              backgroundImage: `url('${import.meta.env.BASE_URL}assets/aistudio/Cloudy_background___14_Nov_2026__2.06_pm_efd65788.png')`,
            }}
          />
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[1100px] h-[480px] bg-gradient-to-b from-white/[0.06] via-white/[0.02] to-transparent rounded-full blur-3xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/75" />
        </div>
      ) : theme === 'light' ? (
        <div
          aria-hidden="true"
          className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[1000px] h-[420px] bg-gradient-to-b from-sky-500/[0.05] via-indigo-500/[0.02] to-transparent rounded-full blur-3xl" />
        </div>
      ) : null}

      {/* Desktop Left Sidebar */}
      <aside className="no-print relative z-20 hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--ger-border)] bg-[var(--ger-surface)] px-4 py-6 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-4">
          <div className="px-2">
            <GerLogo size="sm" showWordmark />
          </div>

          <button
            type="button"
            onClick={onQuickAdd}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-all shadow-sm active:scale-[0.99] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.nav.quickAdd}</span>
          </button>

          <nav aria-label="Main navigation" className="space-y-1 pt-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] border border-[var(--ger-border-strong)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink-secondary)] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-muted)]'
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
          <div className="px-1">
            <span className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1.5 px-1">
              {t.nav.theme}
            </span>
            <div
              role="group"
              aria-label={t.nav.theme}
              className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
            >
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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

          <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {userPhotoUrl && !imgError ? (
                <img
                  src={userPhotoUrl}
                  alt={userDisplayName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-[var(--ger-border-strong)]"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ger-segment-active)] text-xs font-semibold text-[var(--ger-ink)] border border-[var(--ger-border)]">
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
              className="rounded-lg p-1.5 text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-negative)] transition-colors shrink-0 cursor-pointer"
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
            className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-2 text-[var(--ger-muted)] hover:text-[var(--ger-ink)] transition-colors"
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
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--ger-btn-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.nav.addShort}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            aria-label={t.nav.signOut}
            className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-2 text-[var(--ger-muted)] hover:text-[var(--ger-negative)]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-w-0 px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-12">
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
              className={`flex-1 min-w-[68px] shrink-0 flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors duration-150 ${
                isActive
                  ? 'text-[var(--ger-ink)]'
                  : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${isActive ? 'text-[var(--ger-accent)]' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate max-w-[72px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
