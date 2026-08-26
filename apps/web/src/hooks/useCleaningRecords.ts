import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

export function useAuditHistory(recordId: string | null) {
  return useQuery({
    queryKey: queryKeys.audit.forRecord(recordId ?? ""),
    queryFn: ({ signal }) => getAuditHistory(recordId!, { page: 1 }, signal),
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
