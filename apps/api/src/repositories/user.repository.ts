import { User } from "../models";
import type { UserRole } from "../types/domain";

/**
 * Data access for user accounts.
 *
 * Reads go through the model's default scope, which excludes `password_hash`.
 * The single exception is `findByEmailWithPassword`, named so the one place
 * that needs the digest is obvious in a search.
 */

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}

export async function findById(id: string): Promise<User | null> {
  return User.findByPk(id);
}

export async function findByEmail(email: string): Promise<User | null> {
  return User.findOne({ where: { email } });
}

/** Only for verifying a login. Every other read must use `findByEmail`. */
export async function findByEmailWithPassword(email: string): Promise<User | null> {
  return User.scope("withPassword").findOne({ where: { email } });
}

export async function create(input: CreateUserInput): Promise<User> {
  const user = await User.create(input);
  // Re-read through the default scope so the digest is not carried around on
  // the instance the caller receives.
  return (await findById(user.id)) ?? user;
}

export async function countAll(): Promise<number> {
  return User.count();
}
