import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Breadcrumbs, PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { CleaningRecordFormModal } from "@/components/CleaningRecordFormModal";
import { AuditDrawer } from "@/components/AuditDrawer";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { FilterSelect } from "@/components/ui/Field";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/States";
import { Table, TableWrap, TBody, TD, TDFull, TH, THead, TR } from "@/components/ui/Table";
import { useCleaningRecords } from "@/hooks/useCleaningRecords";
import { useEquipment } from "@/hooks/useEquipment";
import { formatDateTime, formatRelative } from "@/lib/format";
import type { CleaningRecord, CleaningStatus } from "@/types/api";

const COLUMN_COUNT = 6;
const PAGE_SIZE = 20;

export function EquipmentDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") ?? 1);
  const status = (searchParams.get("status") ?? "") as CleaningStatus | "";

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CleaningRecord | undefined>();
  const [viewing, setViewing] = useState<CleaningRecord | null>(null);

  const equipmentQuery = useEquipment(id);
  const recordsQuery = useCleaningRecords(id, { page, limit: PAGE_SIZE, status });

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
        <Breadcrumbs items={[{ label: "Equipment", to: "/equipment" }, { label: "Not found" }]} />
        <div className="rounded-lg border border-subtle bg-surface py-10">
          <ErrorState
            title="Unable to load this equipment"
            description="It may have been deleted, or the API is unreachable."
            onRetry={() => void equipmentQuery.refetch()}
          />
        </div>
      </>
    );
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Equipment", to: "/equipment" },
          { label: equipment?.name ?? "Loading…" },
        ]}
      />

      <PageHeader
        title={
          equipment?.name ?? (
            <span className="inline-block h-6 w-52 animate-pulse rounded bg-surface-sunken align-middle" />
          )
        }
        meta={
          equipment && (
            <>
              <span className="font-mono text-[13px] text-ink-muted">{equipment.code}</span>
              <StatusBadge status={equipment.status} />
            </>
          )
        }
        description="Cleaning records for this equipment. Select a record to view its full change history."
        actions={
          <Button variant="primary" onClick={openCreate} disabled={!equipment}>
            Add cleaning record
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <FilterSelect
          aria-label="Filter records by status"
          value={status}
          onChange={(event) => updateParam("status", event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="VERIFIED">Verified</option>
        </FilterSelect>

        {status && (
          <Button variant="ghost" size="sm" onClick={() => updateParam("status", "")}>
            Clear filter
          </Button>
        )}
      </div>

      <TableWrap>
        <Table caption="Cleaning records">
          <THead>
            <TH>Cleaned at</TH>
            <TH>Cleaned by</TH>
            <TH>Method</TH>
            <TH>Status</TH>
            <TH>Updated</TH>
            <TH className="text-right">Actions</TH>
          </THead>

          <TBody>
            {recordsQuery.isPending && <SkeletonRows columns={COLUMN_COUNT} />}

            {recordsQuery.isError && (
              <TDFull colSpan={COLUMN_COUNT}>
                <ErrorState
                  title="Unable to load cleaning records"
                  description="The cleaning log could not be loaded. Check that the API is running and try again."
                  onRetry={() => void recordsQuery.refetch()}
                />
              </TDFull>
            )}

            {recordsQuery.isSuccess && rows.length === 0 && (
              <TDFull colSpan={COLUMN_COUNT}>
                <EmptyState
                  title={status ? "No records match this filter" : "No cleaning records yet"}
                  description={
                    status
                      ? "Try a different status, or clear the filter to see every record."
                      : "Create the first cleaning record for this equipment."
                  }
                  action={
                    status ? (
                      <Button size="sm" onClick={() => updateParam("status", "")}>
                        Clear filter
                      </Button>
                    ) : (
                      <Button variant="primary" size="sm" onClick={openCreate}>
                        Add cleaning record
                      </Button>
                    )
                  }
                />
              </TDFull>
            )}

            {rows.map((record) => (
              <TR key={record.id}>
                <TD className="whitespace-nowrap">{formatDateTime(record.cleanedAt)}</TD>
                <TD className="text-ink-muted">{record.cleanedBy}</TD>
                <TD>{record.method}</TD>
                <TD>
                  <StatusBadge status={record.status} />
                </TD>
                <TD className="text-ink-muted" title={new Date(record.updatedAt).toString()}>
                  {formatRelative(record.updatedAt)}
                </TD>
                <TD>
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setViewing(record)}
                      aria-label={`View audit trail for the record cleaned at ${formatDateTime(record.cleanedAt)}`}
                    >
                      Audit trail
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => openEdit(record)}
                      aria-label={`Edit the record cleaned at ${formatDateTime(record.cleanedAt)}`}
                    >
                      Edit
                    </Button>
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>

        {recordsQuery.data && (
          <Pagination
            pagination={recordsQuery.data.pagination}
            onPageChange={(next) => updateParam("page", String(next))}
            label="records"
          />
        )}
      </TableWrap>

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
