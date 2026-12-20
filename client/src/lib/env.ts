const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || "/api";

export const clientEnv = {
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, ""),
} as const;
