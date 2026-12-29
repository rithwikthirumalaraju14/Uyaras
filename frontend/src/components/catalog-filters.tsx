"use client";
import { ReactNode, useState } from "react";
import Link from "next/link";
import { Sheet } from "./ui/sheet";
export function CatalogFilters({
  children,
  params,
}: {
  children: ReactNode;
  params: Record<string, string | undefined>;
}) {
  const [open, setOpen] = useState(false);
  const active = Object.entries(params).filter(
    ([key, value]) =>
      value &&
      [
        "q",
        "category",
        "collection",
        "size",
        "colour",
        "max_rupees",
        "available",
      ].includes(key),
  );
  return (
    <>
      <div className="desktop-filters">{children}</div>
      <div className="mobile-filters">
        <Sheet
          open={open}
          onOpenChange={setOpen}
          title="Find your fit"
          description="Filter the collection, then apply your choices."
          trigger={
            <button className="pill-button">
              Filters & sort{active.length ? ` (${active.length})` : ""}
            </button>
          }
        >
          {children}
        </Sheet>
      </div>
      {active.length > 0 && (
        <div className="filter-chips" aria-label="Applied filters">
          {active.map(([key, value]) => {
            const next = new URLSearchParams(
              Object.entries(params).filter(
                (entry): entry is [string, string] =>
                  !!entry[1] && entry[0] !== key && entry[0] !== "page",
              ),
            );
            return (
              <Link
                key={key}
                href={"/products?" + next}
                aria-label={`Remove ${key} filter ${value}`}
              >
                {key.replaceAll("_", " ")}: {value} ×
              </Link>
            );
          })}
          <Link href="/products">Clear all</Link>
        </div>
      )}
    </>
  );
}
