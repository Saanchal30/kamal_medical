import { Router } from "express";
import multer from "multer";
import { AppError } from "../../utils/appError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { authenticate, requireAdmin } from "../auth/auth.middleware.js";
import { uploadImage } from "./upload.controller.js";
import { MAX_IMAGE_UPLOAD_BYTES } from "./upload.utils.js";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        AppError.badRequest(
          "Only JPEG, PNG, and WEBP images are allowed. SVG and active content are rejected."
        )
      );
      return;
    }
    cb(null, true);
  },
});

const uploadRouter = Router();

uploadRouter.post(
  "/images",
  authenticate,
  requireAdmin,
  uploadMiddleware.single("file"),
  asyncHandler(uploadImage)
);

export { uploadRouter };
