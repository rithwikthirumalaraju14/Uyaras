"use client";
import { useState, useRef } from "react";
import { Product, money } from "@/lib/types";
import { useShopping } from "./shopping-provider";
import { useStore } from "./store-provider";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
export function QuickAdd({ product: p }: { product: Product }) {
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState("");
  const lock = useRef(false);
  const { ready } = useStore();
  const { busy, error, mutate, setBagOpen } = useShopping();
  const v = p.variants.find((v) => v.sku === sku);
  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={p.name}
      description="Choose your colour and size. Availability is checked when you add."
      trigger={<button className="quick-add-button">Choose size</button>}
    >
      <fieldset>
        <legend>Available variants</legend>
        <div className="quick-variants">
          {p.variants
            .filter((v) => v.active)
            .map((v) => (
              <button
                key={v.sku}
                disabled={v.available < 1}
                aria-pressed={sku === v.sku}
                onClick={() => setSku(v.sku)}
              >
                {v.colour} / {v.size} · {money(v.price)}
                {v.available < 1 ? " — sold out" : ""}
              </button>
            ))}
        </div>
      </fieldset>
      <p role="alert">{error}</p>
      <Button
        disabled={!v || v.available < 1 || busy || !ready}
        onClick={async () => {
          if (lock.current || !v) return;
          lock.current = true;
          try {
            if (await mutate(v.sku, 1, true)) {
              setOpen(false);
              setBagOpen(true);
            }
          } finally {
            lock.current = false;
          }
        }}
      >
        {busy ? "Adding…" : "Add to bag"}
      </Button>
    </Sheet>
  );
}
