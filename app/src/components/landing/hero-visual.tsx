import { SentraLogo } from "@/components/sentra-logo";

const SERVICES = [
  { id: "my-rpg", angle: 0 },
  { id: "launcher", angle: 72 },
  { id: "web-portal", angle: 144 },
  { id: "mobile", angle: 216 },
  { id: "match-api", angle: 288 },
];

const RADIUS = 168;

/** SENTRA core with Service realms orbiting around it, plus data packets on the spokes. */
export function HeroOrbit() {
  return (
    <div className="@container relative mx-auto aspect-square w-full max-w-[440px]" aria-hidden="true">
      {/* Glow */}
      <div className="animate-sentra-breathe absolute top-1/2 left-1/2 h-72 w-72 rounded-full bg-gradient-to-tr from-indigo-500/30 via-violet-500/20 to-cyan-400/30 blur-3xl" />

      {/* Static guide rings */}
      <div className="absolute inset-[6%] rounded-full border border-zinc-300/50 dark:border-zinc-700/50" />
      <div className="absolute inset-[26%] rounded-full border border-dashed border-indigo-400/30" />

      {/* Slow outer tick ring */}
      <div className="animate-sentra-spin-slow absolute inset-0">
        <svg viewBox="0 0 440 440" className="h-full w-full">
          <circle
            cx="220"
            cy="220"
            r="216"
            fill="none"
            stroke="url(#sentra-orbit-grad)"
            strokeWidth="1.5"
            strokeDasharray="2 10"
          />
          <defs>
            <linearGradient id="sentra-orbit-grad" x1="0" y1="0" x2="440" y2="440" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#6366F1" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.2" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Rotating Service ring */}
      <div className="animate-sentra-spin absolute inset-0">
        <svg viewBox="0 0 440 440" className="absolute inset-0 h-full w-full">
          {SERVICES.map((service) => {
            const rad = (service.angle * Math.PI) / 180;
            const x = 220 + RADIUS * Math.cos(rad);
            const y = 220 + RADIUS * Math.sin(rad);
            return (
              <line
                key={service.id}
                x1="220"
                y1="220"
                x2={x}
                y2={y}
                stroke="#6366F1"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                className="animate-sentra-dash"
              />
            );
          })}
        </svg>

        {SERVICES.map((service, index) => (
          <div
            key={service.id}
            className="absolute top-1/2 left-1/2"
            style={{
              transform: `rotate(${service.angle}deg) translateX(${(RADIUS / 440) * 100}cqw) rotate(-${service.angle}deg)`,
            }}
          >
            <div className="animate-sentra-spin-reverse">
              <div
                className="animate-sentra-float -translate-x-1/2 -translate-y-1/2"
                style={{ animationDelay: `${index * 0.7}s` }}
              >
                <div className="flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/90 px-3 py-1.5 font-mono text-[11px] font-medium whitespace-nowrap text-zinc-700 shadow-lg shadow-indigo-500/10 backdrop-blur-md dark:border-zinc-700/80 dark:bg-zinc-900/90 dark:text-zinc-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px] shadow-emerald-500" />
                  {service.id}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Pulsing rings around the core */}
      <div className="animate-sentra-ring absolute top-1/2 left-1/2 h-40 w-40 rounded-full border border-indigo-500/40" />
      <div
        className="animate-sentra-ring absolute top-1/2 left-1/2 h-40 w-40 rounded-full border border-cyan-400/40"
        style={{ animationDelay: "3.5s" }}
      />

      {/* Core */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="rounded-[28px] bg-white/70 p-3 shadow-2xl shadow-indigo-500/30 backdrop-blur-md dark:bg-zinc-900/70">
          <SentraLogo size={76} />
        </div>
      </div>
    </div>
  );
}

const JWT_LINES: { key: string; value: string; tone: "string" | "array" }[] = [
  { key: "sub", value: '"usr_8f3a91c2.my-rpg"', tone: "string" },
  { key: "aud", value: '"my-rpg"', tone: "string" },
  { key: "roles", value: '["player", "moderator"]', tone: "array" },
  { key: "permissions", value: '["match:join", "chat:ban"]', tone: "array" },
  { key: "alg", value: '"RS256"', tone: "string" },
];

/** Floating decoded access token card with staggered line reveal. */
export function JwtCard() {
  return (
    <div className="animate-sentra-float" style={{ animationDelay: "1.2s" }}>
      <div className="sentra-glow-border shadow-2xl shadow-indigo-500/20">
        <div className="rounded-[calc(1.25rem-1px)] bg-white/95 p-4 font-mono text-[11.5px] leading-relaxed backdrop-blur-xl dark:bg-zinc-950/95">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
            </div>
            <span className="text-[10px] tracking-wider text-zinc-400 uppercase">access_token</span>
          </div>
          <p className="text-zinc-400">{"{"}</p>
          {JWT_LINES.map((line, index) => (
            <p
              key={line.key}
              className="animate-sentra-fade-up pl-4"
              style={{ animationDelay: `${0.6 + index * 0.25}s` }}
            >
              <span className="text-indigo-600 dark:text-indigo-300">&quot;{line.key}&quot;</span>
              <span className="text-zinc-400">: </span>
              <span
                className={
                  line.tone === "array"
                    ? "text-cyan-700 dark:text-cyan-300"
                    : "text-emerald-700 dark:text-emerald-300"
                }
              >
                {line.value}
              </span>
              {index < JWT_LINES.length - 1 && <span className="text-zinc-400">,</span>}
            </p>
          ))}
          <p className="text-zinc-400">
            {"}"}
            <span className="animate-sentra-blink ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-indigo-500" />
          </p>
        </div>
      </div>
    </div>
  );
}
