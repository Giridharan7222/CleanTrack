import { api } from "./apiClient";
import type { User, UserRole } from "@/types/api";

export interface SignupInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function signup(input: SignupInput) {
  return api.post<User>("/auth/signup", input);
}

export function login(input: LoginInput) {
  return api.post<User>("/auth/login", input);
}

export function logout() {
  return api.post<{ signedOut: boolean }>("/auth/logout", {});
}

/** Returns null when nobody is signed in — a normal answer, not an error. */
export function getCurrentUser(signal?: AbortSignal) {
  return api.get<User | null>("/auth/me", { signal });
}
