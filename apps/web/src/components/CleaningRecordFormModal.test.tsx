import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CleaningRecordFormModal } from "./CleaningRecordFormModal";
import { ToastProvider } from "./ui/Toast";
import type { CleaningRecord } from "@/types/api";

/**
 * What the edit form sends is an audit-integrity concern, not a cosmetic one:
 * every field in the payload that differs from the stored value becomes a
 * permanent entry in the record's history. These tests pin the rule that only
 * fields the user actually edited are submitted.
 */

const createMutate = vi.fn().mockResolvedValue({ id: "record-1" });
const updateMutate = vi.fn().mockResolvedValue({ id: "record-1" });

vi.mock("@/hooks/useCleaningRecords", () => ({
  useCreateCleaningRecord: () => ({ mutateAsync: createMutate, isPending: false }),
  useUpdateCleaningRecord: () => ({ mutateAsync: updateMutate, isPending: false }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: "user-2", name: "David Chen", email: "david.chen@cleantrack.test", role: "QA" },
    isLoading: false,
    signup: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

/**
 * Seconds and milliseconds are the crux of the regression below: a
 * `datetime-local` input only holds minutes, so a stored timestamp cannot
 * round-trip through it unchanged.
 */
const record: CleaningRecord = {
  id: "record-1",
  equipmentId: "equipment-1",
  cleanedBy: "John Mathew",
  cleanedAt: "2026-08-20T09:11:39.207Z",
  method: "CIP",
  notes: "Routine cleaning.",
  status: "PENDING",
  createdAt: "2026-08-20T09:15:00.000Z",
  updatedAt: "2026-08-20T09:15:00.000Z",
};

function renderForm(props: Partial<Parameters<typeof CleaningRecordFormModal>[0]> = {}) {
  return render(
    <ToastProvider>
      <CleaningRecordFormModal
        open
        onClose={vi.fn()}
        equipmentId="equipment-1"
        record={record}
        {...props}
      />
    </ToastProvider>,
  );
}

/** The payload of the single expected call, asserting there was exactly one. */
function soleCallArg(mock: typeof updateMutate) {
  expect(mock).toHaveBeenCalledTimes(1);
  return mock.mock.calls[0]?.[0] as { id: string; input: Record<string, unknown> };
}

describe("CleaningRecordFormModal", () => {
  beforeEach(() => {
    createMutate.mockClear();
    updateMutate.mockClear();
  });

  it("sends nothing when the form is saved without any edit", async () => {
    const onClose = vi.fn();
    renderForm({ onClose });

    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updateMutate).not.toHaveBeenCalled();
  });

  it("sends only the edited field", async () => {
    renderForm();

    const method = screen.getByLabelText(/Method/);
    await userEvent.clear(method);
    await userEvent.type(method, "Manual Scrub");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalled());
    expect(soleCallArg(updateMutate).input).toEqual({ method: "Manual Scrub" });
  });

  /**
   * Regression: a `datetime-local` control is minute-precision, so loading
   * 09:11:39.207Z and submitting it back untouched yields 09:11:00.000Z. That is
   * a genuine change at the data layer, and the audit trail faithfully recorded
   * it — producing an entry that read "09:11 → 09:11" to the user. Untouched
   * controls must therefore send nothing at all.
   */
  it("never resubmits an untouched timestamp, whose seconds the input cannot hold", async () => {
    renderForm();

    const status = screen.getByLabelText(/Status/);
    await userEvent.selectOptions(status, "VERIFIED");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalled());

    const { input } = soleCallArg(updateMutate);
    expect(input).not.toHaveProperty("cleanedAt");
    expect(Object.keys(input)).toEqual(["status"]);
  });

  it("sends every field when creating, since nothing is stored yet", async () => {
    renderForm({ record: undefined });

    await userEvent.type(screen.getByLabelText(/Method/), "CIP");
    await userEvent.click(screen.getByRole("button", { name: "Add record" }));

    await waitFor(() => expect(createMutate).toHaveBeenCalled());
    expect(Object.keys(soleCallArg(createMutate) as object).sort()).toEqual([
      "cleanedAt",
      "cleanedBy",
      "method",
      "notes",
      "status",
    ]);
  });

  it("defaults a new record's operator to the acting user", async () => {
    renderForm({ record: undefined });

    expect(screen.getByLabelText(/Cleaned by/)).toHaveValue("David Chen");
  });

  it("blocks submission and reports the field when a required value is cleared", async () => {
    renderForm();

    await userEvent.clear(screen.getByLabelText(/Method/));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Method is required")).toBeInTheDocument();
    expect(updateMutate).not.toHaveBeenCalled();
  });

  it("stores cleared notes as null rather than an empty string", async () => {
    renderForm();

    await userEvent.clear(screen.getByLabelText(/Notes/));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(updateMutate).toHaveBeenCalled());
    expect(soleCallArg(updateMutate).input).toEqual({ notes: null });
  });
});
