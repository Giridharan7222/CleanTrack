import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/**
 * Modal and drawer, sharing one overlay implementation.
 *
 * Written rather than pulled from a component library because the behaviour a
 * dialog actually needs is small and worth understanding: Escape to close,
 * focus moved in on open and restored on close, focus trapped while open, the
 * background inert to scroll, and the right ARIA roles. That is the entire
 * contract, and it is about sixty lines.
 */

function useDialogBehaviour(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    // Remember what had focus so it can be restored — otherwise closing a dialog
    // drops keyboard users back at the top of the document.
    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const container = containerRef.current;
    const firstFocusable = container?.querySelector<HTMLElement>(
      'input, select, textarea, button, [href], [tabindex]:not([tabindex="-1"])',
    );
    (firstFocusable ?? container)?.focus();

    // Locking the body prevents the page behind from scrolling under the overlay.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus();
    };
  }, [open]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      // Focus trap: cycle within the dialog rather than escaping to the page
      // behind, which is both confusing and lets a user edit a form they cannot see.
      const focusable = Array.from(
        containerRef.current?.querySelectorAll<HTMLElement>(
          'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  return { containerRef, handleKeyDown };
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** "modal" centres a dialog; "drawer" slides in from the right. */
  variant?: "modal" | "drawer";
  width?: string;
}

export function Overlay({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = "modal",
  width,
}: OverlayProps) {
  const { containerRef, handleKeyDown } = useDialogBehaviour(open, onClose);

  if (!open) return null;

  const isDrawer = variant === "drawer";

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-50 flex",
        isDrawer ? "justify-end" : "items-center justify-center p-4",
      )}
      onKeyDown={handleKeyDown}
    >
      <div
        className="absolute inset-0 bg-ink/25 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "relative flex flex-col bg-surface shadow-xl outline-none",
          isDrawer
            ? "h-full w-full max-w-[34rem] border-l border-subtle"
            : "max-h-[90vh] w-full max-w-lg rounded-xl border border-subtle",
        )}
        style={width ? { maxWidth: width } : undefined}
      >
        <header className="flex items-start justify-between gap-4 border-b border-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-0.5 rounded p-1.5 text-ink-faint transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="none" aria-hidden="true">
              <path
                d="m4 4 8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-subtle bg-surface-sunken px-5 py-3">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
