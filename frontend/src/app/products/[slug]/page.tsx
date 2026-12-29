import { serverApi } from "@/lib/server-api";
import { Product } from "@/lib/types";
import { ProductDetail } from "@/components/product-detail";
import { notFound } from "next/navigation";
async function getProduct(slug: string) {
  try {
    return await serverApi<Product>("/products/" + encodeURIComponent(slug));
  } catch {
    return notFound();
  }
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await getProduct((await params).slug);
  return {
    title: p.seo_title || p.name,
    description: p.seo_description || p.description,
    alternates: { canonical: "/products/" + p.slug },
  };
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const p = await getProduct((await params).slug);
  const origin = process.env.PUBLIC_ORIGIN || "http://localhost:3000";
  const activeVariants = p.variants.filter((v) => v.active);
  const inStock = activeVariants.some((v) => v.available > 0);
  const structured = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    sku: activeVariants[0]?.sku || p.slug,
    brand: { "@type": "Brand", name: "Uyaras" },
    image: p.images.map((i) => new URL(i.url, origin).toString()),
    offers:
      activeVariants.length > 0
        ? {
            "@type": "Offer",
            url: new URL("/products/" + p.slug, origin).toString(),
            priceCurrency: "INR",
            price: (p.price / 100).toFixed(2),
            availability: inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            sku: activeVariants[0].sku,
          }
        : undefined,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetail product={p} />
    </>
  );
}
