import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryClient";
import * as authService from "@/services/auth";
import type { LoginInput, SignupInput } from "@/services/auth";
import type { User } from "@/types/api";

/**
 * The signed-in user.
 *
 * The session itself is an httpOnly cookie the browser sends automatically, so
 * there is no token to hold here — this context only caches *who* that session
 * belongs to, which the API is the authority on. That is why the value comes
 * from a query against `/auth/me` rather than from anything the client stores:
 * a session that expires server-side cannot leave the UI believing otherwise.
 */

interface AuthContextValue {
  user: User | null;
  /** True only while the initial "am I signed in?" check is in flight. */
  isLoading: boolean;
  signup: (input: SignupInput) => Promise<User>;
  login: (input: LoginInput) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery({
    queryKey: queryKeys.auth,
    queryFn: ({ signal }) => authService.getCurrentUser(signal),
    // The answer only changes when the user signs in or out, and both of those
    // update this cache directly.
    staleTime: Infinity,
    retry: false,
  });

  const signupMutation = useMutation({ mutationFn: authService.signup });
  const loginMutation = useMutation({ mutationFn: authService.login });
  const logoutMutation = useMutation({ mutationFn: authService.logout });

  const signup = useCallback(
    async (input: SignupInput) => {
      const created = await signupMutation.mutateAsync(input);
      queryClient.setQueryData(queryKeys.auth, created);
      return created;
    },
    [signupMutation, queryClient],
  );

  const login = useCallback(
    async (input: LoginInput) => {
      const signedIn = await loginMutation.mutateAsync(input);
      queryClient.setQueryData(queryKeys.auth, signedIn);
      return signedIn;
    },
    [loginMutation, queryClient],
  );

  const logout = useCallback(async () => {
    await logoutMutation.mutateAsync();
    // Clear everything, not just the session: cached equipment and records were
    // fetched as the previous user, and leaving them would show one person's
    // data to the next one who signs in on this machine.
    queryClient.clear();
    queryClient.setQueryData(queryKeys.auth, null);
  }, [logoutMutation, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isLoading, signup, login, logout }),
    [user, isLoading, signup, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
