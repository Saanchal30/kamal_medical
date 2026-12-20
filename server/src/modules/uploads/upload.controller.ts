import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import { resolveUploadFolder, saveValidatedImage } from "./upload.utils.js";

export async function uploadImage(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw AppError.badRequest("Please attach an image file (JPEG, PNG, or WEBP).");
  }

  const folder = resolveUploadFolder(req.body?.folder);
  const saved = saveValidatedImage(req.file, folder);

  res.status(201).json({
    success: true,
    data: saved,
  });
}
