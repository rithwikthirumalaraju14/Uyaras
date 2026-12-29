"use client";
import { useState } from "react";
import { Product } from "@/lib/types";
import { useStore } from "./store-provider";
import { Button } from "./ui/button";
export function MeasurementEditor({
  products,
  onDone,
}: {
  products: Product[];
  onDone: () => void;
}) {
  const { api } = useStore();
  const [message, setMessage] = useState("");
  return (
    <section className="admin-form">
      <h2>Garment measurements</h2>
      <p>
        Enter centimetres only. Chest is the full garment circumference; measure
        length and shoulder flat. Leave all three fields empty to omit a size.
        Storefront converts to inches.
      </p>
      <p role="status">{message}</p>
      {products.map((p) => (
        <details key={p.id}>
          <summary>{p.name}</summary>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const sizes = [...new Set(p.variants.map((v) => v.size))];
              const measurements = sizes
                .filter((_, i) =>
                  ["chest", "length", "shoulder"].some((k) =>
                    data.get(i + "-" + k),
                  ),
                )
                .map((size) => {
                  const i = sizes.indexOf(size);
                  return {
                    size,
                    chest: Number(data.get(i + "-chest")),
                    length: Number(data.get(i + "-length")),
                    shoulder: Number(data.get(i + "-shoulder")),
                  };
                });
              try {
                const body = Object.fromEntries(
                  [
                    "id",
                    "name",
                    "slug",
                    "category_id",
                    "description",
                    "status",
                    "care",
                    "fabric",
                    "fit",
                    "model_reference",
                    "related_slugs",
                    "cod_allowed",
                    "size_guide",
                    "seo_title",
                    "seo_description",
                  ].map((k) => [k, p[k as keyof Product]]),
                );
                await api("/admin/products", { ...body, measurements });
                setMessage("Measurements saved.");
                onDone();
              } catch (e) {
                setMessage((e as Error).message);
              }
            }}
          >
            {[...new Set(p.variants.map((v) => v.size))].map((size, i) => {
              const saved = p.measurements.find((m) => m.size === size);
              return (
                <fieldset key={size}>
                  <legend>Size {size}</legend>
                  <div className="form-grid">
                    {(["chest", "length", "shoulder"] as const).map((k) => (
                      <label key={k}>
                        {k} (cm)
                        <input
                          name={i + "-" + k}
                          type="number"
                          min="0.1"
                          max={k === "shoulder" ? 150 : 300}
                          step="0.1"
                          defaultValue={saved?.[k] ?? ""}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            <Button type="submit">Save measurements</Button>
          </form>
        </details>
      ))}
    </section>
  );
}
