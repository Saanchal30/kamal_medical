import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "./auth.schema.js";
import {
  changeUserPassword,
  getUserById,
  loginUser,
  registerUser,
  updateUserProfile,
} from "./auth.service.js";
import { clearAuthCookie, setAuthCookie } from "./auth.utils.js";

export async function register(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body);
  const { user, token } = await registerUser(input);
  setAuthCookie(res, token);

  res.status(201).json({
    success: true,
    data: { user },
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const { user, token } = await loginUser(input);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: { user },
  });
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.status(200).json({
    success: true,
    data: { message: "Logged out successfully." },
  });
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const user = await getUserById(req.user.id);
  res.status(200).json({
    success: true,
    data: { user },
  });
}

export async function updateProfile(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const input = updateProfileSchema.parse(req.body);
  const user = await updateUserProfile(req.user.id, input);

  res.status(200).json({
    success: true,
    data: { user },
  });
}

export async function changePassword(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized("Authentication required.");
  }
  const input = changePasswordSchema.parse(req.body);
  const { user, token } = await changeUserPassword(req.user.id, input);
  setAuthCookie(res, token);

  res.status(200).json({
    success: true,
    data: {
      user,
      message: "Password updated successfully.",
    },
  });
}
