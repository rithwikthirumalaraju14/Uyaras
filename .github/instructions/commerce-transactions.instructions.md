---
description: Preserve transaction visibility and reliable checkout verification
applyTo: 'backend/uyaras/**/*.py,frontend/src/**/*.tsx,tests/uyaras-browser/**'
---

FastAPI database dependencies must use `Depends(database, scope="function")` so the transaction commits before success is sent. The default request scope can expose a new session cookie before that session is visible to the next request; keep the HTTP-response commit-visibility regression test.

Share one in-flight frontend session initialization promise between mount effects and API calls. Concurrent initializations can replace the cookie while a mutation still carries the other session's CSRF token.

Account and checkout both contain an address form. Browser tests must await the checkout URL and heading after clicking Continue checkout before filling those shared labels. Warm route modules before timing journeys against the development server.

## Storefront contracts

`POST /api/v1/cart/items` increments quantity; `PATCH /api/v1/cart/items/{sku}` sets quantity, including zero for removal. Lock the cart and validate stock server-side; use the shared shopping provider and a synchronous submit lock on purchase controls. Auth changes invalidate cart responses and estimates; never let an older fetch overwrite a completed mutation.

Media colour is nullable: null means universal, and non-null values must match a variant colour. Alt text is exclusively an accessibility description, never a gallery-selection key. Garment measurements are stored only in centimetres; client conversion does not persist another unit.

Shipping progress is returned by the estimate endpoint after discounts, including nullable threshold/remaining fields and a server-computed percentage. Do not infer coupon eligibility or reproduce shipping math in React. Recently viewed hydration uses a bounded public batch lookup, deduplicated while in flight, and excludes unpublished products.
