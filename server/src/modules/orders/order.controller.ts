import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import {
  cancelCustomerOrder,
  createCustomerOrder,
  getAdminOrderById,
  getCustomerOrderById,
  listAdminOrders,
  listCustomerOrders,
  updateAdminOrderStatus,
} from "./order.service.js";

export async function createOrderHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const idempotencyKeyHeader = req.header("Idempotency-Key") ?? undefined;
  const result = await createCustomerOrder(
    req.user,
    req.body,
    idempotencyKeyHeader
  );

  res.status(result.deduplicated ? 200 : 201).json({
    success: true,
    data: {
      order: result.order,
      deduplicated: result.deduplicated,
    },
  });
}

export async function listMyOrdersHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const result = await listCustomerOrders(req.user.id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getMyOrderByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const order = await getCustomerOrderById(req.user.id, String(req.params.id));
  res.status(200).json({
    success: true,
    data: { order },
  });
}

export async function cancelMyOrderHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const order = await cancelCustomerOrder(
    req.user,
    String(req.params.id),
    req.body
  );
  res.status(200).json({
    success: true,
    data: { order },
  });
}

export async function listAdminOrdersHandler(
  req: Request,
  res: Response
): Promise<void> {
  const result = await listAdminOrders(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getAdminOrderByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  const order = await getAdminOrderById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: { order },
  });
}

export async function updateAdminOrderStatusHandler(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const order = await updateAdminOrderStatus(
    req.user,
    String(req.params.id),
    req.body
  );
  res.status(200).json({
    success: true,
    data: { order },
  });
}
