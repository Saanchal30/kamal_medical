import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AppError } from "../../utils/appError.js";

export const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_UPLOAD_FOLDERS = ["products", "categories", "media"] as const;
export type UploadFolder = (typeof ALLOWED_UPLOAD_FOLDERS)[number];

export interface DetectedImageType {
  mime: "image/jpeg" | "image/png" | "image/webp";
  ext: ".jpg" | ".png" | ".webp";
}

export function detectImageSignature(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: ".jpg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: "image/png", ext: ".png" };
  }

  // WEBP: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: ".webp" };
  }

  return null;
}

export function resolveUploadFolder(rawFolder: unknown): UploadFolder {
  if (typeof rawFolder !== "string" || rawFolder.trim() === "") {
    return "products";
  }
  const normalized = rawFolder.trim().toLowerCase();
  if (!ALLOWED_UPLOAD_FOLDERS.includes(normalized as UploadFolder)) {
    throw AppError.badRequest(
      `Invalid upload folder. Allowed folders: ${ALLOWED_UPLOAD_FOLDERS.join(", ")}.`
    );
  }
  return normalized as UploadFolder;
}

export function getPublicUploadsRoot(): string {
  return path.resolve(process.cwd(), "public", "uploads");
}

export function saveValidatedImage(
  file: Express.Multer.File,
  folder: UploadFolder
): { url: string; mimeType: string; size: number } {
  if (!file.buffer || file.buffer.length === 0) {
    throw AppError.badRequest("Uploaded image file is empty.");
  }
  if (file.buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw AppError.badRequest("Image file must be 5 MB or smaller.");
  }

  const detected = detectImageSignature(file.buffer);
  if (!detected) {
    throw AppError.badRequest(
      "Invalid image file signature. Only JPEG, PNG, and WEBP images are allowed."
    );
  }

  if (
    file.mimetype &&
    file.mimetype !== detected.mime &&
    !(file.mimetype === "image/jpg" && detected.mime === "image/jpeg")
  ) {
    throw AppError.badRequest(
      "File content does not match the declared image MIME type."
    );
  }

  const uploadsRoot = getPublicUploadsRoot();
  const targetDir = path.resolve(uploadsRoot, folder);
  if (!targetDir.startsWith(uploadsRoot + path.sep)) {
    throw AppError.badRequest("Invalid upload target path.");
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const fileName = `${folder}-${crypto.randomUUID()}${detected.ext}`;
  const targetPath = path.resolve(targetDir, fileName);
  if (!targetPath.startsWith(targetDir + path.sep)) {
    throw AppError.badRequest("Invalid upload filename.");
  }

  fs.writeFileSync(targetPath, file.buffer);

  return {
    url: `/uploads/${folder}/${fileName}`,
    mimeType: detected.mime,
    size: file.buffer.length,
  };
}
