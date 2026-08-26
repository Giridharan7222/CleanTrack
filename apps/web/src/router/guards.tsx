import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

/**
 * Route guards.
 *
 * These are a usability measure, not a security boundary — the API rejects
 * unauthenticated requests regardless of what the client renders. Their job is
 * to stop a signed-out user reaching a screen that would only fill with 401s.
 */

/** Shown while the initial "am I signed in?" check is in flight. */
function SessionCheck() {
  return (
    <div className="flex min-h-screen items-center justify-center" aria-busy="true">
      <span className="sr-only">Checking your session…</span>
      <span
        className="size-5 animate-spin rounded-full border-2 border-subtle border-t-primary"
        aria-hidden="true"
      />
    </div>
  );
}

/** Requires a session; sends anyone else to sign in. */
export function RequireAuth() {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  // Rendering the redirect before the check resolves would bounce a signed-in
  // user to the login page on every hard refresh.
  if (isLoading) return <SessionCheck />;

  if (!user) {
    // Remember where they were headed so signing in returns them there.
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <Outlet />;
}

/** For sign-in and sign-up: an already-authenticated user has no use for them. */
export function RequireAnonymous() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <SessionCheck />;
  if (user) return <Navigate to="/equipment" replace />;

  return <Outlet />;
}
