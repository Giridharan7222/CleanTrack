/**
 * The single place the front-end talks to the API.
 *
 * Responsibilities, all of them small:
 *   - prefix `/api` (Vite proxies it in dev; a reverse proxy would in production)
 *   - attach the acting user header
 *   - unwrap the `{ data }` envelope so callers work with plain values
 *   - turn an error envelope into a typed `ApiError` that carries the field map
 *
 * Kept as `fetch` rather than axios: this is the whole HTTP layer, and adding a
 * dependency to save a dozen lines is not a trade worth making.
 */

import type { Paginated } from "@/types/api";

const API_PREFIX = "/api";

/** Where the current user id is kept, so a reload preserves the selection. */
const USER_STORAGE_KEY = "cleantrack.userId";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  /** Field path → message, present on validation failures. */
  readonly fields?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function getCurrentUserId(): string | null {
  try {
    return localStorage.getItem(USER_STORAGE_KEY);
  } catch {
    // Private browsing and blocked site data both throw here. Falling back to
    // the API's default user is the right outcome, not an error worth surfacing.
    return null;
  }
}

export function setCurrentUserId(userId: string): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, userId);
  } catch {
    // The selection simply won't survive a reload; the app still works.
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  /** Query parameters. Entries with null/undefined values are dropped. */
  params?: Record<string, string | number | undefined | null>;
  signal?: AbortSignal;
}

function buildUrl(path: string, params?: RequestOptions["params"]): string {
  if (!params) return `${API_PREFIX}${path}`;

  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    // Skipping empty values keeps "no filter" out of the URL entirely, rather
    // than sending `status=` and making the server reject it.
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }

  const queryString = query.toString();
  return `${API_PREFIX}${path}${queryString ? `?${queryString}` : ""}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string; fields?: Record<string, string> };
    };

    return new ApiError(
      response.status,
      body.error?.code ?? "UNKNOWN",
      body.error?.message ?? "Something went wrong",
      body.error?.fields,
    );
  } catch {
    // A non-JSON failure (proxy error, network-level HTML page) — the status is
    // all we can trust.
    return new ApiError(response.status, "UNKNOWN", `Request failed (${response.status})`);
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, params, signal } = options;

  const userId = getCurrentUserId();

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      signal,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(userId && { "x-user-id": userId }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    // The server was unreachable — distinct from an error response, and worth a
    // different message to the user.
    throw new ApiError(0, "NETWORK_ERROR", "Unable to reach the server");
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json()) as { data: T };
  return payload.data;
}

/** Paginated reads keep the envelope, since the caller needs the metadata. */
async function requestPage<T>(path: string, options: RequestOptions = {}): Promise<Paginated<T>> {
  const { params, signal } = options;

  const userId = getCurrentUserId();

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      signal,
      headers: { ...(userId && { "x-user-id": userId }) },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "NETWORK_ERROR", "Unable to reach the server");
  }

  if (!response.ok) {
    throw await toApiError(response);
  }

  return (await response.json()) as Paginated<T>;
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),

  getPage: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    requestPage<T>(path, options),

  post: <T>(path: string, body: unknown) => request<T>(path, { method: "POST", body }),

  put: <T>(path: string, body: unknown) => request<T>(path, { method: "PUT", body }),

  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};
