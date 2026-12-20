import { api } from "./api";

interface ApiSuccess<T> {
  success: true;
  data: T;
}

export async function uploadImageFile(
  file: File,
  folder: "products" | "categories" | "media" = "products"
): Promise<{ url: string; mimeType: string; size: number }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await api.post<
    ApiSuccess<{ url: string; mimeType: string; size: number }>
  >("/uploads/images", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data.data;
}
