import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate, requireAdmin } from "../auth/auth.middleware.js";
import {
  adjustBatchHandler,
  createBatchHandler,
  getOverviewHandler,
  listAlertsHandler,
  listBatchesHandler,
  listTransactionsHandler,
} from "./inventory.controller.js";

const inventoryRouter = Router();

inventoryRouter.use(authenticate, requireAdmin);

inventoryRouter.get("/", asyncHandler(getOverviewHandler));
inventoryRouter.get("/alerts", asyncHandler(listAlertsHandler));
inventoryRouter.get("/batches", asyncHandler(listBatchesHandler));
inventoryRouter.post("/batches", asyncHandler(createBatchHandler));
inventoryRouter.patch("/batches/:id/adjust", asyncHandler(adjustBatchHandler));
inventoryRouter.get("/transactions", asyncHandler(listTransactionsHandler));

export { inventoryRouter };
