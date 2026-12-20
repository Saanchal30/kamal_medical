import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  authenticate,
  optionalAuthenticate,
  requireAdmin,
} from "../auth/auth.middleware.js";
import {
  createCategoryHandler,
  deleteCategoryHandler,
  getCategories,
  updateCategoryHandler,
} from "./category.controller.js";

const categoryRouter = Router();

categoryRouter.get("/", optionalAuthenticate, asyncHandler(getCategories));
categoryRouter.post(
  "/",
  authenticate,
  requireAdmin,
  asyncHandler(createCategoryHandler)
);
categoryRouter.patch(
  "/:id",
  authenticate,
  requireAdmin,
  asyncHandler(updateCategoryHandler)
);
categoryRouter.delete(
  "/:id",
  authenticate,
  requireAdmin,
  asyncHandler(deleteCategoryHandler)
);

export { categoryRouter };
