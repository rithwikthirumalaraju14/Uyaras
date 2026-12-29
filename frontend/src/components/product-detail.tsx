"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { Product, money } from "@/lib/types";
import { useStore } from "./store-provider";
import { useShopping } from "./shopping-provider";
import { Button } from "./ui/button";
import { Sheet } from "./ui/sheet";
import { RecentlyViewed } from "./recently-viewed";
export function ProductDetail({ product: p }: { product: Product }) {
  const { ready, api, auth } = useStore();
  const { mutate, error, busy, setBagOpen, pin, savePin, overlayCount } =
    useShopping();
  const [colour, setColour] = useState(
    p.variants.find((v) => v.active)?.colour || "",
  );
  const [size, setSize] = useState("");
  const [imageId, setImageId] = useState("");
  const [message, setMessage] = useState("");
  const [guide, setGuide] = useState(false);
  const [unit, setUnit] = useState("cm");
  const [primaryVisible, setPrimaryVisible] = useState(true);
  const primary = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const addLock = useRef(false);
  const [inputPin, setInputPin] = useState("");
  const [delivery, setDelivery] = useState("");
  const [checking, setChecking] = useState(false);
  const pinSequence = useRef(0);
  const images = p.images.filter(
    (im) => im.colour === null || im.colour === colour,
  );
  const selectedImage = images.find((im) => im.id === imageId) || images[0];
  const v = p.variants.find(
    (v) => v.active && v.colour === colour && v.size === size,
  );
  const colours = [
    ...new Set(p.variants.filter((v) => v.active).map((v) => v.colour)),
  ];
  useEffect(() => {
    const node = primary.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) =>
      setPrimaryVisible(entry.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = bar.current;
    if (!node || primaryVisible || overlayCount) return;
    const root = document.documentElement;
    const old = root.style.scrollPaddingBottom;
    const sync = () => {
      root.style.scrollPaddingBottom =
        node.getBoundingClientRect().height + 20 + "px";
    };
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    sync();
    return () => {
      observer.disconnect();
      root.style.scrollPaddingBottom = old;
    };
  }, [primaryVisible, overlayCount]);
  useEffect(() => {
    if (!pin) return;
    let active = true;
    const seq = ++pinSequence.current;
    api<{
      available: boolean;
      rule: null | { days: string; cod: boolean };
      demo: boolean;
    }>("/checkout/serviceability/" + pin)
      .then((r) => {
        if (active && seq === pinSequence.current)
          setDelivery(
            r.available
              ? `${r.demo ? "Test coverage" : "Delivery estimate"} for ${pin}: ${r.rule?.days}. ${r.rule?.cod && p.cod_allowed ? "COD subject to cart value and checkout checks." : "Prepaid only."}`
              : "Coverage not confirmed for this PIN.",
          );
      })
      .catch(() => {
        if (active) setDelivery("Unable to check delivery. Please retry.");
      });
    return () => {
      active = false;
    };
  }, [pin, api, p.cod_allowed]);
  async function add() {
    if (addLock.current || busy || !v || v.available < 1) return;
    addLock.current = true;
    try {
      const result = await mutate(v.sku, 1, true);
      if (result.ok) {
        setMessage("Added to your bag.");
        setBagOpen(true);
      }
    } finally {
      addLock.current = false;
    }
  }
  const canAdd = ready && !busy && !!v && v.available > 0;
  return (
    <>
      <section className="section product-detail pdp">
        <div className="gallery">
          <Image
            className="gallery-main"
            priority
            sizes="(max-width:700px) 94vw, 50vw"
            src={selectedImage?.url || "/uyaras-logo.svg"}
            alt={selectedImage?.alt || p.name}
            width={900}
            height={1125}
          />
          <div className="thumbnails">
            {images.map((im) => (
              <button
                key={im.id}
                onClick={() => setImageId(im.id)}
                aria-label={"View " + im.alt}
                aria-pressed={im.id === selectedImage?.id}
              >
                <Image src={im.url} alt="" width={90} height={112} />
              </button>
            ))}
          </div>
        </div>
        <div className="product-info">
          <p className="eyebrow">
            <Link href="/products">THE COLLECTION</Link> /{" "}
            {p.category.toUpperCase()}
          </p>
          <h1>{p.name}</h1>
          <p className="price">
            {!v &&
            p.variants.some((item) => item.active && item.price !== p.price)
              ? "From "
              : ""}
            {money(v?.price ?? p.price)}{" "}
            {v?.regular_price && v.regular_price > v.price ? (
              <del className="muted">{money(v.regular_price)}</del>
            ) : null}
          </p>
          <p className="muted">Sample price, inclusive of provisional tax.</p>
          <p>{p.description}</p>
          {(p.fabric || p.fit) && (
            <p className="product-facts">
              {[p.fabric, p.fit && p.fit + " fit"].filter(Boolean).join(" · ")}
            </p>
          )}
          <fieldset>
            <legend>Colour — {colour}</legend>
            <div className="choices">
              {colours.map((c) => {
                const variants = p.variants.filter(
                  (v) => v.active && v.colour === c,
                );
                const stocked = variants.some((v) => v.available > 0);
                const swatch = variants.find((v) => v.swatch_hex)?.swatch_hex;
                return (
                  <button
                    key={c}
                    className={swatch ? "swatch-button" : ""}
                    aria-pressed={colour === c}
                    aria-label={c + (stocked ? "" : " — unavailable")}
                    onClick={() => {
                      setColour(c);
                      setImageId("");
                      setMessage("");
                      if (
                        !variants.some(
                          (v) => v.size === size && v.available > 0,
                        )
                      )
                        setSize("");
                    }}
                  >
                    {swatch && (
                      <span
                        className={"swatch " + (!stocked ? "unavailable" : "")}
                        style={{ backgroundColor: swatch }}
                        aria-hidden="true"
                      />
                    )}
                    {c}
                    {!stocked && <small> · Sold out</small>}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <fieldset id="size-selection">
            <legend>Select your size</legend>
            <div className="choices">
              {[
                ...new Set(
                  p.variants.filter((v) => v.active).map((v) => v.size),
                ),
              ].map((s) => (
                <button
                  key={s}
                  disabled={
                    !p.variants.some(
                      (v) =>
                        v.active &&
                        v.colour === colour &&
                        v.size === s &&
                        v.available > 0,
                    )
                  }
                  aria-pressed={size === s}
                  onClick={() => {
                    setSize(s);
                    setMessage("");
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </fieldset>
          <Sheet
            open={guide}
            onOpenChange={setGuide}
            title="Size & fit guide"
            description="Garment measurements, not body measurements. Compare with a T-shirt you already own."
            trigger={<button className="text-button">Size & fit guide</button>}
          >
            {p.fit && (
              <p>
                Fit: <strong>{p.fit}</strong>
              </p>
            )}
            {p.model_reference && <p>{p.model_reference}</p>}
            {p.measurements.length ? (
              <>
                <div className="choices" aria-label="Measurement unit">
                  {["cm", "in"].map((u) => (
                    <button
                      key={u}
                      aria-pressed={unit === u}
                      onClick={() => setUnit(u)}
                    >
                      {u}
                    </button>
                  ))}
                </div>
                <table className="measurement-table">
                  <caption>Garment measurements in {unit}</caption>
                  <thead>
                    <tr>
                      <th>Size</th>
                      <th>Chest</th>
                      <th>Length</th>
                      <th>Shoulder</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.measurements.map((row) => (
                      <tr key={row.size}>
                        <th>{row.size}</th>
                        {[row.chest, row.length, row.shoulder].map((n, i) => (
                          <td key={i}>
                            {(unit === "cm" ? n : n / 2.54).toFixed(1)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="muted">
                  Chest is the garment circumference. Length and shoulder are
                  measured flat.
                </p>
              </>
            ) : (
              <p>{p.size_guide || "Measurements are being prepared."}</p>
            )}
          </Sheet>
          <p className="muted">
            {v
              ? v.available < 1
                ? "This size is currently unavailable."
                : auth?.demo
                  ? `${v.available} units available in the test environment`
                  : v.available <= 3
                    ? `Only ${v.available} left in this size and colour.`
                    : "Available"
              : "Choose a size to check availability."}
          </p>
          <Button
            ref={primary}
            size="lg"
            className="w-full"
            disabled={!canAdd}
            onClick={() => void add()}
          >
            {busy
              ? "Adding…"
              : message
                ? "✓ Added — add another"
                : "Add to bag"}
          </Button>
          <p role="status">{message}</p>
          <p role="alert">{error}</p>
          <form
            className="pin-check"
            onSubmit={async (e) => {
              e.preventDefault();
              const seq = ++pinSequence.current;
              setChecking(true);
              try {
                const r = await api<{
                  available: boolean;
                  rule: null | { days: string; cod: boolean };
                  demo: boolean;
                }>("/checkout/serviceability/" + inputPin);
                if (seq !== pinSequence.current) return;
                if (r.available) {
                  savePin(inputPin);
                  setDelivery(
                    `${r.demo ? "Test coverage" : "Delivery estimate"} for ${inputPin}: ${r.rule?.days}. ${r.rule?.cod && p.cod_allowed ? "COD subject to cart value and checkout checks." : "Prepaid only."}`,
                  );
                } else setDelivery("Coverage not confirmed for this PIN.");
              } catch (e) {
                if (seq === pinSequence.current)
                  setDelivery((e as Error).message);
              } finally {
                setChecking(false);
              }
            }}
          >
            <label htmlFor="pin">Check delivery PIN</label>
            <div>
              <input
                id="pin"
                value={inputPin}
                onChange={(e) => {
                  setInputPin(e.target.value);
                  pinSequence.current++;
                  setDelivery("");
                }}
                required
                pattern="[1-9][0-9]{5}"
                inputMode="numeric"
                maxLength={6}
                placeholder={pin || "6-digit PIN"}
              />
              <Button type="submit" disabled={checking} variant="outline">
                Check
              </Button>
            </div>
            <p role="status">{delivery}</p>
          </form>
          <details>
            <summary>Care for your everyday</summary>
            <p>{p.care || "Care details are being prepared."}</p>
          </details>
          <details>
            <summary>Delivery & returns</summary>
            <p>
              Launch policies are still being prepared.{" "}
              <Link href="/policies/returns">Read the preview policies.</Link>
            </p>
          </details>
        </div>
      </section>
      {!primaryVisible && overlayCount === 0 && (
        <div ref={bar} className="mobile-purchase-bar">
          <div>
            <strong>{money(v?.price ?? p.price)}</strong>
            <small>
              {size ? `${colour} / ${size}` : "Select a size to continue"}
            </small>
          </div>
          {!v ? (
            <button
              className="pill-button"
              onClick={() => {
                document
                  .getElementById("size-selection")
                  ?.scrollIntoView({ block: "center" });
                document
                  .querySelector<HTMLButtonElement>(
                    "#size-selection button:not(:disabled)",
                  )
                  ?.focus();
              }}
            >
              Choose size
            </button>
          ) : (
            <Button
              aria-label="Add selected item to bag"
              disabled={!canAdd}
              onClick={() => void add()}
            >
              {busy ? "Adding…" : "Add to bag"}
            </Button>
          )}
        </div>
      )}
      <div className="section">
        <RecentlyViewed current={p.slug} />
        {p.related_slugs.length > 0 && (
          <RecentlyViewed current={p.slug} related={p.related_slugs} />
        )}
      </div>
    </>
  );
}
