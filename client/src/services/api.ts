import axios, { AxiosError } from "axios";
import { clientEnv } from "../lib/env";

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export const api = axios.create({
  baseURL: clientEnv.apiBaseUrl,
  withCredentials: true,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

export function extractApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<ApiErrorPayload>;
    const serverMessage = axiosErr.response?.data?.error?.message;
    if (serverMessage) return serverMessage;
    if (axiosErr.code === "ECONNABORTED") return "Request timed out.";
    if (!axiosErr.response) return "Unable to reach the backend API.";
    return `Request failed with status ${axiosErr.response.status}.`;
  }
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred.";
}
