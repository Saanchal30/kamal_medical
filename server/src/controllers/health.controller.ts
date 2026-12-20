import type { Request, Response } from "express";
import { getDatabaseStatus } from "../config/database.js";
import { env } from "../config/env.js";

export function getHealth(_req: Request, res: Response): void {
  const database = getDatabaseStatus();
  const isHealthy = database.connected;

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: "kamal-medical-api",
    status: isHealthy ? "ok" : "degraded",
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database,
  });
}
