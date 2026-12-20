import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  changePassword,
  login,
  logout,
  me,
  register,
  updateProfile,
} from "./auth.controller.js";
import { authenticate } from "./auth.middleware.js";
import { loginRateLimiter } from "./auth.rateLimit.js";

const authRouter = Router();

authRouter.post("/register", asyncHandler(register));
authRouter.post("/login", loginRateLimiter, asyncHandler(login));
authRouter.post("/logout", asyncHandler(logout));
authRouter.get("/me", authenticate, asyncHandler(me));
authRouter.patch("/profile", authenticate, asyncHandler(updateProfile));
authRouter.post("/change-password", authenticate, asyncHandler(changePassword));

export { authRouter };
