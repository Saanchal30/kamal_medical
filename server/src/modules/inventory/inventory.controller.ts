import type { Request, Response } from "express";
import { getInventoryAlerts } from "./inventory-alerts.service.js";
import {
  listAlertsQuerySchema,
  listBatchesQuerySchema,
  listTransactionsQuerySchema,
} from "./inventory.schema.js";
import {
  adjustBatchStock,
  getInventoryOverview,
  listInventoryBatches,
  listInventoryTransactions,
  receiveStockBatch,
} from "./inventory.service.js";

export async function getOverviewHandler(
  _req: Request,
  res: Response
): Promise<void> {
  const overview = await getInventoryOverview();
  res.status(200).json({
    success: true,
    data: overview,
  });
}

export async function listAlertsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = listAlertsQuerySchema.parse(req.query);
  const result = await getInventoryAlerts(query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function listBatchesHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = listBatchesQuerySchema.parse(req.query);
  const result = await listInventoryBatches(query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function listTransactionsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = listTransactionsQuerySchema.parse(req.query);
  const result = await listInventoryTransactions(query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function createBatchHandler(
  req: Request,
  res: Response
): Promise<void> {
  const result = await receiveStockBatch(req.body, {
    adminUserId: req.user?.id ?? null,
    adminUserName: req.user?.name ?? null,
  });

  res.status(201).json({
    success: true,
    data: result,
  });
}

export async function adjustBatchHandler(
  req: Request,
  res: Response
): Promise<void> {
  const payload =
    typeof req.body === "object" && req.body !== null
      ? { ...req.body, batchId: String(req.params.id) }
      : { batchId: String(req.params.id) };

  const result = await adjustBatchStock(payload, {
    adminUserId: req.user?.id ?? null,
    adminUserName: req.user?.name ?? null,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
}
