import {
  ArrowRight,
  BookOpen,
  Boxes,
  Braces,
  Fingerprint,
  KeyRound,
  LayoutDashboard,
  Mail,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import Link from "next/link";
import { AnimatedLoginBackground } from "@/components/animated-login-background";
import { HeroOrbit, JwtCard } from "@/components/landing/hero-visual";
import { Reveal, Spotlight } from "@/components/landing/motion";
import { SignInModalProvider, SignInTrigger } from "@/components/landing/sign-in-modal";
import { SentraLogo } from "@/components/sentra-logo";
import { SignInPanel } from "@/components/sign-in-panel";
import { ThemeToggle } from "@/components/theme-toggle";
import { getEffectiveGoogleConfig } from "@/lib/google-config";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Boxes,
    title: "Isolated Service Realms",
    body: "Each Service gets its own redirect URIs, Roles, Permissions and bans. Web, loopback and game:// callbacks supported.",
  },
  {
    icon: Fingerprint,
    title: "Scoped User Subject",
    body: 'One central User identity, emitted per Service as sub = "{auth_id}.{service_id}". No cross-Service tracking.',
  },
  {
    icon: ShieldCheck,
    title: "OIDC + Google SSO",
    body: "Authorization Code + PKCE (S256), local accounts, and a direct provider=google hint for one-click sign-in.",
  },
  {
    icon: KeyRound,
    title: "Stateless RS256 RBAC",
    body: "Roles and Permissions ship inside signed JWTs. Verify offline against /.well-known/jwks.json.",
  },
  {
    icon: Mail,
    title: "Email Proxy",
    body: "Send OTP and email verification emails through SENTRA SMTP with fixed templates and strict payloads.",
  },
  {
    icon: Braces,
    title: "API Tokens & Swagger",
    body: "Automate everything with snt_ personal tokens and a live OpenAPI explorer at /api/docs.",
  },
];

const STEPS = [
  {
    icon: LayoutDashboard,
    title: "Register a Service",
    body: "Create a Service, add redirect URIs, define Roles and Permissions.",
  },
  {
    icon: Workflow,
    title: "Redirect to SENTRA",
    body: "Send Users to /oauth/authorize with PKCE. SENTRA handles login and Google SSO.",
  },
  {
    icon: KeyRound,
    title: "Verify the JWT",
    body: "Exchange the code at /oauth/token and verify roles offline via JWKS.",
  },
];

const PROTOCOL_CHIPS = [
  "OAuth 2.0",
  "OpenID Connect",
  "PKCE S256",
  "RS256 JWT",
  "JWKS",
  "Google SSO",
  "Refresh token rotation",
  "Per-Service RBAC",
  "Email Proxy",
  "OpenAPI 3",
  "PostgreSQL",
  "Docker",
];

