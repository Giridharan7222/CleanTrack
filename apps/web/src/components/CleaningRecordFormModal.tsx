import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Overlay } from "./ui/Overlay";
import { Button } from "./ui/Button";
import { Field, Select, TextArea, TextInput } from "./ui/Field";
import { useToast } from "./ui/Toast";
import { useCreateCleaningRecord, useUpdateCleaningRecord } from "@/hooks/useCleaningRecords";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { fromDateTimeLocal, toDateTimeLocal } from "@/lib/format";
import { ApiError } from "@/services/apiClient";
import type { CleaningRecord } from "@/types/api";

/**
 * Add / edit a cleaning record.
 *
 * Mirrors the API's validation/cleaningRecord.schema.ts, including the rule that
 * a cleaning cannot be logged in the future.
 */

const schema = z.object({
  cleanedBy: z.string().trim().min(1, "Cleaned by is required").max(120, "Name is too long"),
  cleanedAt: z
    .string()
    .min(1, "Cleaned at is required")
    .refine((value) => !Number.isNaN(new Date(value).getTime()), {
      message: "Enter a valid date and time",
    })
    .refine((value) => new Date(value).getTime() <= Date.now() + 60_000, {
      message: "Cleaned at cannot be in the future",
    }),
  method: z.string().trim().min(1, "Method is required").max(80, "Method is too long"),
  notes: z.string().trim().max(2000, "Notes must be 2000 characters or fewer"),
  status: z.enum(["PENDING", "VERIFIED"]),
});

type FormValues = z.infer<typeof schema>;

/** Common methods, offered as suggestions without restricting free text. */
const METHOD_SUGGESTIONS = [
  "CIP",
  "Manual Scrub",
  "COP",
  "Solvent Rinse",
  "Steam Sterilisation",
] as const;

export function CleaningRecordFormModal({
  open,
  onClose,
  equipmentId,
  record,
}: {
  open: boolean;
  onClose: () => void;
  equipmentId: string;
  /** Present when editing; absent when creating. */
  record?: CleaningRecord;
}) {
  const toast = useToast();
  const { currentUser } = useCurrentUser();
  const createMutation = useCreateCleaningRecord(equipmentId);
  const updateMutation = useUpdateCleaningRecord(equipmentId);

  const isEditing = Boolean(record);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      cleanedBy: "",
      cleanedAt: "",
      method: "",
      notes: "",
      status: "PENDING",
    },
  });

  useEffect(() => {
    if (!open) return;

    reset(
      record
        ? {
            cleanedBy: record.cleanedBy,
            cleanedAt: toDateTimeLocal(record.cleanedAt),
            method: record.method,
            notes: record.notes ?? "",
            status: record.status,
          }
        : {
            // Defaulting to the acting user and "now" covers the common case —
            // logging a cleaning you just performed — without preventing either
            // from being changed.
            cleanedBy: currentUser?.name ?? "",
            cleanedAt: toDateTimeLocal(new Date()),
            method: "",
            notes: "",
            status: "PENDING",
          },
    );
  }, [open, record, currentUser, reset]);

  const onSubmit = handleSubmit(async (values) => {
    const payload = {
      cleanedBy: values.cleanedBy,
      cleanedAt: fromDateTimeLocal(values.cleanedAt),
      method: values.method,
      // An empty textarea means "no notes", which the API represents as null.
      // Sending "" would store an empty string and show up in the audit trail as
      // a change from null to "".
      notes: values.notes.trim() === "" ? null : values.notes,
      status: values.status,
    };

    try {
      if (record) {
        await updateMutation.mutateAsync({ id: record.id, input: payload });
        toast.success("Cleaning record updated");
      } else {
        await createMutation.mutateAsync(payload);
        toast.success("Cleaning record added");
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field in schema.shape) {
              setError(field as keyof FormValues, { message });
            }
          }
        } else {
          toast.error(error.message);
        }
        return;
      }
      toast.error("Something went wrong. Please try again.");
    }
  });

  const busy = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit cleaning record" : "Add cleaning record"}
      description={
        isEditing
          ? "Every change is recorded in the audit trail, attributed to you."
          : "Log a completed cleaning. This creates the first entry in the record's audit trail."
      }
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onSubmit} loading={busy}>
            {isEditing ? "Save changes" : "Add record"}
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <Field
            label="Cleaned by"
            required
            hint="The operator who performed the cleaning."
            error={errors.cleanedBy?.message}
          >
            {(ids) => <TextInput ids={ids} autoComplete="off" {...register("cleanedBy")} />}
          </Field>

          <Field label="Cleaned at" required error={errors.cleanedAt?.message}>
            {(ids) => <TextInput ids={ids} type="datetime-local" {...register("cleanedAt")} />}
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <Field label="Method" required error={errors.method?.message}>
            {(ids) => (
              <>
                <TextInput
                  ids={ids}
                  list="cleaning-methods"
                  placeholder="CIP"
                  autoComplete="off"
                  {...register("method")}
                />
                <datalist id="cleaning-methods">
                  {METHOD_SUGGESTIONS.map((method) => (
                    <option key={method} value={method} />
                  ))}
                </datalist>
              </>
            )}
          </Field>

          <Field label="Status" error={errors.status?.message}>
            {(ids) => (
              <Select ids={ids} {...register("status")}>
                <option value="PENDING">Pending</option>
                <option value="VERIFIED">Verified</option>
              </Select>
            )}
          </Field>
        </div>

        <Field label="Notes" hint="Optional — observations, deviations, follow-up actions." error={errors.notes?.message}>
          {(ids) => (
            <TextArea
              ids={ids}
              rows={4}
              placeholder="Rinse water conductivity within specification."
              {...register("notes")}
            />
          )}
        </Field>

        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Overlay>
  );
}
