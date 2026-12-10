import { listCategories, listProducts } from "@/lib/db/repositories";
import { ShopCatalogClient } from "@/components/shop/ShopCatalogClient";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    brand?: string;
    search?: string;
    sort?: string;
  }>;
}) {
  const params = await searchParams;
  const [categories, productResult] = await Promise.all([
    listCategories(),
    listProducts({ limit: 500 }),
  ]);

  return (
    <ShopCatalogClient
      initialProducts={productResult.products}
      categories={categories}
      brands={productResult.brands}
      initialCategory={params.category || "all"}
      initialBrand={params.brand || "all"}
      initialSearch={params.search || ""}
      initialSort={params.sort || "popular"}
    />
  );
}
