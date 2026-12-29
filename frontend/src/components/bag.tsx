"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useId } from "react";
import { Estimate, money } from "@/lib/types";
import { useStore } from "./store-provider";
import { useShopping } from "./shopping-provider";
import { Sheet } from "./ui/sheet";
import { Button } from "./ui/button";
import { OrderTotals } from "./totals";
import { RecentlyViewed } from "./recently-viewed";
export function BagContents({ drawer = false }: { drawer?: boolean }) {
  const { cart, error, busy, mutate, version, setBagOpen, refreshCart } =
    useShopping();
  const { auth } = useStore();
  if (!cart)
    return (
      <div>
        <p role="status">{error || "Loading your bag…"}</p>
        {error && (
          <Button onClick={() => void refreshCart()}>Retry loading bag</Button>
        )}
      </div>
    );
  return (
    <>
      <p role="alert">{error}</p>
      {!cart.lines.length ? (
        <div className="empty">
          <p>A little room for something good.</p>
          <Link
            className="pill-button"
            href="/products"
            onClick={() => setBagOpen(false)}
          >
            Explore the collection
          </Link>
          {!drawer && <RecentlyViewed />}
        </div>
      ) : (
        <div className={drawer ? "bag-stack" : "checkout-grid"}>
          <div>
            {cart.lines.map((l) => (
              <article className="cart-line" key={l.sku}>
                <Image
                  src={l.image || "/uyaras-logo.svg"}
                  alt={l.name}
                  width={140}
                  height={160}
                />
                <div>
                  <Link
                    href={"/products/" + l.slug}
                    onClick={() => setBagOpen(false)}
                  >
                    <h2>{l.name}</h2>
                  </Link>
                  <p>
                    {l.colour} / {l.size}
                  </p>
                  <p>{money(l.price)}</p>
                  <div className="quantity-stepper">
                    <button
                      aria-label={"Decrease quantity of " + l.name}
                      disabled={busy || l.quantity <= 1}
                      onClick={() => void mutate(l.sku, l.quantity - 1)}
                    >
                      −
                    </button>
                    <output aria-label={"Quantity of " + l.name}>
                      {l.quantity}
                    </output>
                    <button
                      aria-label={"Increase quantity of " + l.name}
                      disabled={
                        busy ||
                        l.quantity >= Math.min(20, l.available) ||
                        !l.published
                      }
                      onClick={() => void mutate(l.sku, l.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void mutate(l.sku, 0)}
                  >
                    Remove
                  </Button>
                  {(!l.published || l.available < l.quantity) && (
                    <p className="notice">
                      Availability changed. Update or remove this item before
                      checkout.
                    </p>
                  )}
                </div>
                <strong>{money(l.price * l.quantity)}</strong>
              </article>
            ))}
          </div>
          <aside className="summary-box">
            <h2>Your bag summary</h2>
            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{money(cart.subtotal)}</strong>
            </div>
            <p className="muted">
              Includes provisional tax. Check your PIN for shipping and
              applicable fees.
            </p>
            <BagEstimate key={(auth?.csrf || "") + ":" + version} />
            <Link
              className="pill-button"
              href="/checkout"
              onClick={() => setBagOpen(false)}
            >
              Continue to checkout →
            </Link>
            {drawer && (
              <Link href="/cart" onClick={() => setBagOpen(false)}>
                View full bag
              </Link>
            )}
            <p className="muted">Test orders only. No money is collected.</p>
          </aside>
        </div>
      )}
    </>
  );
}
function BagEstimate() {
  const progressId = useId();
  const { cart } = useShopping();
  const { api } = useStore();
  const { pin, savePin } = useShopping();
  const [estimate, setEstimate] = useState<Estimate | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const sequence = useRef(0);
  return (
    <>
      <form
        className="form"
        onChange={() => {
          sequence.current++;
          setEstimate(null);
          setError("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const request = ++sequence.current;
          setBusy(true);
          try {
            const result = await api<Estimate>(
              "/cart/estimate",
              Object.fromEntries(fields),
            );
            if (request === sequence.current) {
              setEstimate(result);
              savePin(String(fields.get("pin")));
              setError("");
            }
          } catch (e) {
            if (request === sequence.current) {
              setEstimate(null);
              setError((e as Error).message);
            }
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Delivery PIN
          <input
            name="pin"
            defaultValue={pin}
            pattern="[1-9][0-9]{5}"
            maxLength={6}
            required
            inputMode="numeric"
          />
        </label>
        <label>
          Payment preference
          <select name="method">
            <option value="Prepaid">Online payment</option>
            <option value="COD">Cash on delivery</option>
          </select>
        </label>
        <label>
          Coupon code
          <input name="coupon" maxLength={40} />
        </label>
        <Button disabled={busy} type="submit" variant="outline">
          {busy ? "Calculating…" : "Estimate total"}
        </Button>
      </form>
      <p role="alert">{error}</p>
      {estimate && (
        <div aria-live="polite">
          <OrderTotals totals={estimate.totals} />
          {Object.entries(estimate.line_discounts)
            .filter(([, amount]) => amount > 0)
            .map(([sku, amount]) => (
              <p key={sku}>
                Coupon saving — {cart?.lines.find((l) => l.sku === sku)?.name}:{" "}
                {money(amount)}
              </p>
            ))}
          {estimate.free_shipping_threshold !== null &&
            estimate.amount_to_free_shipping !== null && (
              <div className="shipping-progress">
                <label htmlFor={progressId}>
                  {estimate.amount_to_free_shipping === 0
                    ? "Free shipping applies to this estimate."
                    : `Add ${money(estimate.amount_to_free_shipping)} in qualifying merchandise for free shipping.`}
                </label>
                <progress
                  id={progressId}
                  max={100}
                  value={estimate.free_shipping_progress ?? 0}
                />
                <small>
                  Based on merchandise after discounts. Coupons have separate
                  eligibility.
                </small>
              </div>
            )}
          <p className="muted">
            Estimate only. Stock and totals are checked again at checkout.
          </p>
        </div>
      )}
    </>
  );
}
export function BagDrawer() {
  const { bagOpen, setBagOpen } = useShopping();
  return (
    <Sheet
      open={bagOpen}
      onOpenChange={setBagOpen}
      title="Your bag"
      description="Your selected pieces. Prices and delivery are checked again at checkout."
    >
      <BagContents drawer />
    </Sheet>
  );
}
