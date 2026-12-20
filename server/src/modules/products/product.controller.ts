import type { Request, Response } from "express";
import { AppError } from "../../utils/appError.js";
import {
  createProductSchema,
  csvImportBodySchema,
  listProductsQuerySchema,
  updateProductSchema,
} from "./product.schema.js";
import {
  createProduct,
  getAdminProductById,
  getPublicProductBySlug,
  importProductsFromCsv,
  listProducts,
  softArchiveProduct,
  updateProduct,
} from "./product.service.js";

export async function getProducts(req: Request, res: Response): Promise<void> {
  const query = listProductsQuerySchema.parse(req.query);
  const isAdmin = req.user?.role === "ADMIN";

  if (query.includeInactive && !isAdmin) {
    throw AppError.forbidden("Admin access is required to view inactive products.");
  }

  const result = await listProducts(query, isAdmin);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getProductBySlugHandler(
  req: Request,
  res: Response
): Promise<void> {
  const result = await getPublicProductBySlug(String(req.params.slug));
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getProductByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  const product = await getAdminProductById(String(req.params.id));
  res.status(200).json({
    success: true,
    data: { product },
  });
}

export async function createProductHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = createProductSchema.parse(req.body);
  const product = await createProduct(input);
  res.status(201).json({
    success: true,
    data: { product },
  });
}

export async function updateProductHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = updateProductSchema.parse(req.body);
  const product = await updateProduct(String(req.params.id), input);
  res.status(200).json({
    success: true,
    data: { product },
  });
}

export async function deleteProductHandler(
  req: Request,
  res: Response
): Promise<void> {
  const product = await softArchiveProduct(String(req.params.id));
  res.status(200).json({
    success: true,
    data: {
      archived: true,
      product,
    },
  });
}

export async function importProductsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const { csv } = csvImportBodySchema.parse(req.body);
  const result = await importProductsFromCsv(csv);
  res.status(200).json({
    success: true,
    data: result,
  });
}
