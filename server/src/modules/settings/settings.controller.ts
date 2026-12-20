import type { Request, Response } from "express";
import { getStoreSettings, updateStoreSettings } from "./settings.service.js";

export async function getStoreSettingsHandler(
  _req: Request,
  res: Response
): Promise<void> {
  const settings = await getStoreSettings();
  res.status(200).json({
    success: true,
    data: { settings },
  });
}

export async function updateStoreSettingsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const settings = await updateStoreSettings(req.body);
  res.status(200).json({
    success: true,
    data: { settings },
  });
}
