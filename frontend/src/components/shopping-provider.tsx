"use client";
import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  ReactNode,
} from "react";
import { useSavedPin, savePin } from "@/lib/preferences";
import { Cart } from "@/lib/types";
import { useStore } from "./store-provider";
type Shopping = {
  cart: Cart | null;
  error: string;
  busy: boolean;
  version: number;
  bagOpen: boolean;
  setBagOpen: (v: boolean) => void;
  overlayCount: number;
  registerOverlay: (delta: number) => void;
  mutate: (
    sku: string,
    quantity: number,
    add?: boolean,
  ) => Promise<{ ok: boolean; error?: string }>;
  refreshCart: () => Promise<void>;
  pin: string;
  savePin: (pin: string) => void;
};
const Context = createContext<Shopping | null>(null);
export function ShoppingProvider({ children }: { children: ReactNode }) {
  const { auth, ready, api } = useStore();
  const identity = auth?.csrf || "";
  const identityRef = useRef(identity);
  const sequence = useRef(0);
  useLayoutEffect(() => {
    identityRef.current = identity;
    sequence.current++;
  }, [identity]);
  const [state, setState] = useState<{ identity: string; cart: Cart | null }>({
    identity: "",
    cart: null,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [version, setVersion] = useState(0);
  const [bagOpen, setBagOpen] = useState(false);
  const [overlayCount, setOverlayCount] = useState(0);
  const pin = useSavedPin();
  const registerOverlay = useCallback(
    (delta: number) => setOverlayCount((n) => Math.max(0, n + delta)),
    [],
  );
  const refreshCart = useCallback(async () => {
    const key = identityRef.current;
    const request = ++sequence.current;
    try {
      const cart = await api<Cart>("/cart");
      if (key === identityRef.current && request === sequence.current) {
        setState({ identity: key, cart });
        setError("");
        setVersion((n) => n + 1);
      }
    } catch (e) {
      if (key === identityRef.current && request === sequence.current)
        setError((e as Error).message);
    }
  }, [api]);
  useEffect(() => {
    if (ready && identity) void refreshCart();
  }, [identity, ready, refreshCart]);
  useEffect(() => {
    const refresh = () => void refreshCart();
    window.addEventListener("uyaras-cart-changed", refresh);
    return () => window.removeEventListener("uyaras-cart-changed", refresh);
  }, [refreshCart]);
  async function mutate(
    sku: string,
    quantity: number,
    add = false,
  ): Promise<{ ok: boolean; error?: string }> {
    if (locked.current) return { ok: false };
    locked.current = true;
    setBusy(true);
    const key = identityRef.current;
    const request = ++sequence.current;
    try {
      const cart = await api<Cart>(
        add ? "/cart/items" : "/cart/items/" + encodeURIComponent(sku),
        add ? { sku, quantity } : { quantity },
        add ? "POST" : "PATCH",
      );
      if (key !== identityRef.current || request !== sequence.current)
        return { ok: false };
      setState({ identity: key, cart });
      setVersion((n) => n + 1);
      setError("");
      return { ok: true };
    } catch (e) {
      const message = (e as Error).message;
      if (key === identityRef.current) setError(message);
      return { ok: false, error: message };
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <Context.Provider
      value={{
        cart: state.identity === identity ? state.cart : null,
        error,
        busy,
        version,
        bagOpen,
        setBagOpen,
        overlayCount,
        registerOverlay,
        mutate,
        refreshCart,
        pin,
        savePin,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useShopping() {
  const value = useContext(Context);
  if (!value) throw new Error("Shopping provider missing");
  return value;
}