export default async function HomePage() {
  const [user, google] = await Promise.all([getCurrentSessionUser(), getEffectiveGoogleConfig()]);

  const primaryCta = user ? (
    <Link
      href="/admin"
      className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:shadow-indigo-500/50"
    >
      Open console
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </Link>
  ) : (
    <SignInTrigger className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:shadow-indigo-500/50">
      Get started
      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
    </SignInTrigger>
  );

  return (
    <SignInModalProvider panel={<SignInPanel returnTo="/admin" googleEnabled={google.enabled} />}>
      <div className="relative min-h-screen overflow-x-hidden">
        <AnimatedLoginBackground />

        {/* ---------- Header ---------- */}
        <header className="sticky top-0 z-40 border-b border-zinc-200/60 bg-zinc-50/70 backdrop-blur-xl dark:border-zinc-800/60 dark:bg-zinc-950/60">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
            <Link href="/" className="flex items-center">
              <SentraLogo size={32} showWordmark subtitle="Auth & RBAC" />
            </Link>

            <nav className="hidden items-center gap-1 text-sm md:flex">
              {[
                { href: "#features", label: "Features" },
                { href: "#how-it-works", label: "How it works" },
                { href: "/docs", label: "Docs" },
                { href: "/api/docs", label: "API" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="rounded-lg px-3 py-1.5 text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800/70 dark:hover:text-zinc-100"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <ThemeToggle size="sm" />
              {user ? (
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Console
                </Link>
              ) : (
                <SignInTrigger className="inline-flex h-9 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white transition hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
                  Sign in
                </SignInTrigger>
              )}
            </div>
          </div>
        </header>

        <main className="relative z-10">
          {/* ---------- Hero ---------- */}
          <Spotlight className="relative">
            <div className="sentra-spotlight pointer-events-none absolute inset-0" aria-hidden="true" />
            <section className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 sm:pb-32 md:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
              <div>
                <div
                  className="animate-sentra-fade-up inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                  style={{ animationDelay: "0.05s" }}
                >
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-500 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-500" />
                  </span>
                  OIDC · PKCE · RS256 — self-hosted
                </div>

                <h1
                  className="animate-sentra-fade-up mt-6 text-4xl leading-[1.05] font-bold tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl dark:text-white"
                  style={{ animationDelay: "0.15s" }}
                >
                  One identity.
                  <br />
                  <span className="animate-sentra-gradient bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 bg-clip-text text-transparent">
                    Isolated realms.
                  </span>
                  <br />
                  Zero bloat.
                </h1>

                <p
                  className="animate-sentra-fade-up mt-6 max-w-xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400"
                  style={{ animationDelay: "0.3s" }}
                >
                  SENTRA is a lightweight OAuth 2.0 / OIDC identity provider and RBAC engine. One
                  central User account, separate Roles and Permissions for every game and app.
                </p>

                <div
                  className="animate-sentra-fade-up mt-8 flex flex-wrap items-center gap-3"
                  style={{ animationDelay: "0.45s" }}
                >
                  {primaryCta}
                  <a
                    href="/docs"
                    className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white/70 px-5 py-3 text-sm font-semibold text-zinc-800 backdrop-blur transition hover:border-zinc-400 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-900"
                  >
                    <BookOpen className="h-4 w-4" />
                    Read the docs
                  </a>
                </div>

                <div
                  className="animate-sentra-fade-up mt-10 flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-500"
                  style={{ animationDelay: "0.6s" }}
                >
                  {["Open standards", "Docker standalone", "PostgreSQL + Drizzle"].map((item) => (
                    <span key={item} className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="animate-sentra-fade-up relative" style={{ animationDelay: "0.35s" }}>
                <HeroOrbit />
                <div className="absolute right-0 -bottom-24 hidden w-64 sm:block lg:-right-6">
                  <JwtCard />
                </div>
              </div>
            </section>
          </Spotlight>

          {/* ---------- Protocol marquee ---------- */}
          <section
            className="relative border-y border-zinc-200/70 bg-white/40 py-5 backdrop-blur dark:border-zinc-800/70 dark:bg-zinc-900/30"
            aria-label="Supported standards"
          >
            <div
              className="overflow-hidden"
              style={{
                maskImage: "linear-gradient(90deg, transparent, black 12%, black 88%, transparent)",
                WebkitMaskImage:
                  "linear-gradient(90deg, transparent, black 12%, black 88%, transparent)",
              }}
            >
              <div className="animate-sentra-marquee flex w-max gap-3">
                {[...PROTOCOL_CHIPS, ...PROTOCOL_CHIPS].map((chip, index) => (
                  <span
                    key={`${chip}-${index}`}
                    aria-hidden={index >= PROTOCOL_CHIPS.length}
                    className="rounded-full border border-zinc-200 bg-white/80 px-4 py-1.5 font-mono text-xs whitespace-nowrap text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* ---------- Features ---------- */}
          <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-24 md:px-8">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.2em] text-indigo-600 uppercase dark:text-indigo-400">
                Features
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">
                Everything auth. Nothing else.
              </h2>
              <p className="mt-4 text-zinc-600 dark:text-zinc-400">
                SENTRA stays inside the authentication boundary, so your games and apps keep
                their own domain logic.
              </p>
            </Reveal>

            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, index) => (
                <Reveal key={feature.title} delay={index * 80}>
                  <Spotlight className="group relative h-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/70 p-6 backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-indigo-400/50 hover:shadow-xl hover:shadow-indigo-500/10 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:hover:border-indigo-500/40">
                    <div
                      className="sentra-card-spotlight pointer-events-none absolute inset-0 opacity-0 transition duration-300 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                    <div className="relative">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/15 to-cyan-400/15 text-indigo-600 ring-1 ring-indigo-500/20 transition duration-300 group-hover:scale-110 group-hover:rotate-3 dark:text-indigo-300">
                        <feature.icon className="h-5 w-5" />
                      </div>
                      <h3 className="mt-5 font-semibold text-zinc-900 dark:text-zinc-100">
                        {feature.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {feature.body}
                      </p>
                    </div>
                  </Spotlight>
                </Reveal>
              ))}
            </div>
          </section>

          {/* ---------- How it works ---------- */}
          <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-24 md:px-8">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-[0.2em] text-indigo-600 uppercase dark:text-indigo-400">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">
                Three steps to signed-in Users
              </h2>
            </Reveal>

            <div className="relative mt-14">
              {/* Animated connector */}
              <svg
                className="absolute top-7 left-0 hidden h-2 w-full lg:block"
                preserveAspectRatio="none"
                viewBox="0 0 100 2"
                aria-hidden="true"
              >
                <line
                  x1="16"
                  y1="1"
                  x2="84"
                  y2="1"
                  stroke="#6366F1"
                  strokeOpacity="0.5"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                  className="animate-sentra-dash"
                />
              </svg>

              <div className="grid gap-8 lg:grid-cols-3">
                {STEPS.map((step, index) => (
                  <Reveal key={step.title} delay={index * 150} className="text-center">
                    <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-500/30">
                      <step.icon className="h-6 w-6" />
                      <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-[11px] font-bold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
                        {index + 1}
                      </span>
                    </div>
                    <h3 className="mt-5 font-semibold text-zinc-900 dark:text-zinc-100">
                      {step.title}
                    </h3>
                    <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {step.body}
                    </p>
                  </Reveal>
                ))}
              </div>
            </div>

            <Reveal delay={200} className="mx-auto mt-14 max-w-3xl">
              <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-950 shadow-2xl shadow-indigo-500/10 dark:border-zinc-800">
                <div className="flex items-center gap-1.5 border-b border-zinc-800 px-4 py-3">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-3 font-mono text-[11px] text-zinc-500">authorize.http</span>
                </div>
                <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-zinc-300">
                  <code>
                    <span className="text-cyan-400">GET</span> /oauth/authorize
                    {"\n  "}?<span className="text-indigo-300">response_type</span>=code
                    {"\n  "}&amp;<span className="text-indigo-300">client_id</span>=my-rpg
                    {"\n  "}&amp;<span className="text-indigo-300">redirect_uri</span>=mygame://auth/callback
                    {"\n  "}&amp;<span className="text-indigo-300">code_challenge</span>=E9Melhoa2Owv…
                    {"\n  "}&amp;<span className="text-indigo-300">code_challenge_method</span>=S256
                    {"\n  "}&amp;<span className="text-indigo-300">provider</span>=google
                    {"\n\n"}
                    <span className="text-zinc-500"># → 302 mygame://auth/callback?code=…&amp;state=…</span>
                  </code>
                </pre>
              </div>
            </Reveal>
          </section>

          {/* ---------- CTA ---------- */}
          <section className="mx-auto max-w-6xl px-5 pb-24 md:px-8">
            <Reveal>
              <div className="sentra-glow-border">
                <div className="relative overflow-hidden rounded-[calc(1.25rem-1px)] bg-white/90 px-6 py-14 text-center backdrop-blur-xl dark:bg-zinc-900/90">
                  <div
                    className="animate-sentra-breathe absolute top-1/2 left-1/2 h-72 w-[36rem] rounded-full bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-cyan-400/20 blur-3xl"
                    aria-hidden="true"
                  />
                  <div className="relative">
                    <h2 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-white">
                      Ready to centralize auth?
                    </h2>
                    <p className="mx-auto mt-4 max-w-xl text-zinc-600 dark:text-zinc-400">
                      Register your first Service in minutes. Bring your own Google SSO, keep your
                      own signing keys.
                    </p>
                    <div className="mt-8 flex flex-wrap justify-center gap-3">
                      {primaryCta}
                      <a
                        href="/api/docs"
                        className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white/70 px-5 py-3 text-sm font-semibold text-zinc-800 transition hover:border-zinc-400 hover:bg-white dark:border-zinc-700 dark:bg-zinc-900/60 dark:text-zinc-100 dark:hover:border-zinc-600"
                      >
                        <Braces className="h-4 w-4" />
                        Explore the API
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </section>
        </main>

        {/* ---------- Footer ---------- */}
        <footer className="relative z-10 border-t border-zinc-200/70 dark:border-zinc-800/70">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-zinc-500 sm:flex-row md:px-8">
            <SentraLogo size={24} showWordmark />
            <div className="flex flex-wrap items-center gap-5">
              <a href="/docs" className="transition hover:text-zinc-900 dark:hover:text-zinc-200">
                Docs
              </a>
              <a href="/api/docs" className="transition hover:text-zinc-900 dark:hover:text-zinc-200">
                Swagger API
              </a>
              <a
                href="/.well-known/openid-configuration"
                className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                OIDC Discovery
              </a>
              <a
                href="/.well-known/jwks.json"
                className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                JWKS
              </a>
            </div>
          </div>
        </footer>
      </div>
    </SignInModalProvider>
  );
}
