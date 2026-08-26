import { api } from "./apiClient";
import type { Equipment, EquipmentStatus, Paginated } from "@/types/api";

/**
 * A `type` rather than an `interface` on purpose: only type aliases get an
 * implicit index signature, which is what lets these be passed straight to the
 * query-string builder and to React Query's key factory.
 */
export type EquipmentListParams = {
  page?: number;
  limit?: number;
  status?: EquipmentStatus | "";
  search?: string;
};

export function listEquipment(params: EquipmentListParams, signal?: AbortSignal) {
  return api.getPage<Equipment>("/equipment", { params, signal });
}

export function getEquipment(id: string, signal?: AbortSignal) {
  return api.get<Equipment>(`/equipment/${id}`, { signal });
}

export interface EquipmentInput {
  name: string;
  code: string;
  status: EquipmentStatus;
}

export function createEquipment(input: EquipmentInput) {
  return api.post<Equipment>("/equipment", input);
}

export function updateEquipment(id: string, input: Partial<EquipmentInput>) {
  return api.put<Equipment>(`/equipment/${id}`, input);
}

export function deleteEquipment(id: string) {
  return api.delete<void>(`/equipment/${id}`);
}

export type { Paginated };
