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

export const USERS: readonly CurrentUser[] = [
  { id: "user-1", name: "John Mathew", role: "Cleaning Operator" },
  { id: "user-2", name: "David Chen", role: "QA Verifier" },
  { id: "user-3", name: "Priya Nair", role: "Production Supervisor" },
] as const;

export const DEFAULT_USER: CurrentUser = USERS[0]!;

export function findUserById(id: string | undefined): CurrentUser | undefined {
  if (!id) return undefined;
  return USERS.find((user) => user.id === id);
}
