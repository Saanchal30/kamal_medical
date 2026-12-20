import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/appError.js";

interface ErrorResponseBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string;
  };
}

function isMalformedJsonError(err: unknown): err is SyntaxError & { status: number } {
  return (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400 &&
    "body" in err
  );
}

function isMongoDuplicateKeyError(
  err: unknown
): err is { code: number; keyValue?: Record<string, unknown> } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  let statusCode = 500;
  let code = "INTERNAL_ERROR";
  let message = "An unexpected server error occurred.";
  let details: unknown;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = "UPLOAD_ERROR";
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image file must be 5 MB or smaller."
        : err.message;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Request validation failed.";
    details = err.flatten();
  } else if (isMalformedJsonError(err)) {
    statusCode = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON payload in request body.";
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = "INVALID_IDENTIFIER";
    message = `Invalid value for field "${err.path}".`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = "DATABASE_VALIDATION_ERROR";
    message = "Database validation failed.";
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (isMongoDuplicateKeyError(err)) {
    statusCode = 409;
    code = "DUPLICATE_KEY";
    message = "A record with the same unique value already exists.";
    details = err.keyValue;
  }

  if (statusCode >= 500) {
    const safeErrorName = err instanceof Error ? err.name : "UnknownError";
    const safeErrorMessage =
      err instanceof Error ? err.message : "Unexpected internal error";
    console.error(
      `[Error] ${req.method} ${req.originalUrl} -> ${safeErrorName}: ${safeErrorMessage}`
    );
  }

  const body: ErrorResponseBody = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      ...(!env.isProduction && err instanceof Error && statusCode >= 500
        ? { stack: err.stack }
        : {}),
    },
  };

  res.status(statusCode).json(body);
}
