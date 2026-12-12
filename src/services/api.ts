/**
 * REST API Client for Inkoma Backend (Render + MongoDB)
 */

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://inkoma-brain.onrender.com/api/v1";

const TOKEN_KEY = "inkoma_auth_token";
export const AUTH_CLEARED_EVENT = "inkoma:auth-cleared";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string, rememberMe = true): void {
  if (typeof window === "undefined") return;
  if (rememberMe) {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearAuthToken(emitEvent = false): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (emitEvent) {
    localStorage.removeItem("inkoma_authenticated");
    localStorage.removeItem("inkoma_auth_user");
    localStorage.removeItem("inkoma_user_profile");
    sessionStorage.removeItem("inkoma_authenticated");
    sessionStorage.removeItem("inkoma_auth_user");
    sessionStorage.removeItem("inkoma_user_profile");
    window.dispatchEvent(new Event(AUTH_CLEARED_EVENT));
  }
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

async function request<T = unknown>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, headers: customHeaders, ...fetchOptions } = options;

  const baseUrl = typeof window !== "undefined" ? "/api/v1" : API_BASE_URL;

  let url = endpoint.startsWith("http")
    ? endpoint
    : `${baseUrl}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        searchParams.append(key, String(val));
      }
    });
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes("?") ? "&" : "?") + qs;
    }
  }

  const token = getAuthToken();
  const headers = new Headers(customHeaders);

  if (!headers.has("Content-Type") && !(fetchOptions.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
    });

    if (response.status === 401 && token && !endpoint.startsWith("/auth/")) {
      // Clear expired token and stale session state if an authenticated request fails
      clearAuthToken(true);
    }

    const contentType = response.headers.get("content-type");
    const isJson = contentType && contentType.includes("application/json");
    const data = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      let message =
        (typeof data === "object" && data !== null && (data as any).message) ||
        (typeof data === "string" && data) ||
        `Request failed with status ${response.status}`;

      if (typeof data === "object" && data !== null) {
        const errorData = data as any;
        if (Array.isArray(errorData.errors) && errorData.errors.length > 0) {
          message = errorData.errors.join(". ");
        } else if (typeof errorData.error === "string") {
          message = errorData.error;
        }
      }

      throw new ApiError(message, response.status, data);
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      (error as Error).message || "Network request failed",
      0,
      error
    );
  }
}

export const apiClient = {
  get: <T = unknown>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: "GET", ...options }),

  post: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  put: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: "PUT",
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  patch: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: "PATCH",
      body: body instanceof FormData ? body : JSON.stringify(body),
      ...options,
    }),

  delete: <T = unknown>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { method: "DELETE", ...options }),

  upload: <T = unknown>(endpoint: string, formData: FormData, options?: RequestOptions) =>
    request<T>(endpoint, {
      method: "POST",
      body: formData,
      ...options,
    }),
};
