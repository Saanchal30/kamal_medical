import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate, requireAdmin } from "../auth/auth.middleware.js";
import {
  cancelMyOrderHandler,
  createOrderHandler,
  getAdminOrderByIdHandler,
  getMyOrderByIdHandler,
  listAdminOrdersHandler,
  listMyOrdersHandler,
  updateAdminOrderStatusHandler,
} from "./order.controller.js";

const orderRouter = Router();
orderRouter.use(authenticate);
orderRouter.post("/", asyncHandler(createOrderHandler));
orderRouter.get("/", asyncHandler(listMyOrdersHandler));
orderRouter.get("/:id", asyncHandler(getMyOrderByIdHandler));
orderRouter.post("/:id/cancel", asyncHandler(cancelMyOrderHandler));

const adminOrderRouter = Router();
adminOrderRouter.use(authenticate, requireAdmin);
adminOrderRouter.get("/", asyncHandler(listAdminOrdersHandler));
adminOrderRouter.get("/:id", asyncHandler(getAdminOrderByIdHandler));
adminOrderRouter.patch("/:id/status", asyncHandler(updateAdminOrderStatusHandler));

export { adminOrderRouter, orderRouter };
