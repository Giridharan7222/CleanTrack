import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlineRounded";

/**
 * Loading, empty and error states.
 *
 * Skeleton rows rather than a spinner: the table's shape stays on screen while
 * data loads, so the layout does not jump when it arrives and the user can see
 * what is coming.
 */

/** Varying widths read as text rather than as a progress bar. */
const WIDTHS = ["70%", "45%", "55%", "40%", "50%", "30%"];

export function SkeletonRows({ rows = 6, columns }: { rows?: number; columns: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <TableRow key={rowIndex}>
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <TableCell key={columnIndex}>
              <Skeleton variant="text" width={WIDTHS[columnIndex % WIDTHS.length]} />
            </TableCell>
          ))}
        </TableRow>
      ))}
      <TableRow sx={{ visibility: "hidden", height: 0 }}>
        <TableCell colSpan={columns} sx={{ p: 0, border: 0 }} aria-live="polite">
          Loading…
        </TableCell>
      </TableRow>
    </>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Stack spacing={0.75} sx={{ alignItems: "center", py: 2, textAlign: "center" }}>
      <Typography variant="body1" sx={{ fontWeight: 500 }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
          {description}
        </Typography>
      )}
      {action && <Box sx={{ pt: 1.5 }}>{action}</Box>}
    </Stack>
  );
}

/**
 * Error state.
 *
 * Deliberately shows a fixed, human message rather than the server's — an
 * operator cannot act on "SequelizeDatabaseError", and retrying is the only
 * useful action for the failures that reach here.
 */
export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Stack spacing={0.75} sx={{ alignItems: "center", py: 2, textAlign: "center" }} role="alert">
      <Box
        sx={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          bgcolor: "error.light",
          color: "error.main",
          mb: 0.5,
        }}
      >
        <ErrorOutlineIcon fontSize="small" />
      </Box>
      <Typography variant="body1" sx={{ fontWeight: 500 }}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 380 }}>
          {description}
        </Typography>
      )}
      {onRetry && (
        <Button size="small" variant="outlined" onClick={onRetry} sx={{ mt: 1.5 }}>
          Try again
        </Button>
      )}
    </Stack>
  );
}

/** A full-width cell for rendering a state inside a table body. */
export function TableStateRow({ colSpan, children }: { colSpan: number; children: ReactNode }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} sx={{ py: 6, borderBottom: 0 }}>
        {children}
      </TableCell>
    </TableRow>
  );
}
