/**
 * Stand-in for authentication.
 *
 * The assignment lists real auth as an optional stretch goal, and building one
 * would add a users table, password hashing, sessions and route guards without
 * changing anything about the audit behaviour under evaluation. Instead the API
 * resolves a "current user" from an `x-user-id` header against this fixed roster
 * (middleware/currentUser.ts), and the front-end lets you switch between them.
 *
 * That keeps the audit trail's "who" real — two different users editing the same
 * record produce two differently attributed audit entries — while confining the
 * shortcut to one middleware and one constant. Replacing it with real auth means
 * changing where `req.currentUser` comes from; no service or model changes.
 *
 * See NOTES.md.
 */

export interface CurrentUser {
  id: string;
  name: string;
  role: string;
}

/**
 * The roster spans the roles that actually touch a cleaning record on a plant
 * floor — operators perform and log the cleaning, QA verifies it, supervisors
 * and engineers correct it. That spread is what makes the seeded audit history
 * look like real traffic rather than one person editing their own entries.
 *
 * Ids are stable: `user-1` and `user-2` are referenced by the integration tests.
 */
export const USERS: readonly CurrentUser[] = [
  { id: "user-1", name: "John Mathew", role: "Cleaning Operator" },
  { id: "user-2", name: "David Chen", role: "QA Verifier" },
  { id: "user-3", name: "Priya Nair", role: "Production Supervisor" },
  { id: "user-4", name: "Sarah Okafor", role: "QA Manager" },
  { id: "user-5", name: "Rahul Deshpande", role: "Cleaning Operator" },
  { id: "user-6", name: "Elena Rossi", role: "Validation Engineer" },
] as const;

export const DEFAULT_USER: CurrentUser = USERS[0]!;

export function findUserById(id: string | undefined): CurrentUser | undefined {
  if (!id) return undefined;
  return USERS.find((user) => user.id === id);
}
