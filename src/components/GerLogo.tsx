interface GerLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  wordmarkClassName?: string;
}

const SIZE_MAP = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

export function GerLogo({
  size = 'md',
  showWordmark = true,
  wordmarkClassName = 'text-lg',
}: GerLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${SIZE_MAP[size]} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="9"
          fill="var(--ger-recessed)"
          stroke="var(--ger-border-strong)"
          strokeWidth="1.25"
        />
        {/* Ger crown (Toono) & pitched roof */}
        <path
          d="M7 18.5L18 9.5L29 18.5"
          stroke="var(--ger-ink)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Crown ring accent */}
        <circle cx="18" cy="10.2" r="2.1" fill="var(--ger-accent)" />
        {/* Ger foundation & ascending wealth ledger pillars */}
        <path
          d="M11 26V21.5M18 26V18.5M25 26V16.5"
          stroke="var(--ger-accent)"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M8.5 26H27.5"
          stroke="var(--ger-ink-secondary)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark ? (
        <span
          className={`font-display font-semibold tracking-[-0.02em] text-[var(--ger-ink)] whitespace-nowrap shrink-0 ${wordmarkClassName}`}
        >
          Ger <span className="text-[var(--ger-muted)] font-medium">Finance</span>
        </span>
      ) : null}
    </span>
  );
}
