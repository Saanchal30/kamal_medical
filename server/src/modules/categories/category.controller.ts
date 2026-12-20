import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import {
  createCategorySchema,
  updateCategorySchema,
} from "./category.schema.js";
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from "./category.service.js";

export async function getCategories(req: Request, res: Response): Promise<void> {
  const includeInactive = req.query.includeInactive === "true";
  if (includeInactive && req.user?.role !== "ADMIN") {
    throw AppError.forbidden("Admin access is required to view inactive categories.");
  }

  const categories = await listCategories(includeInactive);
  res.status(200).json({
    success: true,
    data: { categories },
  });
}

export async function createCategoryHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = createCategorySchema.parse(req.body);
  const category = await createCategory(input);

  res.status(201).json({
    success: true,
    data: { category },
  });
}

export async function updateCategoryHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = updateCategorySchema.parse(req.body);
  const category = await updateCategory(String(req.params.id), input);

  res.status(200).json({
    success: true,
    data: { category },
  });
}

export async function deleteCategoryHandler(
  req: Request,
  res: Response
): Promise<void> {
  await deleteCategory(String(req.params.id));

  res.status(200).json({
    success: true,
    data: { message: "Category deleted successfully." },
  });
}
