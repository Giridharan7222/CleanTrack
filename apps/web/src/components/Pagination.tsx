import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { PaginationMeta } from "@/types/api";

/**
 * Pagination controls.
 *
 * Shows the row range rather than only page numbers ("21–40 of 47"), because in
 * an operational log the useful question is usually "how far through am I", not
 * "which page index is this".
 *
 * Not MUI's TablePagination: that control is built around a rows-per-page
 * selector and an offset the component owns, whereas here the page lives in the
 * URL and the server decides the limit. Driving it would mean translating back
 * and forth for no gain.
 */
export function Pagination({
  pagination,
  onPageChange,
  label,
}: {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  /** Plural noun for the row count, e.g. "records". */
  label: string;
}) {
  const { page, limit, total, totalPages } = pagination;

  // Nothing to page through — a disabled control here would be noise.
  if (total === 0) return null;

  const firstRow = (page - 1) * limit + 1;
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
      <Typography variant="body2" color="text.secondary">
        <Box component="span" sx={{ fontWeight: 500, color: "text.primary" }}>
          {firstRow}–{lastRow}
        </Box>{" "}
        of{" "}
        <Box component="span" sx={{ fontWeight: 500, color: "text.primary" }}>
          {total}
        </Box>{" "}
        {label}
      </Typography>

      {totalPages > 1 && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="body2" color="text.secondary" aria-live="polite">
            Page {page} of {totalPages}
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
      )}
    </Box>
  );
}
