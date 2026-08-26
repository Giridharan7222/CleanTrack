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

  /**
   * The controls used to be hidden when everything fit on one page. The effect
   * was that pagination looked missing from the product entirely, which is a
   * worse problem than a disabled button pair.
   */
  it("stays visible when everything fits on one page", () => {
    render(
      <Pagination
        pagination={meta({ total: 6, totalPages: 1 })}
        onPageChange={vi.fn()}
        label="records"
      />,
    );

    expect(screen.getByText("1–6")).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 1/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  });

  it("reports an empty collection without inventing a range", () => {
    render(
      <Pagination
        pagination={meta({ total: 0, totalPages: 0 })}
        onPageChange={vi.fn()}
        label="records"
      />,
    );

    expect(screen.getByText("No records")).toBeInTheDocument();
    // totalPages is 0 for an empty collection, but "Page 1 of 0" reads as broken.
    expect(screen.getByText(/Page 1 of 1/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  describe("rows per page", () => {
    it("is hidden unless the caller can handle a change", () => {
      render(<Pagination pagination={meta()} onPageChange={vi.fn()} label="records" />);

      expect(screen.queryByLabelText("Rows")).not.toBeInTheDocument();
    });

    it("shows the current page size and reports a new one", async () => {
      const onLimitChange = vi.fn();
      render(
        <Pagination
          pagination={meta()}
          onPageChange={vi.fn()}
          onLimitChange={onLimitChange}
          label="records"
        />,
      );

      const select = screen.getByLabelText("Rows");
      expect(select).toHaveValue("10");

      await userEvent.selectOptions(select, "50");
      expect(onLimitChange).toHaveBeenCalledWith(50);
    });

    /** Every option must be within the API's 1–100 limit, or it would 422. */
    it("offers only page sizes the API accepts", () => {
      render(
        <Pagination
          pagination={meta()}
          onPageChange={vi.fn()}
          onLimitChange={vi.fn()}
          label="records"
        />,
      );

      const sizes = screen
        .getAllByRole("option")
        .map((option) => Number((option as HTMLOptionElement).value));

      expect(sizes.every((size) => size >= 1 && size <= 100)).toBe(true);
    });
  });
});
