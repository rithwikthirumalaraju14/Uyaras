"use client";
import Link from "next/link";
import { useStore } from "./store-provider";
import { ShoppingBag, UserRound, Waves } from "lucide-react";
import { useShopping } from "./shopping-provider";
export function Header({
  categories,
  brand,
  announcement,
  demo,
}: {
  categories: { id: string; name: string; slug: string }[];
  brand: string;
  announcement: string;
  demo: boolean;
}) {
  const { auth } = useStore();
  const { cart, setBagOpen } = useShopping();
  const count = cart?.lines.reduce((n, line) => n + line.quantity, 0) || 0;
  return (
    <>
      <div className="preview-banner">
        {announcement || "A little blue. A little slower. Made for your everyday."}
        {demo ? " · Preview only" : ""}
      </div>
      <header className="site-header">
        <Link href="/" className="wordmark" aria-label="Uyaras home">
          <Waves size={26} strokeWidth={1.5} />
          {brand.toLowerCase()}
          <span>✳</span>
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/products">Shop all</Link>
          {categories.map((c) => (
            <Link key={c.id} href={"/products?category=" + c.slug}>
              {c.name}
            </Link>
          ))}
          <Link href="/products?collection=new">New arrivals</Link>
          <Link href="/products?sort=popular">Best sellers</Link>
          <Link href="/offers">Offers</Link>
        </nav>
        <div className="header-actions">
          <form action="/products" className="header-search" role="search">
            <label className="sr-only" htmlFor="store-search">
              Search products
            </label>
            <input
              id="store-search"
              name="q"
              placeholder="Find your everyday tee"
            />
            <button type="submit">Search</button>
          </form>
          {auth?.user && auth.user.role !== "Customer" && (
            <Link href="/admin">Studio</Link>
          )}
          <Link href="/account" aria-label="My account">
            <UserRound size={21} />
          </Link>
          <button
            className="bag-trigger"
            onClick={() => setBagOpen(true)}
            aria-label={`Shopping bag, ${count} items`}
            aria-haspopup="dialog"
          >
            <ShoppingBag size={21} />
            <span aria-hidden="true">{count}</span>
          </button>
        </div>
      </header>
    </>
  );
}
