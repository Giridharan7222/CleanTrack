import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import { listUsers } from "@/services/users";
import { getCurrentUserId, setCurrentUserId } from "@/services/apiClient";
import type { User } from "@/types/api";

/**
 * The acting user.
 *
 * There is no authentication (see the API's config/users.ts); the app picks a
 * user from a fixed roster and sends it as `x-user-id`. Switching genuinely
 * changes who the API attributes an edit to, which is what makes the audit
 * trail's "who" real rather than decorative.
 *
 * Everything the rest of the app touches goes through this hook, so replacing it
 * with a real session is a change to this file alone.
 */

interface CurrentUserContextValue {
  users: User[];
  currentUser: User | null;
  setUser: (userId: string) => void;
  isLoading: boolean;
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

export function CurrentUserProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(() => getCurrentUserId());

  const { data: users = [], isLoading } = useQuery({
    queryKey: queryKeys.users,
    queryFn: ({ signal }) => listUsers(signal),
    // The roster is static config, not live data.
    staleTime: Infinity,
  });

  const setUser = useCallback(
    (userId: string) => {
      setCurrentUserId(userId);
      setSelectedId(userId);
      // Every cached response was fetched as the previous user. Nothing is
      // per-user today, but clearing keeps that assumption from becoming a
      // stale-data bug the moment authorisation is added.
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const value = useMemo<CurrentUserContextValue>(() => {
    const currentUser = users.find((user) => user.id === selectedId) ?? users[0] ?? null;
    return { users, currentUser, setUser, isLoading };
  }, [users, selectedId, setUser, isLoading]);

  return <CurrentUserContext.Provider value={value}>{children}</CurrentUserContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCurrentUser(): CurrentUserContextValue {
  const context = useContext(CurrentUserContext);
  if (!context) {
    throw new Error("useCurrentUser must be used within a CurrentUserProvider");
  }
  return context;
}
