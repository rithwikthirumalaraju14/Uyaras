"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Product, money } from "@/lib/types";
const STORAGE = "uyaras.recent.v1";
const pending = new Map<string, Promise<Product[]>>();
function lookup(slugs: string[]) {
  const query = new URLSearchParams({
    slugs: slugs.join(","),
    page_size: "8",
  }).toString();
  let request = pending.get(query);
  if (!request) {
    request = fetch("/api/v1/products?" + query)
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return (await r.json()).items as Product[];
      })
      .finally(() => pending.delete(query));
    pending.set(query, request);
  }
  return request;
}
export function RecentlyViewed({
  current,
  related,
}: {
  current?: string;
  related?: string[];
}) {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let slugs: string[] = [];
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || "[]");
      if (Array.isArray(saved))
        slugs = saved
          .filter(
            (s): s is string =>
              typeof s === "string" && /^[a-z0-9-]{1,160}$/.test(s),
          )
          .slice(0, 6);
      if (current)
        localStorage.setItem(
          STORAGE,
          JSON.stringify(
            [current, ...slugs.filter((s) => s !== current)].slice(0, 6),
          ),
        );
    } catch {}
    const wanted = [
      ...new Set((related || slugs).filter((s) => s !== current)),
    ].slice(0, 6);
    let active = true;
    if (wanted.length)
      lookup(wanted)
        .then((items) => {
          if (active)
            setProducts(
              wanted.flatMap((slug) => items.filter((p) => p.slug === slug)),
            );
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [current, related]);
  if (!products.length) return null;
  return (
    <section className="recent-section">
      <h2>{related ? "Pair with your everyday" : "Recently viewed"}</h2>
      <div className="recent-strip">
        {products.map((p) => (
          <Link key={p.id} href={"/products/" + p.slug}>
            <Image
              src={p.images[0]?.url || "/uyaras-logo.svg"}
              alt={p.images[0]?.alt || p.name}
              width={180}
              height={225}
            />
            <strong>{p.name}</strong>
            <span>{money(p.price)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
