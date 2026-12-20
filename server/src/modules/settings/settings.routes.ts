import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate, requireAdmin } from "../auth/auth.middleware.js";
import {
  getStoreSettingsHandler,
  updateStoreSettingsHandler,
} from "./settings.controller.js";

const settingsRouter = Router();
settingsRouter.get("/", asyncHandler(getStoreSettingsHandler));

const adminSettingsRouter = Router();
adminSettingsRouter.use(authenticate, requireAdmin);
adminSettingsRouter.get("/", asyncHandler(getStoreSettingsHandler));
adminSettingsRouter.patch("/", asyncHandler(updateStoreSettingsHandler));

export { adminSettingsRouter, settingsRouter };
