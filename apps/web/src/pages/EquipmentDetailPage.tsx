import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { PageBreadcrumbs, PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { CleaningRecordFormModal } from "@/components/CleaningRecordFormModal";
import { AuditDrawer } from "@/components/AuditDrawer";
import { StatusChip } from "@/components/ui/StatusChip";
import { FilterSelect } from "@/components/ui/FormField";
import { EmptyState, ErrorState, SkeletonRows, TableStateRow } from "@/components/ui/States";
import { useCleaningRecords } from "@/hooks/useCleaningRecords";
import { useEquipment } from "@/hooks/useEquipment";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { CleaningRecord, CleaningStatus } from "@/types/api";

const COLUMN_COUNT = 6;
const DEFAULT_PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "VERIFIED", label: "Verified" },
];

export function EquipmentDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") ?? 1);
  const limit = Number(searchParams.get("limit") ?? DEFAULT_PAGE_SIZE);
  const status = (searchParams.get("status") ?? "") as CleaningStatus | "";

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CleaningRecord | undefined>();
  const [viewing, setViewing] = useState<CleaningRecord | null>(null);

  const equipmentQuery = useEquipment(id);
  const recordsQuery = useCleaningRecords(id, { page, limit, status });

  function updateParam(key: string, value: string) {
    setSearchParams((params) => {
      if (value) params.set(key, value);
      else params.delete(key);
      if (key !== "page") params.delete("page");
      return params;
    });
  }

  function openCreate() {
    setEditing(undefined);
    setFormOpen(true);
  }

  function openEdit(record: CleaningRecord) {
    setViewing(null);
    setEditing(record);
    setFormOpen(true);
  }

  const equipment = equipmentQuery.data;
  const rows = recordsQuery.data?.data ?? [];

  if (equipmentQuery.isError) {
    return (
      <>
        <PageBreadcrumbs
          items={[{ label: "Equipment", to: "/equipment" }, { label: "Not found" }]}
        />
        <Paper variant="outlined" sx={{ py: 5 }}>
          <ErrorState
            title="Unable to load this equipment"
            description="It may have been deleted, or the API is unreachable."
            onRetry={() => void equipmentQuery.refetch()}
          />
        </Paper>
      </>
    );
  }

  return (
    <>
      <PageBreadcrumbs
        items={[{ label: "Equipment", to: "/equipment" }, { label: equipment?.name ?? "Loading…" }]}
      />

      <PageHeader
        title={
          equipment?.name ?? (
            <Skeleton variant="text" width={220} sx={{ display: "inline-block" }} />
          )
        }
        meta={
          equipment && (
            <>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}
              >
                {equipment.code}
              </Typography>
              <StatusChip status={equipment.status} />
            </>
          )
        }
        description="Cleaning records for this equipment. Select a record to view its full change history."
        actions={
          <Button variant="contained" onClick={openCreate} disabled={!equipment}>
            Add cleaning record
          </Button>
        }
      />

      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
        <FilterSelect
          label="Filter records by status"
          value={status}
          onChange={(value) => updateParam("status", value)}
          options={STATUS_OPTIONS}
        />
        {status && (
          <Button size="small" onClick={() => updateParam("status", "")}>
            Clear filter
          </Button>
        )}
      </Stack>

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        <TableContainer>
          <Table sx={{ minWidth: 760 }} aria-label="Cleaning records">
            <TableHead>
              <TableRow>
                <TableCell>Cleaned at</TableCell>
                <TableCell>Cleaned by</TableCell>
                <TableCell>Method</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {recordsQuery.isPending && <SkeletonRows columns={COLUMN_COUNT} />}

              {recordsQuery.isError && (
                <TableStateRow colSpan={COLUMN_COUNT}>
                  <ErrorState
                    title="Unable to load cleaning records"
                    description="The cleaning log could not be loaded. Check that the API is running and try again."
                    onRetry={() => void recordsQuery.refetch()}
                  />
                </TableStateRow>
              )}

              {recordsQuery.isSuccess && rows.length === 0 && (
                <TableStateRow colSpan={COLUMN_COUNT}>
                  <EmptyState
                    title={status ? "No records match this filter" : "No cleaning records yet"}
                    description={
                      status
                        ? "Try a different status, or clear the filter to see every record."
                        : "Create the first cleaning record for this equipment."
                    }
                    action={
                      status ? (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => updateParam("status", "")}
                        >
                          Clear filter
                        </Button>
                      ) : (
                        <Button size="small" variant="contained" onClick={openCreate}>
                          Add cleaning record
                        </Button>
                      )
                    }
                  />
                </TableStateRow>
              )}

              {rows.map((record) => (
                <TableRow key={record.id} hover>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {formatDateTime(record.cleanedAt)}
                  </TableCell>
                  <TableCell sx={{ color: "text.secondary" }}>{record.cleanedBy}</TableCell>
                  <TableCell>{record.method}</TableCell>
                  <TableCell>
                    <StatusChip status={record.status} />
                  </TableCell>
                  <TableCell sx={{ color: "text.secondary" }}>
                    <Tooltip title={new Date(record.updatedAt).toString()}>
                      <span>{formatRelative(record.updatedAt)}</span>
                    </Tooltip>
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                      <Button
                        size="small"
                        onClick={() => setViewing(record)}
                        aria-label={`View audit trail for the record cleaned at ${formatDateTime(record.cleanedAt)}`}
                      >
                        Audit trail
                      </Button>
                      <Button
                        size="small"
                        onClick={() => openEdit(record)}
                        aria-label={`Edit the record cleaned at ${formatDateTime(record.cleanedAt)}`}
                      >
                        Edit
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {recordsQuery.data && (
          <Box>
            <Pagination
              pagination={recordsQuery.data.pagination}
              onPageChange={(next) => updateParam("page", String(next))}
              onLimitChange={(next) => updateParam("limit", String(next))}
              label="records"
            />
          </Box>
        )}
      </Paper>

      <CleaningRecordFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        equipmentId={id}
        record={editing}
      />

      <AuditDrawer record={viewing} onClose={() => setViewing(null)} onEdit={openEdit} />
    </>
  );
}
