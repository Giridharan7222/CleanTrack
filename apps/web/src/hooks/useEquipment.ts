import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import {
  createEquipment,
  deleteEquipment,
  getEquipment,
  listEquipment,
  updateEquipment,
  type EquipmentInput,
  type EquipmentListParams,
} from "@/services/equipment";

export function useEquipmentList(params: EquipmentListParams) {
  return useQuery({
    queryKey: queryKeys.equipment.list(params),
    queryFn: ({ signal }) => listEquipment(params, signal),
    // Keeping the previous page on screen while the next one loads avoids the
    // table collapsing to skeletons on every page change, which reads as a
    // full reload rather than a step.
    placeholderData: (previous) => previous,
  });
}

export function useEquipment(id: string) {
  return useQuery({
    queryKey: queryKeys.equipment.detail(id),
    queryFn: ({ signal }) => getEquipment(id, signal),
    enabled: Boolean(id),
  });
}

export function useCreateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: EquipmentInput) => createEquipment(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.equipment.all });
    },
  });
}

export function useUpdateEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<EquipmentInput> }) =>
      updateEquipment(id, input),
    onSuccess: (updated) => {
      // Both the list (name/status/code may have changed) and this row's detail
      // cache are now stale.
      void queryClient.invalidateQueries({ queryKey: queryKeys.equipment.all });
      queryClient.setQueryData(queryKeys.equipment.detail(updated.id), updated);
    },
  });
}

export function useDeleteEquipment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteEquipment(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.equipment.all });
    },
  });
}
