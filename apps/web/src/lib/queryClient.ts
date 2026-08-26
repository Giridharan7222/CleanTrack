import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/services/apiClient";

/**
 * Query defaults.
 *
 * `retry` is the interesting one: retrying a 404 or a 422 is pointless — the
 * answer will not change — and it delays the error state the user needs to see.
 * Only network-level failures and 5xx are worth another attempt.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});

/**
 * Query keys in one place, so an invalidation cannot silently miss a cache
 * entry because two files spelled the key differently.
 */
export const queryKeys = {
  equipment: {
    all: ["equipment"] as const,
    list: (params: Record<string, unknown>) => ["equipment", "list", params] as const,
    detail: (id: string) => ["equipment", "detail", id] as const,
  },
  cleaningRecords: {
    all: ["cleaning-records"] as const,
    list: (equipmentId: string, params: Record<string, unknown>) =>
      ["cleaning-records", equipmentId, params] as const,
    forEquipment: (equipmentId: string) => ["cleaning-records", equipmentId] as const,
  },
  audit: {
    forRecord: (recordId: string) => ["audit", recordId] as const,
  },
  auth: ["auth", "me"] as const,
};
