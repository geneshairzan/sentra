export function AnimatedLoginBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-zinc-50 transition-colors duration-300 dark:bg-zinc-950"
    >
      {/* Subtle architectural dot grid faded at edges */}
      <div
        className="absolute inset-0 opacity-60 dark:opacity-50"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(99, 102, 241, 0.22) 1px, transparent 0)",
          backgroundSize: "28px 28px",
          maskImage: "radial-gradient(ellipse 68% 62% at 50% 50%, black 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 68% 62% at 50% 50%, black 35%, transparent 100%)",
        }}
      />

      {/* Ambient pulsing corner/side gradient orbs */}
      <div
        className="animate-sentra-orb absolute -top-28 -left-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl dark:bg-indigo-600/20"
      />
      <div
        className="animate-sentra-orb-slow absolute -right-24 -bottom-28 h-[28rem] w-[28rem] rounded-full bg-cyan-400/20 blur-3xl dark:bg-cyan-500/15"
        style={{ animationDelay: "1.8s" }}
      />

      {/* Central breathing aura behind the login card */}
      <div className="animate-sentra-breathe absolute top-1/2 left-1/2 h-[30rem] w-[30rem] rounded-full bg-gradient-to-tr from-indigo-500/20 via-violet-500/15 to-cyan-400/20 blur-3xl dark:from-indigo-500/25 dark:via-violet-500/15 dark:to-cyan-500/20" />

      {/* Concentric pulsing sentinel rings */}
      <div className="animate-sentra-ring absolute top-1/2 left-1/2 h-[28rem] w-[28rem] rounded-full border border-indigo-500/25 dark:border-indigo-400/20" />
      <div
        className="animate-sentra-ring absolute top-1/2 left-1/2 h-[38rem] w-[38rem] rounded-full border border-cyan-500/20 dark:border-cyan-400/15"
        style={{ animationDelay: "2.3s" }}
      />
      <div
        className="animate-sentra-ring absolute top-1/2 left-1/2 h-[48rem] w-[48rem] rounded-full border border-indigo-500/15 dark:border-indigo-400/10"
        style={{ animationDelay: "4.6s" }}
      />
    </div>
  );
}
