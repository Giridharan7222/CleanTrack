import { api } from "./apiClient";
import type { AuditEntry, CleaningRecord, CleaningStatus } from "@/types/api";

/** A `type`, not an `interface` — see the note in services/equipment.ts. */
export type CleaningRecordListParams = {
  page?: number;
  limit?: number;
  status?: CleaningStatus | "";
};

export function listCleaningRecords(
  equipmentId: string,
  params: CleaningRecordListParams,
  signal?: AbortSignal,
) {
  return api.getPage<CleaningRecord>(`/equipment/${equipmentId}/cleaning-records`, {
    params,
    signal,
  });
}

export interface CleaningRecordInput {
  cleanedBy: string;
  /** ISO-8601 with offset, as the API's schema requires. */
  cleanedAt: string;
  method: string;
  notes: string | null;
  status: CleaningStatus;
}

export function createCleaningRecord(equipmentId: string, input: CleaningRecordInput) {
  return api.post<CleaningRecord>(`/equipment/${equipmentId}/cleaning-records`, input);
}

export function updateCleaningRecord(id: string, input: Partial<CleaningRecordInput>) {
  return api.put<CleaningRecord>(`/cleaning-records/${id}`, input);
}

export function getAuditHistory(recordId: string, params: { page?: number }, signal?: AbortSignal) {
  return api.getPage<AuditEntry>(`/cleaning-records/${recordId}/audit`, { params, signal });
}
