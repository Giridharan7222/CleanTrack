import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuditTimeline } from "./AuditTimeline";
import type { AuditEntry } from "@/types/api";

/**
 * The audit panel is where the stored diff becomes something a person reads.
 * These tests pin the translation: no raw JSON, no internal identifiers, and
 * both sides of every change present.
 */

function entry(overrides: Partial<AuditEntry> = {}): AuditEntry {
  return {
    id: "audit-1",
    cleaningRecordId: "record-1",
    changedBy: "David Chen",
    changedById: "c0000000-0000-4000-8000-000000000002",
    changedAt: "2026-08-26T11:30:00.000Z",
    action: "UPDATED",
    changes: { method: { old: "CIP", new: "Manual Scrub" } },
    ...overrides,
  };
}

describe("AuditTimeline", () => {
  it("shows who made the change and what it was", () => {
    render(<AuditTimeline entries={[entry()]} />);

    expect(screen.getByText("David Chen")).toBeInTheDocument();
    expect(screen.getByText("Updated")).toBeInTheDocument();
    expect(screen.getByText("CIP")).toBeInTheDocument();
    expect(screen.getByText("Manual Scrub")).toBeInTheDocument();
  });

  it("renders field keys as human labels, not camelCase", () => {
    render(
      <AuditTimeline
        entries={[entry({ changes: { cleanedBy: { old: "John Mathew", new: "David Chen" } } })]}
      />,
    );

    expect(screen.getByText("Cleaned by")).toBeInTheDocument();
    expect(screen.queryByText("cleanedBy")).not.toBeInTheDocument();
  });

  it("renders enum values as words rather than raw constants", () => {
    render(
      <AuditTimeline
        entries={[entry({ changes: { status: { old: "PENDING", new: "VERIFIED" } } })]}
      />,
    );

    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.queryByText("PENDING")).not.toBeInTheDocument();
    expect(screen.queryByText("VERIFIED")).not.toBeInTheDocument();
  });

  it("labels a creation as Created and shows empty previous values", () => {
    render(
      <AuditTimeline
        entries={[
          entry({
            action: "CREATED",
            changes: {
              method: { old: null, new: "CIP" },
              status: { old: null, new: "PENDING" },
            },
          }),
        ]}
      />,
    );

    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.getAllByText("Empty")).toHaveLength(2);
    expect(screen.getByText("CIP")).toBeInTheDocument();
  });

  it("shows a cleared field as a transition to Empty", () => {
    render(
      <AuditTimeline
        entries={[entry({ changes: { notes: { old: "Residue observed.", new: null } } })]}
      />,
    );

    expect(screen.getByText("Residue observed.")).toBeInTheDocument();
    expect(screen.getByText("Empty")).toBeInTheDocument();
  });

  it("formats timestamps rather than showing raw ISO strings", () => {
    const { container } = render(<AuditTimeline entries={[entry()]} />);

    expect(container.textContent).not.toContain("2026-08-26T11:30:00.000Z");
    // The machine-readable value stays available on the <time> element.
    expect(container.querySelector("time")).toHaveAttribute("dateTime", "2026-08-26T11:30:00.000Z");
  });

  it("never renders the raw changes JSON", () => {
    const { container } = render(<AuditTimeline entries={[entry()]} />);

    expect(container.textContent).not.toContain('"old"');
    expect(container.textContent).not.toContain('"new"');
    expect(container.textContent).not.toContain("{");
  });

  it("announces the transition to screen readers", () => {
    render(<AuditTimeline entries={[entry()]} />);

    // The arrow is decorative; "changed to" is what gets read aloud.
    expect(screen.getByText("changed to")).toBeInTheDocument();
  });

  /**
   * Postgres JSONB returns keys sorted by length then alphabetically, not in
   * the order they were written. Without re-sorting, the panel would list
   * "Notes, Method, Status, Cleaned at, Cleaned by" — an order with no meaning
   * to the reader.
   */
  it("presents fields in a logical order regardless of the order the API returns", () => {
    render(
      <AuditTimeline
        entries={[
          entry({
            action: "CREATED",
            // Exactly the key order Postgres hands back.
            changes: {
              notes: { old: null, new: "A note" },
              method: { old: null, new: "CIP" },
              status: { old: null, new: "PENDING" },
              cleanedAt: { old: null, new: "2026-08-20T09:30:00.000Z" },
              cleanedBy: { old: null, new: "John Mathew" },
            },
          }),
        ]}
      />,
    );

    const labels = screen.getAllByRole("term").map((node) => node.textContent);

    expect(labels).toEqual(["Cleaned by", "Cleaned at", "Method", "Notes", "Status"]);
  });

  it("renders one entry per event, newest first as supplied", () => {
    render(
      <AuditTimeline
        entries={[
          entry({ id: "a", changedBy: "David Chen" }),
          entry({ id: "b", changedBy: "Priya Nair", action: "CREATED" }),
        ]}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("Priya Nair")).toBeInTheDocument();
  });
});
