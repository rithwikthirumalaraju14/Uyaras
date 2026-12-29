export type Variant = {
  swatch_hex: string | null;
  sku: string;
  size: string;
  colour: string;
  price: number;
  regular_price: number | null;
  available: number;
  active: boolean;
};
export type Product = {
  fit: string;
  measurements: {
    size: string;
    chest: number;
    length: number;
    shoulder: number;
  }[];
  model_reference: string;
  related_slugs: string[];
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  category: string;
  category_id: string;
  status: string;
  care: string;
  fabric: string;
  cod_allowed: boolean;
  size_guide: string;
  seo_title: string;
  seo_description: string;
  variants: Variant[];
  images: {
    id: string;
    url: string;
    alt: string;
    colour: string | null;
    position?: number;
  }[];
};
export type User = { id: string; name: string; email: string; role: string };
export type Auth = { csrf: string; user: User | null; demo: boolean };
export type Address = {
  id: string;
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
};
export type CartLine = {
  published: boolean;
  sku: string;
  name: string;
  slug: string;
  size: string;
  colour: string;
  price: number;
  quantity: number;
  available: number;
  image: string;
  discount?: number;
  included_tax?: number;
};
export type Cart = { lines: CartLine[]; subtotal: number };
export type Estimate = {
  totals: Totals;
  line_discounts: Record<string, number>;
  free_shipping_threshold: number | null;
  qualifying_subtotal: number;
  amount_to_free_shipping: number | null;
  free_shipping_progress: number | null;
};
export type Totals = {
  subtotal: number;
  discount: number;
  shipping: number;
  cod_fee: number;
  included_tax: number;
  total: number;
  currency: string;
};
export type Quote = {
  id: string;
  totals: Totals;
  method: string;
  expires: number;
};
export type Order = {
  id: string;
  status: string;
  payment: string;
  method: string;
  demo: boolean;
  cancellation_reason?: string;
  totals: Totals;
  address: Address;
  lines: (CartLine & { id: string })[];
  timeline: { message: string; created: number }[];
  shipment: null | { carrier: string; tracking: string; status: string };
  returns: {
    id: string;
    item_id: string;
    quantity: number;
    status: string;
    kind: string;
  }[];
  refunds: { amount: number; reference: string }[];
};
export type Storefront = {
  featured_collection: string;
  show_category_tiles: boolean;
  show_editorial: boolean;
  hero_image_url?: string;
  hero_image_alt?: string;
  editorial_image_url?: string;
  editorial_image_alt?: string;
  editorial_title: string;
  editorial_text: string;
  editorial_collection: string;
  brand: string;
  announcement: string;
  hero_title: string;
  hero_text: string;
  support_email: string;
  returns_policy: string;
  shipping_policy: string;
  cancellation_policy: string;
  privacy_policy: string;
  terms: string;
  refund_policy: string;
  demo: boolean;
};
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
