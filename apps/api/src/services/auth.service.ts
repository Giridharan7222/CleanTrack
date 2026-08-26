import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { appConfig } from "../config/app";
import type { User } from "../models";
import * as userRepository from "../repositories/user.repository";
import { ConflictError, UnauthorizedError } from "../utils/errors";
import type { UserRole } from "../types/domain";
import type { SignupBody, LoginBody } from "../validation/auth.schema";

/**
 * Authentication.
 *
 * Deliberately simple, as the brief asks: register, sign in, sign out, and
 * identify the caller. No password reset, email verification, refresh-token
 * rotation, or third-party providers — each would be real work that changes
 * nothing about the audit behaviour under evaluation. See NOTES.md.
 */

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

/** The claims carried in a session token. */
interface TokenPayload {
  sub: string;
  name: string;
  role: UserRole;
}

/** Never expose the digest, and never let a caller pick their own id. */
export function toAuthUser(user: User): AuthUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function issueToken(user: User): string {
  const payload: TokenPayload = { sub: user.id, name: user.name, role: user.role };

  return jwt.sign(payload, appConfig.auth.jwtSecret, {
    expiresIn: `${appConfig.auth.sessionTtlHours}h`,
  });
}

/**
 * Verify a session token and return its claims.
 *
 * Returns null rather than throwing on any failure — expired, tampered, signed
 * with a different secret. The caller decides what an invalid token means, and
 * distinguishing the reasons to the client would only help an attacker.
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, appConfig.auth.jwtSecret);
    if (typeof decoded === "string" || !decoded.sub) return null;
    return decoded as TokenPayload;
  } catch {
    return null;
  }
}

export async function signup(body: SignupBody): Promise<{ user: AuthUser; token: string }> {
  const existing = await userRepository.findByEmail(body.email);
  if (existing) {
    // Registration necessarily reveals whether an address is taken — there is no
    // way to complete a signup without saying so. The login path below is the
    // one that must not leak it.
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(body.password, appConfig.auth.bcryptRounds);

  const user = await userRepository.create({
    name: body.name,
    email: body.email,
    passwordHash,
    role: body.role,
  });

  return { user: toAuthUser(user), token: issueToken(user) };
}

/**
 * A pre-computed digest of a throwaway value, compared against when no account
 * matches. Without it, a request for an unknown email would return noticeably
 * faster than one for a known email with a wrong password, and that timing
 * difference is enough to enumerate which addresses are registered.
 */
const DUMMY_HASH = bcrypt.hashSync("cleantrack-timing-equaliser", 10);

export async function login(body: LoginBody): Promise<{ user: AuthUser; token: string }> {
  const user = await userRepository.findByEmailWithPassword(body.email);

  const matches = await bcrypt.compare(body.password, user?.passwordHash ?? DUMMY_HASH);

  // One message for both "no such account" and "wrong password", so a failed
  // login says nothing about whether the address is registered.
  if (!user || !matches) {
    throw new UnauthorizedError("Incorrect email or password");
  }

  return { user: toAuthUser(user), token: issueToken(user) };
}

/** The account behind a verified token, or null if it no longer exists. */
export async function findSessionUser(userId: string): Promise<AuthUser | null> {
  const user = await userRepository.findById(userId);
  return user ? toAuthUser(user) : null;
}
