import { z } from "zod";
import { USER_ROLES } from "../types/domain";
import { requiredText } from "./common.schema";

/**
 * Password policy: a length floor and nothing else.
 *
 * Composition rules ("one uppercase, one symbol") push people towards
 * predictable substitutions and writing passwords down, which is why NIST
 * stopped recommending them. Length is the property that actually costs an
 * attacker work. 12 characters with no other constraint is both stronger and
 * easier to comply with.
 *
 * The upper bound is not cosmetic: bcrypt silently truncates input beyond 72
 * bytes, so anything longer would give a false sense of added strength.
 */
const password = z
  .string({ message: "Password is required" })
  .min(12, "Password must be at least 12 characters")
  .max(72, "Password must be 72 characters or fewer");

const email = z
  .string({ message: "Email is required" })
  .trim()
  .min(1, "Email is required")
  .max(160, "Email is too long")
  .email("Enter a valid email address")
  // Lower-cased on the way in so one person cannot register twice with
  // different capitalisation and appear as two identities in the audit trail.
  .transform((value) => value.toLowerCase());

export const signupSchema = z.object({
  body: z.object({
    name: requiredText("Name", 120),
    email,
    password,
    role: z
      .enum(USER_ROLES, { message: `Role must be one of: ${USER_ROLES.join(", ")}` })
      .default("OPERATOR"),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email,
    // Deliberately not the `password` schema above: applying the signup rules
    // here would tell an attacker which stored passwords are too short, and
    // would lock out anyone whose password predates a policy change.
    password: z.string({ message: "Password is required" }).min(1, "Password is required"),
  }),
});

export type SignupBody = z.infer<typeof signupSchema>["body"];
export type LoginBody = z.infer<typeof loginSchema>["body"];
