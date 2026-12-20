import {
  DEFAULT_STORE_SETTINGS,
  StoreSettingsModel,
  toStoreSettingsDto,
  type StoreSettingsDto,
} from "./settings.model.js";
import { updateStoreSettingsSchema } from "./settings.schema.js";

/**
 * Retrieves the singleton store settings document, or returns sensible defaults
 * without inserting into the database if no document exists yet.
 */
export async function getStoreSettings(): Promise<StoreSettingsDto> {
  const existing = await StoreSettingsModel.findOne({ key: "default" });
  if (!existing) {
    return { ...DEFAULT_STORE_SETTINGS };
  }
  return toStoreSettingsDto(existing);
}

/**
 * Updates the singleton store settings document using an atomic upsert on key='default'.
 */
export async function updateStoreSettings(
  rawInput: unknown
): Promise<StoreSettingsDto> {
  const input = updateStoreSettingsSchema.parse(rawInput);

  const updated = await StoreSettingsModel.findOneAndUpdate(
    { key: "default" },
    {
      $set: input,
      $setOnInsert: { key: "default" },
    },
    {
      upsert: true,
      new: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  return toStoreSettingsDto(updated);
}
