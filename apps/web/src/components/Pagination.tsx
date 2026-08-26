import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { PaginationMeta } from "@/types/api";

/**
 * Pagination controls.
 *
 * Shows the row range rather than only page numbers ("21–40 of 47"), because in
 * an operational log the useful question is usually "how far through am I", not
 * "which page index is this".
 *
 * The controls stay visible even when everything fits on one page. An earlier
 * version hid them, reasoning that a disabled Previous/Next pair under a short
 * table is noise — but the effect was that the feature looked missing, and "is
 * this broken?" is a worse outcome than a little redundancy. The rows-per-page
 * selector has to stay reachable for the same reason: it is what lets you page
 * through a short list at all.
 *
 * Not MUI's TablePagination: that control owns its own offset and uses a
 * zero-based page index, whereas here the page and limit live in the URL and
 * the server decides what is valid. Driving it would mean translating back and
 * forth for no gain.
 */

/** Every option is inside the API's 1–100 limit, so none can produce a 422. */
const PAGE_SIZES = [10, 20, 50, 100];

export function Pagination({
  pagination,
  onPageChange,
  onLimitChange,
  label,
}: {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  /** Omit to hide the rows-per-page selector. */
  onLimitChange?: (limit: number) => void;
  /** Plural noun for the row count, e.g. "records". */
  label: string;
}) {
  const { page, limit, total, totalPages } = pagination;

  const firstRow = total === 0 ? 0 : (page - 1) * limit + 1;
  const lastRow = Math.min(page * limit, total);

  return (
    <Box
      component="nav"
      aria-label={`${label} pagination`}
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        borderTop: 1,
        borderColor: "divider",
        px: 2,
        py: 1.25,
      }}
    >
      <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {total === 0 ? (
            <>No {label}</>
          ) : (
            <>
              <Box component="span" sx={{ fontWeight: 500, color: "text.primary" }}>
                {firstRow}–{lastRow}
              </Box>{" "}
              of{" "}
              <Box component="span" sx={{ fontWeight: 500, color: "text.primary" }}>
                {total}
              </Box>{" "}
              {label}
            </>
          )}
        </Typography>

        {onLimitChange && (
          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography
              variant="body2"
              component="label"
              htmlFor={`rows-per-page-${label}`}
              sx={{ color: "text.secondary" }}
            >
              Rows
            </Typography>
            <TextField
              id={`rows-per-page-${label}`}
              select
              size="small"
              value={limit}
              onChange={(event) => onLimitChange(Number(event.target.value))}
              slotProps={{ select: { native: true } }}
              sx={{ width: 82 }}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </TextField>
          </Stack>
        )}
      </Stack>

      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }} aria-live="polite">
          Page {page} of {Math.max(totalPages, 1)}
        </Typography>
        <Button
          size="small"
          variant="outlined"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          Previous
        </Button>
        <Button
          size="small"
          variant="outlined"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          Next
        </Button>
      </Stack>
    </Box>
  );
}
