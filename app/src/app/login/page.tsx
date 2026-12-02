import { AlertCircle, CheckCircle2 } from "lucide-react";
import { redirect } from "next/navigation";
import { AnimatedLoginBackground } from "@/components/animated-login-background";
import { LoginForm } from "@/components/login-form";
import { SentraLogo } from "@/components/sentra-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { getEffectiveGoogleConfig } from "@/lib/google-config";
import { getCurrentSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: "Google SSO is not configured yet. Configure it in Admin → Settings.",
  google_denied: "Google sign-in was cancelled.",
  invalid_oauth_state: "Login session state was missing or invalid. Please try again.",
  expired_oauth_state: "Login took too long and expired. Please try again.",
  google_token_failed: "Could not exchange code with Google. Check Google OAuth settings.",
  google_profile_failed: "Could not fetch your Google profile.",
  google_profile_incomplete: "Google account did not return an email address.",
  invalid_verification_token: "Email verification link is invalid or expired.",
  account_banned: "Your account has been disabled by an administrator.",
  service_banned: "Your access to this Service has been disabled.",
  invalid_client: "Unknown or disabled Service.",
  invalid_redirect_uri: "The requested callback URI is not registered for this Service.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    return_to?: string;
    service?: string;
    error?: string;
    detail?: string;
    verified?: string;
  }>;
}) {
  const params = await searchParams;
  const user = await getCurrentSessionUser();

  if (user && !params.error) {
    const target =
      params.return_to && params.return_to.startsWith("/") && !params.return_to.startsWith("//")
        ? params.return_to
        : "/";
    redirect(target);
  }

  const returnTo =
    params.return_to && params.return_to.startsWith("/") && !params.return_to.startsWith("//")
      ? params.return_to
      : "/";
  const googleHref = `/api/auth/google?return_to=${encodeURIComponent(returnTo)}`;
  const errorMessage = params.error ? ERROR_MESSAGES[params.error] ?? "Authentication failed." : null;
  const google = await getEffectiveGoogleConfig();

  return (
    <div className="relative min-h-screen overflow-hidden">
      <AnimatedLoginBackground />

      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <main className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
        <div className="rounded-2xl border border-zinc-200/80 bg-white/85 p-8 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl transition-colors dark:border-zinc-800/80 dark:bg-zinc-900/80 dark:shadow-black/50">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3">
              <SentraLogo size={52} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              {params.service ? `Sign in to ${params.service}` : "SENTRA"}
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {params.service
                ? `Authenticate to continue to ${params.service}.`
                : "Sign in or create an account to continue."}
            </p>
          </div>

          {params.verified === "1" && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
              <p>Email verified! You can sign in now.</p>
            </div>
          )}

          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500 dark:text-red-400" />
              <div>
                <p>{errorMessage}</p>
                {params.detail && (
                  <p className="mt-1 text-xs text-red-600/80 dark:text-red-300/80">
                    {params.detail}
                  </p>
                )}
              </div>
            </div>
          )}

          <LoginForm returnTo={returnTo} />

          {google.enabled ? (
            <>
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                <span className="text-[11px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  or
                </span>
                <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
              </div>

              <a
                href={googleHref}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-900 shadow-xs transition hover:bg-zinc-50 dark:border-transparent dark:hover:bg-zinc-200"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                Continue with Google
              </a>
            </>
          ) : (
            <p className="mt-5 text-center text-xs text-zinc-500">
              Google SSO can be enabled by an Admin in Settings.
            </p>
          )}

          <div className="mt-6 text-center">
            <a
              href="/.well-known/openid-configuration"
              className="text-xs text-zinc-500 transition hover:text-zinc-800 dark:hover:text-zinc-300"
            >
              OIDC Discovery
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
