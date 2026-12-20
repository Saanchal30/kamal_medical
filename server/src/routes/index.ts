import { Router } from "express";
import { authRouter } from "../modules/auth/auth.routes.js";
import { categoryRouter } from "../modules/categories/category.routes.js";
import { inventoryRouter } from "../modules/inventory/inventory.routes.js";
import {
  adminOrderRouter,
  orderRouter,
} from "../modules/orders/order.routes.js";
import { productRouter } from "../modules/products/product.routes.js";
import {
  adminSettingsRouter,
  settingsRouter,
} from "../modules/settings/settings.routes.js";
import { uploadRouter } from "../modules/uploads/upload.routes.js";
import { healthRouter } from "./health.routes.js";

const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/categories", categoryRouter);
apiRouter.use("/products", productRouter);
apiRouter.use("/uploads", uploadRouter);
apiRouter.use("/settings", settingsRouter);
apiRouter.use("/orders", orderRouter);
apiRouter.use("/admin/inventory", inventoryRouter);
apiRouter.use("/admin/orders", adminOrderRouter);
apiRouter.use("/admin/settings", adminSettingsRouter);

export { apiRouter };
