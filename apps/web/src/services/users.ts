import { api } from "./apiClient";
import type { User } from "@/types/api";

export function listUsers(signal?: AbortSignal) {
  return api.get<User[]>("/users", { signal });
}
