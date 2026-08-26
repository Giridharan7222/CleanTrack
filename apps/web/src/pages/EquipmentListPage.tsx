import { useEffect, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Tooltip from "@mui/material/Tooltip";
import SearchIcon from "@mui/icons-material/Search";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { EquipmentFormModal } from "@/components/EquipmentFormModal";
import { StatusChip } from "@/components/ui/StatusChip";
import { FilterSelect } from "@/components/ui/FormField";
import { EmptyState, ErrorState, SkeletonRows, TableStateRow } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { useDeleteEquipment, useEquipmentList } from "@/hooks/useEquipment";
import { formatRelative } from "@/lib/format";
import { ApiError } from "@/services/apiClient";
import type { Equipment, EquipmentStatus } from "@/types/api";

const COLUMN_COUNT = 6;
const DEFAULT_PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "RETIRED", label: "Retired" },
];

export function EquipmentListPage() {
  const toast = useToast();

  // Filters live in the URL so a filtered view is shareable and survives a
  // reload or a back navigation from a detail page.
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? 1);
  // Rows-per-page lives in the URL alongside the page, so a link carries the
  // whole view rather than half of it.
  const limit = Number(searchParams.get("limit") ?? DEFAULT_PAGE_SIZE);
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

  const query = useEquipmentList({ page, limit, status, search });
  const deleteMutation = useDeleteEquipment();

  function updateParam(key: string, value: string) {
    setSearchParams((params) => {
      if (value) params.set(key, value);
      else params.delete(key);
      if (key !== "page") params.delete("page");
      return params;
    });
  }

  function clearFilters() {
    setSearchInput("");
    setSearchParams({});
  }

  function openCreate() {
    setEditing(undefined);
    setFormOpen(true);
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
          <Button variant="contained" onClick={openCreate}>
            Add equipment
          </Button>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <TextField
          type="search"
          size="small"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search name or code…"
          className="w-70"
          slotProps={{
            htmlInput: { "aria-label": "Search equipment by name or code" },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" sx={{ color: "text.disabled" }} />
                </InputAdornment>
              ),
            },
          }}
        />

        <FilterSelect
          label="Filter by status"
          value={status}
          onChange={(value) => updateParam("status", value)}
          options={STATUS_OPTIONS}
        />

        {isFiltered && (
          <Button size="small" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>

      <Paper variant="outlined" sx={{ overflow: "hidden" }}>
        {/* The table scrolls horizontally on narrow viewports rather than
            reflowing — a dense operational table is more useful scrolled than
            stacked into unreadable fragments. */}
        <TableContainer>
          <Table sx={{ minWidth: 720 }} aria-label="Equipment">
            <TableHead>
              <TableRow>
                <TableCell>Equipment</TableCell>
                <TableCell>Code</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Cleaning records</TableCell>
                <TableCell>Updated</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {query.isPending && <SkeletonRows columns={COLUMN_COUNT} />}

              {query.isError && (
                <TableStateRow colSpan={COLUMN_COUNT}>
                  <ErrorState
                    title="Unable to load equipment"
                    description="The equipment list could not be loaded. Check that the API is running and try again."
                    onRetry={() => void query.refetch()}
                  />
                </TableStateRow>
              )}

              {query.isSuccess && rows.length === 0 && (
                <TableStateRow colSpan={COLUMN_COUNT}>
                  <EmptyState
                    title={isFiltered ? "No equipment matches these filters" : "No equipment yet"}
                    description={
                      isFiltered
                        ? "Try a different search term or clear the status filter."
                        : "Add the first piece of equipment to start logging cleaning records."
                    }
                    action={
                      isFiltered ? (
                        <Button size="small" variant="outlined" onClick={clearFilters}>
                          Clear filters
                        </Button>
                      ) : (
                        <Button size="small" variant="contained" onClick={openCreate}>
                          Add equipment
                        </Button>
                      )
                    }
                  />
                </TableStateRow>
              )}

              {rows.map((equipment) => (
                <TableRow key={equipment.id} hover>
                  <TableCell>
                    <Link
                      component={RouterLink}
                      to={`/equipment/${equipment.id}`}
                      sx={{
                        fontWeight: 500,
                        color: "text.primary",
                        "&:hover": { color: "primary.main" },
                      }}
                    >
                      {equipment.name}
                    </Link>
                  </TableCell>
                  <TableCell className="font-mono text-ink-muted">{equipment.code}</TableCell>
                  <TableCell>
                    <StatusChip status={equipment.status} />
                  </TableCell>
                  <TableCell align="right" className="text-ink-muted">
                    {equipment.cleaningRecordCount ?? 0}
                  </TableCell>
                  <TableCell className="text-ink-muted">
                    <Tooltip title={new Date(equipment.updatedAt).toString()}>
                      <span>{formatRelative(equipment.updatedAt)}</span>
                    </Tooltip>
                  </TableCell>
                  <TableCell align="right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="small"
                        onClick={() => {
                          setEditing(equipment);
                          setFormOpen(true);
                        }}
                        aria-label={`Edit ${equipment.name}`}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        onClick={() => void handleDelete(equipment)}
                        disabled={deleteMutation.isPending}
                        aria-label={`Delete ${equipment.name}`}
                      >
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {query.data && (
          <Pagination
            pagination={query.data.pagination}
            onPageChange={(next) => updateParam("page", String(next))}
            // Changing the page size resets to page 1 — staying on page 4 while
            // the pages get bigger would land the user somewhere arbitrary.
            onLimitChange={(next) => updateParam("limit", String(next))}
            label="equipment"
          />
        )}
      </Paper>

      <EquipmentFormModal open={formOpen} onClose={() => setFormOpen(false)} equipment={editing} />
    </>
  );
}
