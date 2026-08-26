import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { EquipmentFormModal } from "@/components/EquipmentFormModal";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { FilterSelect } from "@/components/ui/Field";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/States";
import { Table, TableWrap, TBody, TD, TDFull, TH, THead, TR } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { useDeleteEquipment, useEquipmentList } from "@/hooks/useEquipment";
import { formatRelative } from "@/lib/format";
import { ApiError } from "@/services/apiClient";
import type { Equipment, EquipmentStatus } from "@/types/api";

const COLUMN_COUNT = 6;
const PAGE_SIZE = 20;

export function EquipmentListPage() {
  const toast = useToast();

  // Filters live in the URL so a filtered view is shareable and survives a
  // reload or a back navigation from a detail page.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? 1);
  const status = (searchParams.get("status") ?? "") as EquipmentStatus | "";
  const search = searchParams.get("search") ?? "";

  const [searchInput, setSearchInput] = useState(search);
  const [editing, setEditing] = useState<Equipment | undefined>();
  const [formOpen, setFormOpen] = useState(false);

  // Debounced search: one request when typing pauses, rather than one per
  // keystroke hitting an ILIKE query.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput === search) return;
      setSearchParams(
        (params) => {
          if (searchInput) params.set("search", searchInput);
          else params.delete("search");
          params.delete("page"); // a new search starts at page 1
          return params;
        },
        { replace: true },
      );
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, search, setSearchParams]);

  const query = useEquipmentList({ page, limit: PAGE_SIZE, status, search });
  const deleteMutation = useDeleteEquipment();

  function updateParam(key: string, value: string) {
    setSearchParams((params) => {
      if (value) params.set(key, value);
      else params.delete(key);
      if (key !== "page") params.delete("page");
      return params;
    });
  }

  async function handleDelete(equipment: Equipment) {
    // Deleting equipment is irreversible and the API refuses it once cleaning
    // records exist, so confirm before even attempting it.
    const confirmed = window.confirm(
      `Delete ${equipment.name} (${equipment.code})?\n\nThis cannot be undone. Equipment with cleaning records cannot be deleted — retire it instead.`,
    );
    if (!confirmed) return;

    try {
      await deleteMutation.mutateAsync(equipment.id);
      toast.success(`${equipment.name} deleted`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Unable to delete this equipment.");
    }
  }

  const rows = query.data?.data ?? [];
  const isFiltered = Boolean(status || search);

  return (
    <>
      <PageHeader
        title="Equipment"
        description="Manufacturing equipment that requires cleaning between production runs. Select a machine to review or log its cleaning records."
        actions={
          <Button
            variant="primary"
            onClick={() => {
              setEditing(undefined);
              setFormOpen(true);
            }}
          >
            Add equipment
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 max-w-xs">
          <label htmlFor="equipment-search" className="sr-only">
            Search equipment by name or code
          </label>
          <input
            id="equipment-search"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name or code…"
            className="h-9 w-full rounded-[--radius-control] border border-strong bg-surface pr-2.5 pl-8 text-sm text-ink placeholder:text-ink-faint hover:border-ink-faint"
          />
          <svg
            viewBox="0 0 16 16"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-faint"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="m10.5 10.5 3 3"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <FilterSelect
          aria-label="Filter by status"
          value={status}
          onChange={(event) => updateParam("status", event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="RETIRED">Retired</option>
        </FilterSelect>

        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setSearchParams({});
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      <TableWrap>
        <Table caption="Equipment">
          <THead>
            <TH>Equipment</TH>
            <TH>Code</TH>
            <TH>Status</TH>
            <TH className="text-right">Cleaning records</TH>
            <TH>Updated</TH>
            <TH className="text-right">Actions</TH>
          </THead>

          <TBody>
            {query.isPending && <SkeletonRows columns={COLUMN_COUNT} />}

            {query.isError && (
              <TDFull colSpan={COLUMN_COUNT}>
                <ErrorState
                  title="Unable to load equipment"
                  description="The equipment list could not be loaded. Check that the API is running and try again."
                  onRetry={() => void query.refetch()}
                />
              </TDFull>
            )}

            {query.isSuccess && rows.length === 0 && (
              <TDFull colSpan={COLUMN_COUNT}>
                <EmptyState
                  title={isFiltered ? "No equipment matches these filters" : "No equipment yet"}
                  description={
                    isFiltered
                      ? "Try a different search term or clear the status filter."
                      : "Add the first piece of equipment to start logging cleaning records."
                  }
                  action={
                    isFiltered ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSearchInput("");
                          setSearchParams({});
                        }}
                      >
                        Clear filters
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setEditing(undefined);
                          setFormOpen(true);
                        }}
                      >
                        Add equipment
                      </Button>
                    )
                  }
                />
              </TDFull>
            )}

            {rows.map((equipment) => (
              <TR key={equipment.id}>
                <TD>
                  <Link
                    to={`/equipment/${equipment.id}`}
                    className="font-medium text-ink hover:text-primary hover:underline"
                  >
                    {equipment.name}
                  </Link>
                </TD>
                <TD className="font-mono text-[13px] text-ink-muted">{equipment.code}</TD>
                <TD>
                  <StatusBadge status={equipment.status} />
                </TD>
                <TD className="text-right tabular-nums text-ink-muted">
                  {equipment.cleaningRecordCount ?? 0}
                </TD>
                <TD className="text-ink-muted" title={new Date(equipment.updatedAt).toString()}>
                  {formatRelative(equipment.updatedAt)}
                </TD>
                <TD>
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditing(equipment);
                        setFormOpen(true);
                      }}
                      aria-label={`Edit ${equipment.name}`}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleDelete(equipment)}
                      disabled={deleteMutation.isPending}
                      aria-label={`Delete ${equipment.name}`}
                      className="hover:text-danger"
                    >
                      Delete
                    </Button>
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>

        {query.data && (
          <Pagination
            pagination={query.data.pagination}
            onPageChange={(next) => updateParam("page", String(next))}
            label="equipment"
          />
        )}
      </TableWrap>

      <EquipmentFormModal open={formOpen} onClose={() => setFormOpen(false)} equipment={editing} />
    </>
  );
}
