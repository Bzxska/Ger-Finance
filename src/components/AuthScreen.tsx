import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CURRENCIES, CurrencyCode, LanguageCode, ThemeMode } from '../types/finance';
import { getTranslations } from '../utils/i18n';
import { GerLogo } from './GerLogo';

const PATH_NODES = [
  { xPct: 12, yPct: 21.82, placement: 'above' as const },
  { xPct: 32, yPct: 76.36, placement: 'below' as const },
  { xPct: 51, yPct: 55.45, placement: 'above' as const },
  { xPct: 71, yPct: 62.73, placement: 'below' as const },
  { xPct: 89, yPct: 33.64, placement: 'above' as const },
];

const FOG_PATH_D =
  'M 0 112 C 45 108, 72 48, 120 48 C 188 48, 225 168, 320 168 C 395 168, 440 132, 510 122 C 585 112, 635 148, 710 138 C 785 128, 825 84, 890 74 C 935 67, 970 76, 1000 84';

interface AuthScreenProps {
  currency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  language: LanguageCode;
  onChangeLanguage: (language: LanguageCode) => void;
  theme: ThemeMode;
  onSignIn: () => void;
  signingIn: boolean;
  errorMessage: string | null;
}

export function AuthScreen({
  currency,
  onChangeCurrency,
  language,
  onChangeLanguage,
  theme,
  onSignIn,
  signingIn,
  errorMessage,
}: AuthScreenProps) {
  const t = getTranslations(language);
  const [activeFeatureIdx, setActiveFeatureIdx] = useState<number | null>(null);
  const pathFeatures = t.auth.pathFeatures;

  return (
    <div className="min-h-screen bg-[var(--ger-canvas)] text-[var(--ger-ink-secondary)] flex flex-col relative overflow-hidden">
      {/* Centered atmospheric background */}
      {theme !== 'light' ? (
        <>
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat opacity-65 pointer-events-none"
            style={{
              backgroundImage: `url('${import.meta.env.BASE_URL}assets/aistudio/Cloudy_background___14_Nov_2026__2.06_pm_efd65788.png')`,
            }}
          />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[550px] bg-gradient-to-b from-white/[0.08] via-white/[0.02] to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[560px] h-[400px] bg-white/[0.03] rounded-full blur-3xl pointer-events-none" />
        </>
      ) : (
        <>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[520px] bg-gradient-to-b from-sky-500/[0.09] via-sky-300/[0.04] to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[360px] bg-indigo-500/[0.05] rounded-full blur-3xl pointer-events-none" />
        </>
      )}

      {/* Centered Navbar with 1fr / auto / 1fr symmetry on desktop */}
      <header className="relative z-10 border-b border-[var(--ger-border)] bg-[var(--ger-canvas)]/80 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-3 flex flex-col gap-3 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center">
          <div className="flex items-center justify-between md:contents">
            <div className="md:justify-self-start">
              <GerLogo size="md" showWordmark />
            </div>

            <div className="flex items-center gap-2 sm:gap-3 md:order-3 md:justify-self-end">
              <div
                role="group"
                aria-label={t.nav.language}
                className="inline-flex items-center rounded-full border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  aria-pressed={language === 'en'}
                  className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-medium transition-colors ${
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
                  className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-medium transition-colors ${
                    language === 'mn'
                      ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                      : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                  }`}
                >
                  MN
                </button>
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

          {/* Top Middle: 4 Currency Selector */}
          <div className="flex justify-center md:order-2 md:justify-self-center">
            <div
              role="group"
              aria-label={t.nav.displayCurrency}
              className="inline-flex items-center rounded-full border border-[var(--ger-border)] bg-[var(--ger-recessed)] p-0.5 shrink-0"
            >
              {CURRENCIES.map((item) => {
                const active = currency === item.code;
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => onChangeCurrency(item.code)}
                    aria-pressed={active}
                    className={`rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-medium font-num transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)] shadow-2xs'
                        : 'text-[var(--ger-muted)] hover:text-[var(--ger-ink-secondary)]'
                    }`}
                  >
                    {item.symbol} {item.code}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-8 sm:py-10 text-center">
        <div className="mx-auto w-full max-w-3xl flex flex-col items-center text-center space-y-4 sm:space-y-5">
          {/* Signature Sculpted Toono Orbital Medallion & Capsule */}
          <div className="group relative inline-flex items-center justify-center rounded-full p-[1px] bg-gradient-to-r from-[var(--ger-border)] via-[var(--ger-accent)]/45 to-[var(--ger-border)] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.14)] dark:shadow-[0_8px_30px_-8px_rgba(0,0,0,0.45)]">
            <div className="relative inline-flex items-center gap-2.5 rounded-full bg-[var(--ger-surface)]/95 backdrop-blur-xl pl-1.5 pr-4 py-1.5">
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
              </div>

              <span className="text-xs font-medium tracking-[0.04em] text-[var(--ger-ink)]">
                Crafting Unique Financial Clarity
              </span>
            </div>
          </div>

          <h1 className="mx-auto font-display text-4xl sm:text-5xl lg:text-[64px] font-semibold tracking-[-0.035em] text-[var(--ger-ink)] leading-[1.06] text-center [text-wrap:balance]">
            {t.auth.heroTitle}
          </h1>

          <p className="mx-auto max-w-2xl text-sm sm:text-base text-[var(--ger-muted)] leading-[1.6] text-center [text-wrap:pretty]">
            {t.auth.heroSubtitle}
          </p>

          {errorMessage ? (
            <div
              role="alert"
              className="mx-auto w-full max-w-md rounded-xl border border-[var(--ger-negative)]/40 bg-[var(--ger-negative)]/10 px-4 py-2.5 text-sm text-[var(--ger-negative)] text-center shadow-sm"
            >
              {errorMessage}
            </div>
          ) : null}

          {/* Centered Sign-In Action */}
          <div className="mx-auto flex items-center justify-center pt-1 w-full">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 rounded-full bg-[var(--ger-hero-btn-bg)] px-7 py-3.5 text-sm font-semibold text-[var(--ger-hero-btn-text)] hover:bg-[var(--ger-hero-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ger-accent)] transition-all shadow-lg hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-60"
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

          <p className="mx-auto text-xs text-[var(--ger-subtle)] text-center">
            {t.auth.autoProvisionNote}
          </p>
        </div>

        {/* Unboxed Interactive Fog-Line Feature Constellation */}
        <section
          aria-label={t.auth.cardTitle}
          className="mx-auto mt-6 sm:mt-8 w-full max-w-5xl"
        >
          {/* Desktop Fog-Shaped Curve & Milestone Dots */}
          <div className="hidden md:block">
            <div className="relative h-[220px] w-full select-none">
              <svg
                viewBox="0 0 1000 220"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full text-[var(--ger-ink)] overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="gerSmokePathGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
                    <stop offset="10%" stopColor="currentColor" stopOpacity="0.65" />
                    <stop offset="50%" stopColor="currentColor" stopOpacity="0.92" />
                    <stop offset="90%" stopColor="currentColor" stopOpacity="0.65" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                  </linearGradient>
                  <filter id="gerSmokeBlur" x="-10%" y="-40%" width="120%" height="180%">
                    <feGaussianBlur stdDeviation="8" />
                  </filter>
                </defs>

                {/* Soft outer fog glow */}
                <path
                  d={FOG_PATH_D}
                  fill="none"
                  stroke="url(#gerSmokePathGrad)"
                  strokeWidth="18"
                  strokeOpacity="0.16"
                  filter="url(#gerSmokeBlur)"
                />

                {/* Mid smoky veil */}
                <path
                  d={FOG_PATH_D}
                  fill="none"
                  stroke="url(#gerSmokePathGrad)"
                  strokeWidth="4.5"
                  strokeOpacity="0.22"
                />

                {/* Crisp core fog line */}
                <path
                  d={FOG_PATH_D}
                  fill="none"
                  stroke="url(#gerSmokePathGrad)"
                  strokeWidth="1.4"
                  strokeOpacity="0.78"
                />
              </svg>

              {pathFeatures.map((feat, idx) => {
                const node = PATH_NODES[idx] ?? PATH_NODES[0];
                const isActive = idx === activeFeatureIdx;
                const isAbove = node.placement === 'above';
                return (
                  <div
                    key={feat.num}
                    style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 ${isActive ? 'z-20' : 'z-10 hover:z-20'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFeatureIdx((prev) => (prev === idx ? null : idx))}
                      onMouseEnter={() => setActiveFeatureIdx(idx)}
                      onMouseLeave={() => setActiveFeatureIdx(null)}
                      onFocus={() => setActiveFeatureIdx(idx)}
                      onBlur={() => setActiveFeatureIdx(null)}
                      aria-pressed={isActive}
                      aria-label={`${feat.num} ${feat.title} — ${feat.detail}`}
                      className="group relative flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ger-accent)] cursor-pointer"
                    >
                      {/* Outer radial halo */}
                      <span
                        aria-hidden="true"
                        className={`absolute rounded-full transition-all duration-200 ${
                          isActive
                            ? 'h-8 w-8 bg-[var(--ger-ink)]/18 shadow-[0_0_24px_rgba(255,255,255,0.4)] scale-100'
                            : 'h-5 w-5 bg-[var(--ger-ink)]/8 scale-75 opacity-0 group-hover:opacity-100 group-hover:scale-100'
                        }`}
                      />
                      {/* Ring around node dot */}
                      <span
                        aria-hidden="true"
                        className={`absolute rounded-full border transition-all duration-200 ${
                          isActive
                            ? 'h-5 w-5 border-[var(--ger-ink)]/80'
                            : 'h-4 w-4 border-[var(--ger-ink)]/35 group-hover:border-[var(--ger-ink)]/65'
                        }`}
                      />
                      {/* Path dot */}
                      <span
                        aria-hidden="true"
                        className={`relative rounded-full transition-all duration-200 ${
                          isActive
                            ? 'h-2.5 w-2.5 bg-[var(--ger-ink)]'
                            : 'h-2 w-2 bg-[var(--ger-ink)]/75 group-hover:bg-[var(--ger-ink)]'
                        }`}
                      />

                      {/* Unboxed Floating Feature Label */}
                      <span
                        className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-52 text-center transition-all duration-200 ${
                          isAbove ? 'bottom-full mb-2' : 'top-full mt-2'
                        }`}
                      >
                        <span
                          className={`block text-[11px] font-num tabular-nums tracking-wide transition-colors ${
                            isActive ? 'text-[var(--ger-ink)]' : 'text-[var(--ger-subtle)]'
                          }`}
                        >
                          {feat.num}
                        </span>
                        <span
                          className={`block text-xs sm:text-[13px] font-semibold tracking-tight transition-colors ${
                            isActive
                              ? 'text-[var(--ger-ink)]'
                              : 'text-[var(--ger-ink-secondary)] group-hover:text-[var(--ger-ink)]'
                          }`}
                        >
                          {feat.title}
                        </span>
                        {isActive ? (
                          <span className="mt-1 block text-[11px] font-normal leading-snug text-[var(--ger-muted)]">
                            {feat.detail}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile Vertical Smokey Path (Zero Boxes) */}
          <div className="md:hidden mx-auto max-w-md text-left relative pl-7 space-y-5 py-2">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-3 bottom-3 w-px bg-gradient-to-b from-transparent via-[var(--ger-ink)]/45 to-transparent"
            />
            {pathFeatures.map((feat, idx) => {
              const isActive = idx === activeFeatureIdx;
              return (
                <button
                  key={feat.num}
                  type="button"
                  onClick={() => setActiveFeatureIdx(idx)}
                  aria-pressed={isActive}
                  className="group relative block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ger-accent)]"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[22px] top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                      isActive
                        ? 'border-[var(--ger-ink)]/80 bg-[var(--ger-ink)]/15'
                        : 'border-[var(--ger-ink)]/35 bg-[var(--ger-canvas)]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors ${
                        isActive ? 'bg-[var(--ger-ink)]' : 'bg-[var(--ger-muted)]'
                      }`}
                    />
                  </span>
                  <div className="text-xs font-semibold text-[var(--ger-ink)]">
                    <span className="font-num tabular-nums text-[var(--ger-muted)] mr-1.5">
                      {feat.num}
                    </span>
                    {feat.title}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ger-muted)] leading-relaxed">
                    {feat.detail}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
