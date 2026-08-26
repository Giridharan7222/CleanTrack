import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import {
  createCleaningRecord,
  getAuditHistory,
  listCleaningRecords,
  updateCleaningRecord,
  type CleaningRecordInput,
  type CleaningRecordListParams,
} from "@/services/cleaningRecords";

export function useCleaningRecords(equipmentId: string, params: CleaningRecordListParams) {
  return useQuery({
    queryKey: queryKeys.cleaningRecords.list(equipmentId, params),
    queryFn: ({ signal }) => listCleaningRecords(equipmentId, params, signal),
    enabled: Boolean(equipmentId),
    placeholderData: (previous) => previous,
  });
}

/** How many audit entries to fetch per request. */
const AUDIT_PAGE_SIZE = 10;

/**
 * Audit history, fetched a cursor page at a time.
 *
 * `useInfiniteQuery` rather than `useQuery` because the endpoint is
 * keyset-paginated: each response carries the cursor for the next one, which is
 * exactly the shape `getNextPageParam` expects. Pages accumulate, so "load
 * more" appends rather than replacing — which is what you want for a history
 * you are reading downwards through.
 */
export function useAuditHistory(recordId: string | null) {
  return useInfiniteQuery({
    queryKey: queryKeys.audit.forRecord(recordId ?? ""),
    queryFn: ({ pageParam, signal }) =>
      getAuditHistory(recordId!, { cursor: pageParam, limit: AUDIT_PAGE_SIZE }, signal),
    initialPageParam: null as string | null,
    // Returning undefined is how TanStack Query is told there is no next page,
    // which is what drives `hasNextPage`.
    getNextPageParam: (last) => last.cursor.nextCursor ?? undefined,
    enabled: Boolean(recordId),
  });
}

export function useCreateCleaningRecord(equipmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CleaningRecordInput) => createCleaningRecord(equipmentId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.cleaningRecords.forEquipment(equipmentId),
      });
      // The equipment list shows a per-row record count, which just changed.
      void queryClient.invalidateQueries({ queryKey: queryKeys.equipment.all });
    },
  });
}

export function useUpdateCleaningRecord(equipmentId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<CleaningRecordInput> }) =>
      updateCleaningRecord(id, input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.cleaningRecords.forEquipment(equipmentId),
      });
      // An edit may have written a new audit entry, so any open history for this
      // record is stale. (If nothing changed the API writes none — refetching
      // then simply returns the same list.)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.audit.forRecord(updated.id),
      });
    },
  });
}
