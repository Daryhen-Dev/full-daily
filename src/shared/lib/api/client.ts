export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

const NO_REFRESH_PATHS = new Set([
  "/api/v1/auth/login",
  "/api/v1/auth/register",
  "/api/v1/auth/refresh",
  "/api/v1/auth/logout",
]);

let refreshInFlight: Promise<boolean> | null = null;

function hasAuthorizationHeader(headers?: HeadersInit): boolean {
  if (!headers) return false;
  if (headers instanceof Headers) {
    return headers.has("authorization");
  }
  if (Array.isArray(headers)) {
    return headers.some(([key]) => key.toLowerCase() === "authorization");
  }
  return Object.keys(headers).some(
    (key) => key.toLowerCase() === "authorization"
  );
}

async function refreshSessionOnce(): Promise<boolean> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const request = (async () => {
    try {
      const res = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });
      return res.ok;
    } catch {
      return false;
    }
  })();

  refreshInFlight = request;
  request.finally(() => {
    if (refreshInFlight === request) {
      refreshInFlight = null;
    }
  });

  return request;
}

async function executeFetch(path: string, options: RequestInit): Promise<Response> {
  return fetch(path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let response = await executeFetch(path, options);

  const pathname = path.split("?")[0];
  if (
    response.status === 401 &&
    !NO_REFRESH_PATHS.has(pathname) &&
    !hasAuthorizationHeader(options.headers)
  ) {
    const refreshed = await refreshSessionOnce();
    if (refreshed) {
      response = await executeFetch(path, options);
    }
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const code = payload?.error?.code ?? "REQUEST_FAILED";
    const message =
      payload?.error?.message ?? `Request failed (${response.status})`;
    throw new ApiClientError(response.status, code, message);
  }

  return payload.data as T;
}
