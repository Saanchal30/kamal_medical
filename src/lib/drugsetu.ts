export interface DrugSetuSearchItem {
  product_id: string;
  product_name: string;
  product_type: string;
  composition: string | null;
  marketing_company: string | null;
}

export interface DrugSetuInteractionNote {
  severity?: string;
  description?: string;
}

export interface DrugSetuProductDetail {
  product_id: string;
  product_name: string;
  product_type: string;
  composition: string | null;
  marketing_company: string | null;
  packaging: string | null;
  package: string | null;
  qty: string | null;
  product_form: string | null;
  mrp: number | null;
  product_information: string | null;
  product_images: string[];
  manufacturing_company: string | null;
  product_usage: string | null;
  benefits: string | null;
  side_effects: string | null;
  how_it_works: string | null;
  alcohol_interaction: DrugSetuInteractionNote | null;
  pregnancy: DrugSetuInteractionNote | null;
  breastfeeding: DrugSetuInteractionNote | null;
  driving: DrugSetuInteractionNote | null;
  kidney: DrugSetuInteractionNote | null;
  liver: DrugSetuInteractionNote | null;
  missed_dose: string | null;
  chemical_class: string | null;
  habit_forming: boolean | null;
  category_id: string | null;
  category_name: string | null;
  action_class: string | null;
}

function getBaseUrl(): string {
  return (
    process.env.DRUGSETU_API_BASE_URL?.trim() || "https://api.drugsetu.com/v1"
  ).replace(/\/$/, "");
}

function getPrivateKey(): string {
  return process.env.DRUGSETU_PRIVATE_KEY?.trim() || "";
}

export function isDrugSetuConfigured(): boolean {
  return Boolean(getPrivateKey());
}

async function drugSetuFetch<T>(path: string): Promise<T> {
  const apiKey = getPrivateKey();
  if (!apiKey) {
    throw new Error(
      "DRUGSETU_PRIVATE_KEY is not configured in environment variables."
    );
  }

  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    headers: {
      "X-API-Key": apiKey,
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (res.status === 429) {
    throw new Error(
      "DrugSetu rate limit reached. Please wait a moment and try again."
    );
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`DrugSetu API error (${res.status}): ${body.slice(0, 200)}`);
  }

  return (await res.json()) as T;
}

export async function searchDrugSetuMedicines(
  query: string
): Promise<DrugSetuSearchItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const data = await drugSetuFetch<
    DrugSetuSearchItem[] | { data?: DrugSetuSearchItem[] }
  >(`/products/search?q=${encodeURIComponent(trimmed)}`);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export async function getDrugSetuProductDetail(
  productId: string
): Promise<DrugSetuProductDetail> {
  return drugSetuFetch<DrugSetuProductDetail>(
    `/products/${encodeURIComponent(productId)}`
  );
}
