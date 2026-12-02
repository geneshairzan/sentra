import { useId } from "react";

type SentraLogoProps = {
  size?: number;
  className?: string;
  showWordmark?: boolean;
  subtitle?: string;
};

export function SentraLogo({
  size = 40,
  className = "",
  showWordmark = false,
  subtitle,
}: SentraLogoProps) {
  const uid = useId().replace(/:/g, "");
  const shieldGrad = `sentra-shield-${uid}`;
  const coreGrad = `sentra-core-${uid}`;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id={shieldGrad} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="55%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id={coreGrad} x1="16" y1="13" x2="32" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
        </defs>

        {/* Rounded sentinel badge */}
        <rect x="3" y="3" width="42" height="42" rx="13" fill={`url(#${shieldGrad})`} />
        <rect
          x="3.75"
          y="3.75"
          width="40.5"
          height="40.5"
          rx="12.25"
          stroke="white"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />

        {/* Outer hexagonal sentinel frame */}
        <path
          d="M24 10.5L35 16.5V25.5C35 31.6 30.2 36.2 24 38C17.8 36.2 13 31.6 13 25.5V16.5L24 10.5Z"
          fill="white"
          fillOpacity="0.14"
          stroke={`url(#${coreGrad})`}
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Stylized geometric S / sentinel core */}
        <path
          d="M28.2 19.2C27.1 18.1 25.6 17.5 24 17.5C21.2 17.5 19.3 19 19.3 21.1C19.3 23.3 21.4 24 24.1 24.6C26.9 25.2 28.8 26 28.8 28.3C28.8 30.6 26.8 32.1 23.9 32.1C22 32.1 20.3 31.4 19.1 30.1"
          stroke="white"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="24.5" r="1.4" fill="#67E8F9" />
      </svg>

      {showWordmark && (
        <div className="text-left">
          <p className="text-sm font-bold tracking-wider text-zinc-900 dark:text-white">SENTRA</p>
          {subtitle && (
            <p className="text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
