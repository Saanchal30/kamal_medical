import { api } from "./api";

export interface HealthResponse {
  success: boolean;
  service: string;
  status: "ok" | "degraded";
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    state: string;
    connected: boolean;
    name: string | null;
  };
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await api.get<HealthResponse>("/health");
  return response.data;
}
