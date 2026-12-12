import { BrandsView } from "@/components/brands/brands-view";
import { listBrandProcesses, listBrands, listProcesses } from "@/lib/data";

export const dynamic = "force-dynamic";

export default function BrandsPage() {
  const brands = listBrands();
  const processes = listProcesses();
  const brandProcesses = listBrandProcesses();

  return (
    <BrandsView
      brands={brands}
      processes={processes}
      brandProcesses={brandProcesses}
    />
  );
}
