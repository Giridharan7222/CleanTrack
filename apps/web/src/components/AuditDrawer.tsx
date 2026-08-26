import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { SidePanel } from "./ui/Panel";
import { StatusChip } from "./ui/StatusChip";
import { EmptyState, ErrorState } from "./ui/States";
import { AuditTimeline } from "./AuditTimeline";
import { useAuditHistory } from "@/hooks/useCleaningRecords";
import { formatDateTime } from "@/lib/format";
import type { CleaningRecord } from "@/types/api";

/**
 * The audit trail for one cleaning record, in a side panel.
 *
 * A drawer rather than a page so the record list stays visible behind it —
 * reviewing history is usually done while scanning a log, not as a destination
 * of its own.
 */

const SECTION_HEADING = {
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
  color: "text.disabled",
};

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "7.5rem 1fr" },
        columnGap: 1.5,
        rowGap: 0.25,
        py: 0.75,
        alignItems: "baseline",
      }}
    >
      <Typography component="dt" variant="caption" sx={SECTION_HEADING}>
        {label}
      </Typography>
      <Box component="dd" sx={{ m: 0, fontSize: "0.8125rem" }}>
        {children}
      </Box>
    </Box>
  );
}

export function AuditDrawer({
  record,
  onClose,
  onEdit,
}: {
  /** Null closes the drawer. */
  record: CleaningRecord | null;
  onClose: () => void;
  onEdit: (record: CleaningRecord) => void;
}) {
  const query = useAuditHistory(record?.id ?? null);
  // Cursor pages accumulate, so flatten them into one chronological list.
  const entries = query.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <SidePanel
      open={Boolean(record)}
      onClose={onClose}
      title="Cleaning record"
      description="Full change history for this record."
      footer={
        record ? (
          <>
            <Button variant="outlined" onClick={onClose}>
              Close
            </Button>
            <Button variant="contained" onClick={() => onEdit(record)}>
              Edit record
            </Button>
          </>
        ) : undefined
      }
    >
      {record && (
        <>
          <Box component="section" aria-labelledby="record-summary-heading">
            <Typography
              id="record-summary-heading"
              variant="caption"
              component="h3"
              sx={{ ...SECTION_HEADING, display: "block", mb: 0.75 }}
            >
              Current values
            </Typography>
            <Box
              component="dl"
              sx={{
                m: 0,
                px: 1.5,
                py: 0.5,
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: "#fafbfc",
                "& > *:not(:last-child)": { borderBottom: 1, borderColor: "divider" },
              }}
            >
              <SummaryRow label="Cleaned by">{record.cleanedBy}</SummaryRow>
              <SummaryRow label="Cleaned at">{formatDateTime(record.cleanedAt)}</SummaryRow>
              <SummaryRow label="Method">{record.method}</SummaryRow>
              <SummaryRow label="Status">
                <StatusChip status={record.status} />
              </SummaryRow>
              <SummaryRow label="Notes">
                {record.notes ?? (
                  <Typography
                    variant="body2"
                    component="span"
                    sx={{ color: "text.disabled", fontStyle: "italic" }}
                  >
                    Empty
                  </Typography>
                )}
              </SummaryRow>
            </Box>
          </Box>

          <Box component="section" aria-labelledby="audit-heading" sx={{ mt: 3 }}>
            <Stack
              direction="row"
              sx={{ justifyContent: "space-between", alignItems: "baseline", mb: 1.5 }}
            >
              <Typography id="audit-heading" variant="caption" component="h3" sx={SECTION_HEADING}>
                Audit trail
              </Typography>
              {entries.length > 0 && (
                <Typography variant="caption" color="text.disabled">
                  {/* How many are loaded, not how many exist. Keyset trades the
                      total away, and counting separately would give back the
                      work it exists to avoid. */}
                  {entries.length} entr{entries.length === 1 ? "y" : "ies"}
                  {query.hasNextPage ? " so far" : ""}
                </Typography>
              )}
            </Stack>

            {query.isPending && (
              <Stack spacing={2} aria-live="polite" aria-busy="true">
                <Box
                  sx={{
                    position: "absolute",
                    width: 1,
                    height: 1,
                    overflow: "hidden",
                    clip: "rect(0 0 0 0)",
                  }}
                >
                  Loading audit trail…
                </Box>
                {[0, 1, 2].map((index) => (
                  <Stack key={index} direction="row" spacing={1.75}>
                    <Skeleton
                      variant="circular"
                      width={14}
                      height={14}
                      sx={{ mt: 0.75, flexShrink: 0 }}
                    />
                    <Box sx={{ flex: 1 }}>
                      <Skeleton variant="text" width={180} />
                      <Skeleton variant="rounded" height={56} sx={{ mt: 1 }} />
                    </Box>
                  </Stack>
                ))}
              </Stack>
            )}

            {query.isError && (
              <ErrorState
                title="Unable to load the audit trail"
                description="The change history could not be loaded."
                onRetry={() => void query.refetch()}
              />
            )}

            {/* Not reachable in practice — creating a record always writes a
                CREATED entry — but an empty state beats a blank panel if it ever is. */}
            {query.isSuccess && entries.length === 0 && (
              <EmptyState title="No history recorded for this record." />
            )}

            {entries.length > 0 && <AuditTimeline entries={entries} />}

            {query.hasNextPage && (
              <Button
                fullWidth
                variant="outlined"
                size="small"
                sx={{ mt: 2 }}
                onClick={() => void query.fetchNextPage()}
                loading={query.isFetchingNextPage}
              >
                Load older entries
              </Button>
            )}
          </Box>
        </>
      )}
    </SidePanel>
  );
}
