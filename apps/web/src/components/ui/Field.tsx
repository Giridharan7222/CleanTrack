import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";

/**
 * Form controls.
 *
 * Every control is wrapped in a `Field` that owns the id wiring: the label's
 * `htmlFor`, the input's `id`, `aria-describedby` for hint and error text, and
 * `aria-invalid`. Doing it here rather than at each call site is what stops
 * accessibility from being something you remember on some screens and not others.
 */

// Width is deliberately not set here. Tailwind resolves conflicting utilities by
// their order in the generated stylesheet, not by their order in the class
// attribute, so a `w-auto` appended by a caller would not reliably beat a
// `w-full` baked into this constant. Each control states its own width instead.
const CONTROL_BASE =
  "rounded-[--radius-control] border bg-surface px-2.5 text-sm text-ink " +
  "transition-colors placeholder:text-ink-faint " +
  "disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-ink-faint";

const CONTROL_BORDER = "border-strong hover:border-ink-faint";
const CONTROL_BORDER_ERROR = "border-danger hover:border-danger";

interface FieldProps {
  label: string;
  /** Rendered under the control, and linked via aria-describedby. */
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: (ids: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

export function Field({ label, hint, error, required, className, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden="true">
            *
          </span>
        )}
      </label>

      {children({ id, describedBy, invalid: Boolean(error) })}

      {hint && !error && (
        <p id={hintId} className="text-xs text-ink-faint">
          {hint}
        </p>
      )}
      {error && (
        // role="alert" so the message is announced when it appears after a
        // failed submit, not just when the field is focused.
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type ControlIds = { id: string; describedBy: string | undefined; invalid: boolean };

export function TextInput({
  ids,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ids: ControlIds }) {
  return (
    <input
      id={ids.id}
      aria-describedby={ids.describedBy}
      aria-invalid={ids.invalid || undefined}
      className={cn(
        CONTROL_BASE,
        "h-9 w-full",
        ids.invalid ? CONTROL_BORDER_ERROR : CONTROL_BORDER,
        className,
      )}
      {...props}
    />
  );
}

export function TextArea({
  ids,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ids: ControlIds }) {
  return (
    <textarea
      id={ids.id}
      aria-describedby={ids.describedBy}
      aria-invalid={ids.invalid || undefined}
      className={cn(
        CONTROL_BASE,
        "w-full min-h-20 resize-y py-2 leading-relaxed",
        ids.invalid ? CONTROL_BORDER_ERROR : CONTROL_BORDER,
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  ids,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { ids: ControlIds }) {
  return (
    <select
      id={ids.id}
      aria-describedby={ids.describedBy}
      aria-invalid={ids.invalid || undefined}
      className={cn(
        CONTROL_BASE,
        "h-9 w-full cursor-pointer appearance-none bg-no-repeat pr-8",
        ids.invalid ? CONTROL_BORDER_ERROR : CONTROL_BORDER,
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' stroke='%2364748b' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
        backgroundPosition: "right 0.625rem center",
      }}
      {...props}
    >
      {children}
    </select>
  );
}

/**
 * A standalone select used for toolbar filters, where a visible label would add
 * clutter — hence the required `aria-label`.
 */
export function FilterSelect({
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { "aria-label": string }) {
  return (
    <select
      className={cn(
        CONTROL_BASE,
        CONTROL_BORDER,
        "h-9 w-auto cursor-pointer appearance-none bg-no-repeat pr-8",
        className,
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' stroke='%2364748b' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
        backgroundPosition: "right 0.625rem center",
      }}
      {...props}
    />
  );
}
