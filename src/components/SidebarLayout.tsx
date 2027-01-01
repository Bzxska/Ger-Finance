import { ReactNode, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Briefcase,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  FileText,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Moon,
  PieChart,
  Plus,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { LanguageCode, ThemeMode, ViewTab } from '../types/finance';
import { getTranslations } from '../utils/i18n';
import { getPlannerTranslations } from '../utils/plannerI18n';
import { GerLogo } from './GerLogo';
import { PWAInstallButton } from './PWAInstallPrompt';

interface SidebarLayoutProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  onQuickAdd: () => void;
  onOpenCommandPalette: () => void;
  userDisplayName: string;
  userEmail: string;
  userPhotoUrl: string | null;
  language: LanguageCode;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onSignOut: () => void;
  children: ReactNode;
}

type NavGroupKey = 'planner' | 'finance' | 'workspace';

interface NavItemDef {
  id: ViewTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  group: NavGroupKey;
}

export function SidebarLayout({
  activeTab,
  onSelectTab,
  onQuickAdd,
  onOpenCommandPalette,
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
  const [openGroupMenu, setOpenGroupMenu] = useState<NavGroupKey | null>(null);
  const [desktopProfileOpen, setDesktopProfileOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);

  const navMenuRef = useRef<HTMLElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const t = getTranslations(language);
  const pt = getPlannerTranslations(language);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroupMenu(null);
        setDesktopProfileOpen(false);
        setMoreSheetOpen(false);
        setProfileSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!openGroupMenu && !desktopProfileOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openGroupMenu && navMenuRef.current && !navMenuRef.current.contains(target)) {
        setOpenGroupMenu(null);
      }
      if (
        desktopProfileOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target)
      ) {
        setDesktopProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [openGroupMenu, desktopProfileOpen]);

  const navItems: NavItemDef[] = [
    {
      id: 'today',
      label: pt.nav.today,
      shortLabel: pt.nav.mobileToday,
      icon: Sun,
      group: 'planner',
    },
    {
      id: 'calendar',
      label: pt.nav.calendar,
      shortLabel: pt.nav.mobileCalendar,
      icon: Calendar,
      group: 'planner',
    },
    {
      id: 'tasks',
      label: pt.nav.tasks,
      shortLabel: pt.nav.mobileTasks,
      icon: CheckSquare,
      group: 'planner',
    },
    {
      id: 'notes',
      label: pt.nav.notes,
      shortLabel: pt.nav.mobileNotes,
      icon: FileText,
      group: 'planner',
    },
    {
      id: 'dashboard',
      label: language === 'mn' ? 'Тойм' : 'Overview',
      shortLabel: t.nav.mobileDashboard,
      icon: LayoutDashboard,
      group: 'finance',
    },
    {
      id: 'transactions',
      label: language === 'mn' ? 'Гүйлгээ ба Төлбөр' : 'Ledger & Bills',
      shortLabel: t.nav.mobileLedger,
      icon: ArrowLeftRight,
      group: 'finance',
    },
    {
      id: 'budgets',
      label: language === 'mn' ? 'Төсөв ба Зорилго' : 'Plan & Goals',
      shortLabel: t.nav.mobileBudgets,
      icon: PieChart,
      group: 'finance',
    },
    {
      id: 'business',
      label: t.nav.business,
      shortLabel: t.nav.mobileBusiness,
      icon: Briefcase,
      group: 'workspace',
    },
    {
      id: 'accounts',
      label: t.nav.accounts,
      shortLabel: t.nav.mobileAccounts,
      icon: Landmark,
      group: 'workspace',
    },
  ];

  const navGroups: Array<{ key: NavGroupKey; heading: string; items: NavItemDef[] }> = [
    {
      key: 'planner',
      heading: pt.nav.groupPlanner,
      items: navItems.filter((i) => i.group === 'planner'),
    },
    {
      key: 'finance',
      heading: pt.nav.groupFinance,
      items: navItems.filter((i) => i.group === 'finance'),
    },
    {
      key: 'workspace',
      heading: pt.nav.groupWorkspace,
      items: navItems.filter((i) => i.group === 'workspace'),
    },
  ];

  const normalizedActiveTab: ViewTab =
    activeTab === 'subscriptions' || activeTab === 'recurring_income'
      ? 'transactions'
      : activeTab === 'goals' || activeTab === 'loans'
        ? 'budgets'
        : activeTab;
  const currentNavItem = navItems.find((i) => i.id === normalizedActiveTab);
  const activeGroup: NavGroupKey = currentNavItem?.group ?? 'planner';

  const mobileMoreTabs: ViewTab[] = [
    'tasks',
    'dashboard',
    'transactions',
    'budgets',
    'business',
    'accounts',
  ];
  const isMoreTabActive = mobileMoreTabs.includes(normalizedActiveTab);

  const initials = (userDisplayName || userEmail || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSelectDesktopTab = (tab: ViewTab) => {
    setOpenGroupMenu(null);
    setDesktopProfileOpen(false);
    onSelectTab(tab);
  };

  const handleSelectMobileTab = (tab: ViewTab) => {
    setMoreSheetOpen(false);
    setProfileSheetOpen(false);
    onSelectTab(tab);
  };

  return (
    <div className="relative min-h-screen bg-[var(--ger-canvas)] text-[var(--ger-ink-secondary)] flex flex-col">
      {/* Desktop Top Navigation Bar */}
      <header className="no-print hidden md:block sticky top-0 z-30 border-b border-[var(--ger-border)] bg-[var(--ger-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleSelectDesktopTab('today')}
            className="flex items-center whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={t.brandName}
          >
            <GerLogo size="sm" showWordmark />
          </button>

          {/* Zone 2: Top-Level 3 Options — Planner, Finance, Workspace */}
          <nav
            ref={navMenuRef}
            aria-label="Main navigation"
            className="flex items-center gap-8 h-full"
          >
            {navGroups.map((group) => {
              const isGroupActive = activeGroup === group.key;
              const isOpen = openGroupMenu === group.key;
              return (
                <div
                  key={group.key}
                  className="relative flex h-full items-center"
                  onMouseEnter={() => {
                    if (openGroupMenu !== null && openGroupMenu !== group.key) {
                      setOpenGroupMenu(group.key);
                    }
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopProfileOpen(false);
                      setOpenGroupMenu((prev) => (prev === group.key ? null : group.key));
                    }}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={`relative inline-flex h-full items-center gap-1.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      isGroupActive || isOpen
                        ? 'text-[var(--ger-ink)]'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    <span>{group.heading}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[var(--ger-accent)]' : 'opacity-70'
                      }`}
                      aria-hidden="true"
                    />
                    {isGroupActive ? (
                      <motion.span
                        layoutId="top-nav-active-underline"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[var(--ger-accent)]"
                      />
                    ) : null}
                  </button>

                  <AnimatePresence>
                    {isOpen ? (
                      <motion.div
                        role="menu"
                        aria-label={group.heading}
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="absolute left-1/2 top-full mt-2 w-60 -translate-x-1/2 rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-1.5 shadow-2xl z-40"
                      >
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isItemActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              onClick={() => handleSelectDesktopTab(item.id)}
                              aria-current={isItemActive ? 'page' : undefined}
                              className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                                isItemActive
                                  ? 'bg-[var(--ger-accent-soft)] text-[var(--ger-ink)]'
                                  : 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${
                                    isItemActive
                                      ? 'text-[var(--ger-accent)]'
                                      : 'text-[var(--ger-muted)]'
                                  }`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{item.label}</span>
                              </span>
                              {isItemActive ? (
                                <Check
                                  className="h-3.5 w-3.5 shrink-0 text-[var(--ger-accent)]"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </button>
                          );
                        })}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Quick Actions & Profile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOpenGroupMenu(null);
                setDesktopProfileOpen(false);
                onOpenCommandPalette();
              }}
              aria-label={pt.nav.commandSearch}
              title={pt.nav.commandSearch}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3 text-xs text-[var(--ger-muted)] hover:border-[var(--ger-border-strong)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono text-[11px] text-[var(--ger-subtle)]">⌘K</span>
            </button>

            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setOpenGroupMenu(null);
                  setDesktopProfileOpen((prev) => !prev);
                }}
                aria-label={t.nav.profileMenuTitle}
                aria-expanded={desktopProfileOpen}
                aria-haspopup="menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ger-border-strong)] hover:border-[var(--ger-accent)]/60 transition-colors shrink-0 cursor-pointer overflow-hidden"
              >
                {userPhotoUrl && !imgError ? (
                  <img
                    src={userPhotoUrl}
                    alt={userDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-[var(--ger-segment-active)] text-xs font-semibold text-[var(--ger-ink)]">
                    {initials}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {desktopProfileOpen ? (
                  <motion.div
                    role="menu"
                    aria-label={t.nav.profileMenuTitle}
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-3.5 shadow-2xl space-y-3.5 z-40"
                  >
                    <div className="min-w-0 border-b border-[var(--ger-border)] pb-3">
                      <p className="truncate text-xs font-semibold text-[var(--ger-ink)]">
                        {userDisplayName}
                      </p>
                      <p className="truncate text-[11px] text-[var(--ger-muted)]">{userEmail}</p>
                    </div>

                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ger-muted)] mb-1.5">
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
                          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
                          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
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
                          className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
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

                    <PWAInstallButton language={language} />

                    <div className="border-t border-[var(--ger-border)] pt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectDesktopTab('accounts')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2 px-2.5 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Landmark className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.nav.mobileAccounts}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDesktopProfileOpen(false);
                          onSignOut();
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] py-2 px-2.5 text-xs font-medium text-[var(--ger-negative)] hover:bg-[var(--ger-hover)] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.nav.signOut}</span>
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Slim Top App Bar */}
      <header className="no-print md:hidden sticky top-0 z-30 flex h-[52px] items-center justify-between gap-3 border-b border-[var(--ger-border)] bg-[var(--ger-surface)]/95 backdrop-blur-md px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectMobileTab('today')}
            className="shrink-0 flex items-center cursor-pointer"
            aria-label={t.brandName}
          >
            <GerLogo size="sm" showWordmark={activeTab === 'today'} wordmarkClassName="text-[15px]" />
          </button>
          {activeTab !== 'today' && currentNavItem ? (
            <>
              <span className="text-[var(--ger-border-strong)] select-none" aria-hidden="true">/</span>
              <span className="truncate font-display text-[15px] font-semibold text-[var(--ger-ink)]">
                {currentNavItem.label}
              </span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label={pt.nav.commandSearch}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              setProfileSheetOpen((prev) => !prev);
            }}
            aria-label={t.nav.profileMenuTitle}
            aria-expanded={profileSheetOpen}
            className="flex h-10 w-10 items-center justify-center rounded-full shrink-0 hover:bg-[var(--ger-hover)] transition-colors cursor-pointer"
          >
            {userPhotoUrl && !imgError ? (
              <img
                src={userPhotoUrl}
                alt={userDisplayName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-8 w-8 rounded-full object-cover border border-[var(--ger-border-strong)]"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ger-segment-active)] text-xs font-semibold text-[var(--ger-ink)] border border-[var(--ger-border-strong)]">
                {initials}
              </div>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-w-0 px-4 py-5 pb-24 sm:px-6 md:pb-12 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>

      {/* Mobile Native 5-Slot Bottom Tab Dock */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 items-center h-[60px] border-t border-[var(--ger-border)] bg-[var(--ger-surface)]/95 backdrop-blur-md px-1"
      >
        <button
          type="button"
          onClick={() => handleSelectMobileTab('today')}
          aria-current={activeTab === 'today' ? 'page' : undefined}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
            activeTab === 'today' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
          }`}
        >
          <Sun
            className={`h-[19px] w-[19px] ${
              activeTab === 'today' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate max-w-[64px]">{pt.nav.mobileToday}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelectMobileTab('calendar')}
          aria-current={activeTab === 'calendar' ? 'page' : undefined}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
            activeTab === 'calendar' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
          }`}
        >
          <Calendar
            className={`h-[19px] w-[19px] ${
              activeTab === 'calendar' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate max-w-[64px]">{pt.nav.mobileCalendar}</span>
        </button>

        {/* Center Primary Quick-Add Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => {
              setMoreSheetOpen(false);
              setProfileSheetOpen(false);
              onQuickAdd();
            }}
            aria-label={pt.nav.newMenuTitle}
            style={{ boxShadow: 'var(--ger-btn-shadow)' }}
            className="flex h-11 w-12 items-center justify-center rounded-2xl bg-[var(--ger-btn-bg)] text-[var(--ger-btn-text)] active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleSelectMobileTab('notes')}
          aria-current={activeTab === 'notes' ? 'page' : undefined}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
            activeTab === 'notes' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
          }`}
        >
          <FileText
            className={`h-[19px] w-[19px] ${
              activeTab === 'notes' ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate max-w-[64px]">{pt.nav.mobileNotes}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setProfileSheetOpen(false);
            setMoreSheetOpen((prev) => !prev);
          }}
          aria-expanded={moreSheetOpen}
          className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
            isMoreTabActive || moreSheetOpen
              ? 'text-[var(--ger-accent)]'
              : 'text-[var(--ger-muted)]'
          }`}
        >
          <LayoutGrid
            className={`h-[19px] w-[19px] ${
              isMoreTabActive || moreSheetOpen
                ? 'text-[var(--ger-accent)]'
                : 'text-[var(--ger-muted)]'
            }`}
            aria-hidden="true"
          />
          <span className="truncate max-w-[64px]">{t.nav.mobileMore}</span>
        </button>
      </nav>

      {/* Mobile "More" Workspace Bottom Sheet */}
      {moreSheetOpen ? (
        <div
          className="no-print md:hidden fixed inset-0 z-40 flex flex-col justify-end bg-[var(--ger-overlay)] backdrop-blur-xs"
          onClick={() => setMoreSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.moreMenuTitle}
        >
          <div
            className="rounded-t-3xl border-t border-[var(--ger-border-strong)] bg-[var(--ger-surface)] px-5 pt-3 pb-7 shadow-2xl max-h-[82vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--ger-border-strong)]" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-[var(--ger-ink)]">
                {t.nav.moreMenuTitle}
              </h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label={t.nav.closeMenu}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {navGroups.map((group) => {
              const groupItems = group.items.filter((item) => mobileMoreTabs.includes(item.id));
              if (groupItems.length === 0) return null;
              return (
                <div key={group.key} className="space-y-2">
                  <p className="text-xs font-medium text-[var(--ger-subtle)] px-1">
                    {group.heading}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {groupItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectMobileTab(item.id)}
                          className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'border-[var(--ger-border-strong)] bg-[var(--ger-segment-active)] text-[var(--ger-ink)]'
                              : 'border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)]'
                          }`}
                        >
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[var(--ger-accent)]' : 'text-[var(--ger-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-medium leading-snug line-clamp-2">
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Mobile Profile & Appearance Bottom Sheet */}
      {profileSheetOpen ? (
        <div
          className="no-print md:hidden fixed inset-0 z-40 flex flex-col justify-end bg-[var(--ger-overlay)] backdrop-blur-xs"
          onClick={() => setProfileSheetOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.nav.profileMenuTitle}
        >
          <div
            className="rounded-t-3xl border-t border-[var(--ger-border-strong)] bg-[var(--ger-surface)] px-5 pt-3 pb-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-[var(--ger-border-strong)]" />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {userPhotoUrl && !imgError ? (
                  <img
                    src={userPhotoUrl}
                    alt={userDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-10 w-10 rounded-full object-cover shrink-0 border border-[var(--ger-border-strong)]"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ger-segment-active)] text-sm font-semibold text-[var(--ger-ink)] border border-[var(--ger-border)]">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ger-ink)]">
                    {userDisplayName}
                  </p>
                  <p className="truncate text-xs text-[var(--ger-muted)]">{userEmail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileSheetOpen(false)}
                aria-label={t.nav.closeMenu}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[var(--ger-muted)]">
                {t.nav.theme}
              </span>
              <div
                role="group"
                aria-label={t.nav.theme}
                className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-1"
              >
                {(
                  [
                    { id: 'dark', label: t.nav.darkMode, icon: Moon },
                    { id: 'light', label: t.nav.lightMode, icon: Sun },
                    { id: 'glass', label: t.nav.glassMode, icon: Sparkles },
                  ] as const
                ).map((mode) => {
                  const ModeIcon = mode.icon;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeTheme(mode.id)}
                      aria-pressed={theme === mode.id}
                      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        theme === mode.id
                          ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                          : 'text-[var(--ger-muted)]'
                      }`}
                    >
                      <ModeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <PWAInstallButton language={language} />
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectMobileTab('accounts')}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  <Landmark className="h-4 w-4 text-[var(--ger-muted)]" aria-hidden="true" />
                  <span>{t.nav.mobileAccounts}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileSheetOpen(false);
                    onSignOut();
                  }}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-xs font-medium text-[var(--ger-negative)] hover:bg-[var(--ger-hover)] cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{t.nav.signOut}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
