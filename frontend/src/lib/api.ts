import { t } from "@/i18n";
import { apiBase } from "@/store/preferences";

/** An error answer from the cloud API, or the network being unreachable (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly body?: unknown;
  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
  get offline() {
    return this.status === 0;
  }
}

export interface CloudUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface CloudSession {
  token: string;
  expiresAt: string;
  user: CloudUser;
}

/** Calls the Sketchema cloud API with an optional bearer token. */
export async function api<T>(method: string, path: string, opts: { token?: string; body?: unknown; base?: string } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let res: Response;
  try {
    res = await fetch(`${opts.base ?? apiBase()}${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(t("api.offline"), 0);
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const msg = (data as { error?: string } | undefined)?.error ?? `Request failed (${res.status})`;
    // Server messages follow Go style (lower case); they are shown as sentences.
    throw new ApiError(msg.charAt(0).toUpperCase() + msg.slice(1), res.status, data);
  }
  return data as T;
}
