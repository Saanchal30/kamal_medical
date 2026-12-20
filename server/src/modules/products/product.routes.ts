import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  authenticate,
  optionalAuthenticate,
  requireAdmin,
} from "../auth/auth.middleware.js";
import {
  createProductHandler,
  deleteProductHandler,
  getProductByIdHandler,
  getProductBySlugHandler,
  getProducts,
  importProductsHandler,
  updateProductHandler,
} from "./product.controller.js";

const productRouter = Router();

productRouter.get("/", optionalAuthenticate, asyncHandler(getProducts));
productRouter.get("/slug/:slug", asyncHandler(getProductBySlugHandler));
productRouter.get(
  "/:id",
  authenticate,
  requireAdmin,
  asyncHandler(getProductByIdHandler)
);
productRouter.post(
  "/import",
  authenticate,
  requireAdmin,
  asyncHandler(importProductsHandler)
);
productRouter.post(
  "/",
  authenticate,
  requireAdmin,
  asyncHandler(createProductHandler)
);
productRouter.patch(
  "/:id",
  authenticate,
  requireAdmin,
  asyncHandler(updateProductHandler)
);
productRouter.delete(
  "/:id",
  authenticate,
  requireAdmin,
  asyncHandler(deleteProductHandler)
);

export { productRouter };
