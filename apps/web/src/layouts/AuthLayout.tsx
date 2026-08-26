import type { ReactNode } from "react";

/**
 * The shell for signing in and signing up.
 *
 * Deliberately plain — a single centred card on the same neutral canvas as the
 * rest of the app. An operator reaching this screen at the start of a shift
 * wants to get past it, not admire it.
 */
export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2.5 text-center">
          <span
            className="flex size-9 items-center justify-center rounded-lg bg-primary text-white"
            aria-hidden="true"
          >
            <svg viewBox="0 0 20 20" className="size-5" fill="none">
              <path
                d="M4 10.5 8 14.5 16 6"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-ink">CleanTrack</h1>
            <p className="text-[13px] text-ink-muted">Equipment Cleaning &amp; Audit Management</p>
          </div>
        </div>

        <div className="rounded-xl border border-subtle bg-surface p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p>
          </div>

          {children}
        </div>

        <p className="mt-4 text-center text-[13px] text-ink-muted">{footer}</p>
      </div>
    </div>
  );
}
