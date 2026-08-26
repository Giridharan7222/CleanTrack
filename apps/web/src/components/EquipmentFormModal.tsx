import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Overlay } from "./ui/Overlay";
import { Button } from "./ui/Button";
import { Field, Select, TextInput } from "./ui/Field";
import { useToast } from "./ui/Toast";
import { useCreateEquipment, useUpdateEquipment } from "@/hooks/useEquipment";
import { ApiError } from "@/services/apiClient";
import type { Equipment } from "@/types/api";

/**
 * Add / edit equipment.
 *
 * The schema mirrors the API's validation/equipment.schema.ts. Duplicating the
 * rules is a deliberate trade: client-side validation gives immediate feedback
 * without a round trip, while the server stays the authority — a mismatch shows
 * up as a 422 that this form renders per field, so the two cannot silently drift.
 */

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
  code: z.string().trim().min(1, "Code is required").max(40, "Code is too long"),
  status: z.enum(["ACTIVE", "RETIRED"]),
});

type FormValues = z.infer<typeof schema>;

export function EquipmentFormModal({
  open,
  onClose,
  equipment,
}: {
  open: boolean;
  onClose: () => void;
  /** Present when editing; absent when creating. */
  equipment?: Equipment;
}) {
  const toast = useToast();
  const createMutation = useCreateEquipment();
  const updateMutation = useUpdateEquipment();

  const isEditing = Boolean(equipment);
  const mutation = isEditing ? updateMutation : createMutation;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", code: "", status: "ACTIVE" },
  });

  // Repopulate whenever the dialog opens, so editing a different row does not
  // show the previous row's values.
  useEffect(() => {
    if (!open) return;
    reset(
      equipment
        ? { name: equipment.name, code: equipment.code, status: equipment.status }
        : { name: "", code: "", status: "ACTIVE" },
    );
  }, [open, equipment, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      if (equipment) {
        // Only the edited fields, so saving an unchanged form does not bump
        // updated_at and make the list report a change that never happened.
        const patch = Object.fromEntries(
          (Object.keys(values) as Array<keyof FormValues>)
            .filter((field) => dirtyFields[field])
            .map((field) => [field, values[field]]),
        );

        if (Object.keys(patch).length === 0) {
          onClose();
          return;
        }

        await updateMutation.mutateAsync({ id: equipment.id, input: patch });
        toast.success(`${values.name} updated`);
      } else {
        await createMutation.mutateAsync(values);
        toast.success(`${values.name} added`);
      }
      onClose();
    } catch (error) {
      if (error instanceof ApiError) {
        // Map server-side field errors back onto the form so they appear under
        // the offending input — and crucially, leave the user's input in place
        // rather than clearing a form they now have to retype.
        if (error.fields) {
          for (const [field, message] of Object.entries(error.fields)) {
            if (field === "name" || field === "code" || field === "status") {
              setError(field, { message });
            }
          }
        }
        // A duplicate code has no field map, so surface it on the field it means.
        if (error.code === "CONFLICT") {
          setError("code", { message: "This code is already in use" });
        } else if (!error.fields) {
          toast.error(error.message);
        }
        return;
      }
      toast.error("Something went wrong. Please try again.");
    }
  });

  const busy = isSubmitting || mutation.isPending;

  return (
    <Overlay
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit equipment" : "Add equipment"}
      description={
        isEditing
          ? "Update the equipment's details."
          : "Register a piece of equipment that requires cleaning between production runs."
      }
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onSubmit} loading={busy}>
            {isEditing ? "Save changes" : "Add equipment"}
          </Button>
        </>
      }
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <Field label="Name" required error={errors.name?.message}>
          {(ids) => (
            <TextInput
              ids={ids}
              placeholder="Mixing Machine A"
              autoComplete="off"
              {...register("name")}
            />
          )}
        </Field>

        <Field
          label="Code"
          required
          hint="The identifier used on the plant floor. Stored in uppercase."
          error={errors.code?.message}
        >
          {(ids) => (
            <TextInput
              ids={ids}
              placeholder="MIX-001"
              autoComplete="off"
              className="font-mono uppercase"
              {...register("code")}
            />
          )}
        </Field>

        <Field
          label="Status"
          hint="Retired equipment stays visible with its full history, but is out of service."
          error={errors.status?.message}
        >
          {(ids) => (
            <Select ids={ids} {...register("status")}>
              <option value="ACTIVE">Active</option>
              <option value="RETIRED">Retired</option>
            </Select>
          )}
        </Field>

        {/* Lets Enter submit the form without a visible duplicate button. */}
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Overlay>
  );
}
