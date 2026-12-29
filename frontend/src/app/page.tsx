import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Wind, Layers, Heart } from "lucide-react";
import { serverApi, serverAll } from "@/lib/server-api";
import { Product, Storefront } from "@/lib/types";
import { ProductCard } from "@/components/product-card";
export default async function Home() {
  const store = await serverApi<Storefront>("/storefront");
  const catalog = await serverApi<{ items: Product[] }>(
    "/products" +
      (store.featured_collection
        ? "?collection=" + encodeURIComponent(store.featured_collection)
        : ""),
  );
  const categories = await serverAll<{
    id: string;
    name: string;
    slug: string;
  }>("/categories");
  const categoryThumbs = await Promise.all(
    categories.map(async (c) => {
      const res = await serverApi<{ items: Product[] }>(
        "/products?category=" + encodeURIComponent(c.slug) + "&page_size=1",
      ).catch(() => ({ items: [] as Product[] }));
      return [c.id, res.items[0]?.images[0]] as const;
    }),
  );
  const thumbByCategory = new Map(categoryThumbs);
  const heroSrc = store.hero_image_url || "/art/M02-atlantic.webp";
  const heroAlt =
    store.hero_image_alt || "Atlantic blue oversized T-shirt, sample design";
  const editorialSrc = store.editorial_image_url || "/art/W01-ink.webp";
  const editorialAlt =
    store.editorial_image_alt ||
    "Ink blue women's boxy pocket T-shirt, sample design";
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">UYARAS / CHAPTER 01</p>
          <h1>{store.hero_title}</h1>
          <p>{store.hero_text}</p>
          <Link className="pill-button" href="/products">
            Explore the collection <ArrowUpRight size={18} />
          </Link>
          <span className="hero-footnote">THE EVERYDAY EDIT — MEN & WOMEN</span>
        </div>
        <div className="hero-art">
          <span className="hero-orbit" />
          <Image
            src={heroSrc}
            alt={heroAlt}
            width={800}
            height={850}
            priority
          />
          <span className="art-note">a feeling, in blue.</span>
          <span className="edition">01 / THE QUIET COLLECTION</span>
        </div>
      </section>
      {store.show_category_tiles && (
        <section
          className="category-edit section"
          aria-label="Shop by category"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">START WITH YOUR EVERYDAY</p>
              <h2>Find your fit.</h2>
            </div>
          </div>
          <div className="category-tiles">
            {categories.map((c) => {
              const image = thumbByCategory.get(c.id);
              return (
                <Link
                  href={"/products?category=" + encodeURIComponent(c.slug)}
                  key={c.id}
                >
                  {image && (
                    <Image
                      src={image.url}
                      alt=""
                      width={240}
                      height={300}
                      sizes="(max-width:700px) 42vw, 180px"
                    />
                  )}
                  <span>{c.name} ↗</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      <div className="marquee">
        SLOW MORNINGS <span>✳</span> EASY LAYERS <span>✳</span> EVERYDAY YOU{" "}
        <span>✳</span> A LITTLE BLUE <span>✳</span> UYARAS
      </div>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">GOOD DAYS START SIMPLE</p>
            <h2>Your new everyday.</h2>
          </div>
          <Link href="/products">
            View all pieces <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="product-grid">
          {catalog.items.slice(0, 4).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
      {store.show_editorial && (
        <section className="editorial">
          <div>
            <p className="eyebrow">LESS NOISE. MORE YOU.</p>
            <h2>{store.editorial_title}</h2>
            <p>{store.editorial_text}</p>
            <Link
              href={
                "/products?collection=" +
                encodeURIComponent(store.editorial_collection)
              }
            >
              Meet the everyday edit ↗
            </Link>
          </div>
          <Image
            src={editorialSrc}
            alt={editorialAlt}
            width={800}
            height={800}
            loading="lazy"
            sizes="(max-width: 700px) 50vw, 25vw"
          />
        </section>
      )}
      <section className="values">
        <div>
          <Wind />
          <h3>Room to be yourself</h3>
          <p>Relaxed silhouettes and quiet colours.</p>
        </div>
        <div>
          <Layers />
          <h3>Keep it simple</h3>
          <p>A considered beginning: everyday T-shirts.</p>
        </div>
        <div>
          <Heart />
          <h3>Made personal</h3>
          <p>A small brand, taking shape with care.</p>
        </div>
      </section>
    </>
  );
}
