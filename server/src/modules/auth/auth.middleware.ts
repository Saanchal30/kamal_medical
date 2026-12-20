import type { NextFunction, Request, Response } from "express";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/appError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import type { UserRole } from "./auth.types.js";
import { verifyAuthToken } from "./auth.utils.js";
import { UserModel, toPublicUser } from "./user.model.js";

export const authenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = req.cookies?.[env.JWT_COOKIE_NAME];
    if (typeof token !== "string" || token.length === 0) {
      throw AppError.unauthorized("Authentication required.");
    }

    const payload = verifyAuthToken(token);
    if (!payload) {
      throw AppError.unauthorized("Invalid or expired authentication token.");
    }

    const user = await UserModel.findById(payload.sub);
    if (!user) {
      throw AppError.unauthorized("Authentication required.");
    }

    if (user.status === "SUSPENDED") {
      throw AppError.unauthorized("This account has been suspended.");
    }

    if (user.tokenVersion !== payload.tokenVersion) {
      throw AppError.unauthorized("Session is no longer valid. Please sign in again.");
    }

    req.user = toPublicUser(user);
    next();
  }
);

export const optionalAuthenticate = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = req.cookies?.[env.JWT_COOKIE_NAME];
    if (typeof token !== "string" || token.length === 0) {
      next();
      return;
    }

    const payload = verifyAuthToken(token);
    if (!payload) {
      next();
      return;
    }

    const user = await UserModel.findById(payload.sub);
    if (user && user.status === "ACTIVE" && user.tokenVersion === payload.tokenVersion) {
      req.user = toPublicUser(user);
    }
    next();
  }
);

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(AppError.unauthorized("Authentication required."));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(AppError.forbidden("You do not have permission to access this resource."));
      return;
    }
    next();
  };
}

export const requireAdmin = requireRole("ADMIN");
