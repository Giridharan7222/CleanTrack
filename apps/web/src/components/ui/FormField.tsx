import { forwardRef } from "react";
import TextField, { type TextFieldProps } from "@mui/material/TextField";

/**
 * Form controls.
 *
 * MUI's TextField already owns the label/description/error wiring that
 * previously had to be assembled by hand — `label`, `helperText` and `error`
 * produce the correct `id`, `aria-describedby` and `aria-invalid` between them.
 * These wrappers exist only to fix the props that should be consistent
 * everywhere, so no call site has to remember them.
 */

/**
 * `helperText` carries either the hint or the error, never both: MUI renders one
 * slot, and showing a hint under a red error message reads as contradictory
 * advice. The error wins, because it is the thing blocking the user.
 */
function helper(error?: string, hint?: string) {
  return error ?? hint ?? undefined;
}

export type FieldProps = Omit<TextFieldProps, "error" | "helperText"> & {
  error?: string;
  hint?: string;
};

export const TextInput = forwardRef<HTMLDivElement, FieldProps>(function TextInput(
  { error, hint, ...props },
  ref,
) {
  return (
    <TextField
      {...props}
      ref={ref}
      error={Boolean(error)}
      helperText={helper(error, hint)}
      slotProps={{
        inputLabel: { shrink: true },
        // role="alert" so a message appearing after a failed submit is
        // announced, not just seen.
        formHelperText: error ? { role: "alert" } : undefined,
        ...props.slotProps,
      }}
    />
  );
});

export const TextArea = forwardRef<HTMLDivElement, FieldProps>(function TextArea(
  { error, hint, ...props },
  ref,
) {
  return <TextInput {...props} ref={ref} error={error} hint={hint} multiline minRows={3} />;
});

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * A native `<select>`, not MUI's styled popup.
 *
 * Two reasons, both practical. React Hook Form's `register` works by attaching
 * a ref and listening for change events on a real form control; MUI's default
 * Select renders a button plus a portalled listbox, so it needs a `Controller`
 * wrapper to participate at all. And a native control is what mobile browsers
 * render as their own picker, which is better on a tablet on a plant floor.
 *
 * The cost is the styled menu, which buys nothing for lists of two or three
 * options.
 */
export const SelectInput = forwardRef<HTMLDivElement, FieldProps & { options: SelectOption[] }>(
  function SelectInput({ error, hint, options, ...props }, ref) {
    return (
      <TextInput
        {...props}
        ref={ref}
        error={error}
        hint={hint}
        select
        slotProps={{ ...props.slotProps, select: { native: true } }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </TextInput>
    );
  },
);

/**
 * A toolbar filter. No visible label — the surrounding context makes it obvious
 * — so an accessible name is required instead.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  minWidth = 150,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  minWidth?: number;
}) {
  return (
    <TextField
      select
      size="small"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth, width: "auto" }}
      slotProps={{
        select: { native: true },
        htmlInput: { "aria-label": label },
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </TextField>
  );
}
