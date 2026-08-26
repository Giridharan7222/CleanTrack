import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pagination } from "./Pagination";

const meta = (overrides: Partial<Parameters<typeof Pagination>[0]["pagination"]> = {}) => ({
  page: 1,
  limit: 10,
  total: 47,
  totalPages: 5,
  ...overrides,
});

describe("Pagination", () => {
  it("shows the row range and total", () => {
    render(<Pagination pagination={meta()} onPageChange={vi.fn()} label="records" />);

    expect(screen.getByText("1–10")).toBeInTheDocument();
    expect(screen.getByText("47")).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 5/)).toBeInTheDocument();
  });

  it("caps the range at the total on the last, partial page", () => {
    render(<Pagination pagination={meta({ page: 5 })} onPageChange={vi.fn()} label="records" />);

    // Page 5 of 47 rows at 10 per page holds rows 41–47, not 41–50.
    expect(screen.getByText("41–47")).toBeInTheDocument();
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = render(
      <Pagination pagination={meta()} onPageChange={vi.fn()} label="records" />,
    );

    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();

    rerender(<Pagination pagination={meta({ page: 5 })} onPageChange={vi.fn()} label="records" />);

    expect(screen.getByRole("button", { name: "Previous page" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("requests the adjacent page when a control is used", async () => {
    const onPageChange = vi.fn();
    render(
      <Pagination pagination={meta({ page: 3 })} onPageChange={onPageChange} label="records" />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).toHaveBeenCalledWith(4);

    await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("renders nothing when there are no rows", () => {
    const { container } = render(
      <Pagination
        pagination={meta({ total: 0, totalPages: 0 })}
        onPageChange={vi.fn()}
        label="records"
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("hides the page controls when everything fits on one page", () => {
    render(
      <Pagination
        pagination={meta({ total: 6, totalPages: 1 })}
        onPageChange={vi.fn()}
        label="records"
      />,
    );

    expect(screen.getByText("1–6")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
  });
});
