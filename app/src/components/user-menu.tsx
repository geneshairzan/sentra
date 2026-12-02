"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type UserMenuProps = {
  name: string;
  email: string;
  avatarUrl?: string | null;
  isAdmin: boolean;
};

function getInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length > 0) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase() || "U";
}

export function UserMenu({ name, email, avatarUrl, isAdmin }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const initials = getInitials(name, email);
  const showAvatarImage = Boolean(avatarUrl && !imgError);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-200 bg-white/80 pr-2 pl-1.5 text-xs font-medium text-zinc-700 shadow-xs backdrop-blur-sm transition hover:border-zinc-300 hover:bg-zinc-100/80 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/80"
      >
        {showAvatarImage ? (
          <img
            src={avatarUrl!}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-5 w-5 rounded-full object-cover"
          />
        ) : (
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300">
            {initials}
          </span>
        )}
        <span className="hidden max-w-[140px] truncate sm:inline">{name}</span>
        <span
          className={`hidden shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium md:inline-flex ${
            isAdmin
              ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
              : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          }`}
        >
          {isAdmin ? "Admin" : "User"}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-64 origin-top-right rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg shadow-zinc-950/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-black/50"
        >
          <div className="px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                {name}
              </p>
              <span
                className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                  isAdmin
                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                {isAdmin ? "Admin" : "User"}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">{email}</p>
          </div>

          <div className="my-1 border-t border-zinc-100 dark:border-zinc-800" />

          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              role="menuitem"
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5 text-zinc-400" />
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
