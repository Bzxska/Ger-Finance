import { ArrowRight, BellRing, Layers, Lock, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { LanguageCode, ThemeMode } from '../types/finance';
import { getTranslations } from '../utils/i18n';
import { GerLogo } from './GerLogo';

interface AuthScreenProps {
  language: LanguageCode;
  onChangeLanguage: (language: LanguageCode) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onSignIn: () => void;
  signingIn: boolean;
  errorMessage: string | null;
}

export function AuthScreen({
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  onSignIn,
  signingIn,
  errorMessage,
}: AuthScreenProps) {
  const t = getTranslations(language);

  return (
    <div className="min-h-screen bg-[var(--ger-canvas)] text-[var(--ger-ink-secondary)] flex flex-col relative overflow-hidden">
      {/* Atmospheric background tailored for Dark/Glass vs Light mode */}
      {theme !== 'light' ? (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-65 pointer-events-none"
            style={{ backgroundImage: `url('/assets/aistudio/Cloudy_background___14_Nov_2026__2.06_pm_efd65788.png')` }}
          />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[550px] bg-gradient-to-b from-white/[0.08] via-white/[0.02] to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-32 left-1/4 w-[500px] h-[400px] bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />
        </>
      ) : (
        <>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[520px] bg-gradient-to-b from-sky-500/[0.09] via-sky-300/[0.04] to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-24 right-1/4 w-[460px] h-[360px] bg-indigo-500/[0.05] rounded-full blur-3xl pointer-events-none" />
        </>
      )}

      {/* Navbar */}
      <header className="relative z-10 border-b border-[var(--ger-border)] bg-[var(--ger-canvas)]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 py-3.5">
          <GerLogo size="md" showWordmark />

          <div className="hidden lg:flex items-center gap-8 text-[13px] font-medium tracking-wide text-[var(--ger-muted)]">
            <span className="hover:text-[var(--ger-ink)] transition-colors cursor-pointer">
              {t.auth.navTag1}
            </span>
            <span aria-hidden="true" className="text-[var(--ger-border-strong)]">
              /
            </span>
            <span className="hover:text-[var(--ger-ink)] transition-colors cursor-pointer">
              {t.auth.navTag2}
            </span>
            <span aria-hidden="true" className="text-[var(--ger-border-strong)]">
              /
            </span>
            <span className="hover:text-[var(--ger-ink)] transition-colors cursor-pointer">
              {t.auth.navTag3}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div
                role="group"
                aria-label={t.nav.language}
                className="inline-flex items-center rounded-full border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`rounded-full px-2 sm:px-3 py-1 text-[11px] font-medium transition-colors ${
                    language === 'en'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('mn')}
                  aria-pressed={language === 'mn'}
                  className={`rounded-full px-2 sm:px-3 py-1 text-[11px] font-medium transition-colors ${
                    language === 'mn'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  MN
                </button>
              </div>

              <div
                role="group"
                aria-label={t.nav.theme}
                className="inline-flex items-center rounded-full border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeTheme('dark')}
                  aria-pressed={theme === 'dark'}
                  className={`rounded-full p-1.5 transition-colors ${
                    theme === 'dark'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                  aria-label={t.nav.darkMode}
                >
                  <Moon className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('light')}
                  aria-pressed={theme === 'light'}
                  className={`rounded-full p-1.5 transition-colors ${
                    theme === 'light'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                  aria-label={t.nav.lightMode}
                >
                  <Sun className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTheme('glass')}
                  aria-pressed={theme === 'glass'}
                  className={`rounded-full p-1.5 transition-colors ${
                    theme === 'glass'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                  aria-label={t.nav.glassMode}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="rounded-full bg-[var(--ger-btn-bg)] px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {signingIn ? t.auth.connecting : t.auth.signInBtn}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-7 sm:py-10 text-center">
        <div className="w-full max-w-3xl flex flex-col items-center space-y-4 sm:space-y-5">
          {/* Signature Sculpted Toono Orbital Medallion & Capsule */}
          <div className="group relative inline-flex items-center gap-3 rounded-full p-[1px] bg-gradient-to-r from-[var(--ger-border)] via-[var(--ger-accent)]/45 to-[var(--ger-border)] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_30px_-8px_rgba(0,0,0,0.45)]">
            <div className="relative inline-flex items-center gap-3 rounded-full bg-[var(--ger-surface)]/95 backdrop-blur-xl pl-1.5 pr-4 py-1.5">
              {/* Unique Circular Architectural Toono Crest */}
              <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--ger-recessed)] border border-[var(--ger-border-strong)] shadow-inner">
                <svg
                  viewBox="0 0 32 32"
                  className="h-5 w-5 text-[var(--ger-accent)]"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="16"
                    cy="16"
                    r="13.5"
                    stroke="currentColor"
                    strokeOpacity="0.35"
                    strokeWidth="1"
                    strokeDasharray="2.5 2.5"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r="9.2"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx="16"
                    cy="16"
                    r="3.2"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M16 6.8V12.8M16 19.2V25.2M6.8 16H12.8M19.2 16H25.2M9.5 9.5L13.7 13.7M18.3 18.3L22.5 22.5M22.5 9.5L18.3 13.7M13.7 18.3L9.5 22.5"
                    stroke="currentColor"
                    strokeOpacity="0.75"
                    strokeWidth="1.1"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--ger-accent)] ring-2 ring-[var(--ger-surface)]" />
              </div>

              <span className="text-xs font-medium tracking-[0.04em] text-[var(--ger-ink)]">
                Crafting Unique Financial Clarity
              </span>

              <span
                aria-hidden="true"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2 py-0.5 text-[10px] font-mono tracking-wider text-[var(--ger-muted)]"
              >
                <span className="h-1 w-1 rotate-45 bg-[var(--ger-accent)]" />
                GER
              </span>
            </div>
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-[64px] font-semibold tracking-[-0.035em] text-[var(--ger-ink)] leading-[1.06] [text-wrap:balance]">
            {t.auth.heroTitle}
          </h1>

          <p className="max-w-2xl text-sm sm:text-base text-[var(--ger-muted)] leading-[1.6] [text-wrap:pretty]">
            {t.auth.heroSubtitle}
          </p>

          {errorMessage ? (
            <div
              role="alert"
              className="w-full max-w-md rounded-xl border border-[var(--ger-negative)]/40 bg-[var(--ger-negative)]/10 px-4 py-2.5 text-sm text-[var(--ger-negative)] text-left shadow-sm"
            >
              {errorMessage}
            </div>
          ) : null}

          {/* Dual Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1 w-full max-w-md">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-full bg-[var(--ger-hero-btn-bg)] px-7 py-3.5 text-sm font-semibold text-[var(--ger-hero-btn-text)] hover:bg-[var(--ger-hero-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ger-accent)] transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{signingIn ? t.auth.signingInGoogle : t.auth.continueGoogle}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[var(--ger-subtle)]">
            {t.auth.autoProvisionNote}
          </p>
        </div>

        {/* Feature Cards Grid matching high-end SaaS presentation */}
        <div className="mt-8 sm:mt-10 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 w-full text-left">
          <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 shadow-sm transition-all hover:border-[var(--ger-border-strong)]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono text-[var(--ger-muted)]">01 / VAULT</span>
              <ShieldCheck className="h-5 w-5 text-[var(--ger-accent)]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[var(--ger-ink)]">
              {t.auth.feat1Title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[var(--ger-muted)] leading-relaxed">
              {t.auth.feat1Desc}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 shadow-sm transition-all hover:border-[var(--ger-border-strong)]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono text-[var(--ger-muted)]">02 / LEDGER</span>
              <Layers className="h-5 w-5 text-[var(--ger-positive)]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[var(--ger-ink)]">
              {t.auth.feat2Title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[var(--ger-muted)] leading-relaxed">
              {t.auth.feat2Desc}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-5 sm:p-6 shadow-sm transition-all hover:border-[var(--ger-border-strong)]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono text-[var(--ger-muted)]">03 / ALERTS</span>
              <BellRing className="h-5 w-5 text-[var(--ger-warning)]" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[var(--ger-ink)]">
              {t.auth.feat3Title}
            </h3>
            <p className="mt-1.5 text-xs sm:text-sm text-[var(--ger-muted)] leading-relaxed">
              {t.auth.feat3Desc}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
