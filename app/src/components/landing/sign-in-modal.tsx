"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SentraLogo } from "@/components/sentra-logo";

type SignInModalContextValue = { open: () => void };

const SignInModalContext = createContext<SignInModalContextValue | null>(null);

/**
 * Hosts the landing page sign-in modal. `panel` is the server-rendered <SignInPanel>.
 * Opens automatically when the URL carries `?signin=1`.
 */
export function SignInModalProvider({
  panel,
  children,
}: {
  panel: ReactNode;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  const open = useCallback(() => {
    lastFocused.current = document.activeElement as HTMLElement | null;
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
    lastFocused.current?.focus();
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("signin") === "1") {
      setIsOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstInput = dialogRef.current?.querySelector<HTMLElement>("input, button, a");
    firstInput?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      // Keep keyboard focus inside the dialog.
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close]);

  return (
    <SignInModalContext.Provider value={{ open }}>
      {children}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="animate-sentra-backdrop-in absolute inset-0 bg-zinc-950/60 backdrop-blur-sm"
            onClick={close}
            aria-hidden="true"
          />

          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sentra-signin-title"
            className="animate-sentra-modal-in sentra-glow-border relative w-full max-w-md"
          >
            <div className="relative max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[calc(1.25rem-1px)] bg-white/95 p-7 shadow-2xl shadow-indigo-500/20 backdrop-blur-xl dark:bg-zinc-900/95 dark:shadow-black/60">
              <button
                type="button"
                onClick={close}
                aria-label="Close sign-in"
                className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mb-6 flex flex-col items-center text-center">
                <SentraLogo size={48} />
                <h2
                  id="sentra-signin-title"
                  className="mt-3 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
                >
                  Welcome to SENTRA
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Sign in or create an account to open the console.
                </p>
              </div>

              {panel}
            </div>
          </div>
        </div>
      )}
    </SignInModalContext.Provider>
  );
}

export function SignInTrigger({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ctx = useContext(SignInModalContext);
  return (
    <button type="button" onClick={() => ctx?.open()} className={className}>
      {children}
    </button>
  );
}
