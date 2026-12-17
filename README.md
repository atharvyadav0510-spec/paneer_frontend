# यादव बंधु – Pure Paneer website

React + Vite + TypeScript, mobile-first, with a Marathi homepage and English navigation and other pages.

```bash
npm install
npm run dev
npm run build
```

## Backend (.env)
- `VITE_API_BASE_URL` – e.g. `http://127.0.0.1:10000` (Chrome may block `0.0.0.0`).
- The Django backend must allow this site's origin (CORS, e.g. django-cors-headers).
- `VITE_MEDIA_BASE_URL` – images sent as `http://0.0.0.0:10000/media/..` or `/media/..` are re-based on this URL
  (empty = API origin). See `resolveMediaUrl()` in `src/api/client.ts`.
- `VITE_ADMIN_URL` – where `is_admin` / `is_superuser` users go after login.
- `VITE_REFRESH_PATH` – ⚠️ assumed token-refresh endpoint (access tokens live 5 minutes). Change it to your real one.

## APIs used (src/api/endpoints.ts)
| Call | Endpoint |
|---|---|
| Login | `POST /accounts/login/` |
| Profile (referral code + link) | `POST /accounts/profile/` |
| Products | `POST /product/product/list/` |
| Create order | `POST /order/order/create/[?ref=CODE]` |

## Referral tracking
`ReferralContext` reads `?ref=CODE` and keeps it in sessionStorage for the current tab session.
Checkout sends the active code with the order. A newer referral link replaces the previous code.

## Guest vs logged-in orders
The Authorization header is only sent when there is a valid session. An expired token is refreshed or dropped
first, so a stale login never blocks a guest order.

## Customer & admin features

- `/register` (auto-login after sign-up), `/login` (logo + register link), `/profile` (auth required): profile, logout, referral code/link (copy/share), my referral orders with colour-coded `free_delivery_eligible / free_delivery / free_delivery_given`.
- `/admin` (admin only): dashboard, orders (buttons "पोहोचवले" / "पेमेंट मिळाले" → `POST /order/update-status/` with both fields), referrals + free delivery (rows in red = delivery due, button → `/accounts/free-delivery-given/`), products (multipart create), `/admin/profile`.
- Order rows: amber = pending, green = delivered.
- WhatsApp: set `VITE_CONTACT_WHATSAPP` (digits with country code, e.g. 919876543210) and optionally `VITE_WHATSAPP_MESSAGE`. The floating button is hidden while the number is empty.
- Assumed: refresh endpoint `/accounts/token/refresh/` (`VITE_REFRESH_PATH`); status values `Pending/Delivered`, `Unpaid/Paid`.

## Checkout delivery pin

Set `VITE_GOOGLE_MAPS_API_KEY` to a browser key with Maps JavaScript API enabled, then restart Vite or rebuild. Restrict the key to the
website origins used for checkout. The map uses Street, Terrain, Satellite and
Hybrid views and displays Google attribution.

Confirming a pin adds numeric `latitude` and `longitude` to every create-order
request for that checkout. If the customer skips or removes the pin, both fields
are omitted. The delivery address is still required.

## Admin delivery routes

The Orders screen uses the existing order-list API. All pending deliveries with
valid coordinates appear in the numbered stop sequence, including orders on
other table pages. Delivered and cancelled orders are excluded. Orders that
share a pin are grouped. The first suggested stop is based on the lowest order
ID and the next stop is picked by proximity.

Enable the Google Routes API on the same project and add it to the browser
key's API restrictions to calculate the driving route. Google can reorder the
intermediate stops while the first and last stops stay fixed. The route
supports up to 27 unique stops. For larger sets, the connected stop sequence
is still available. Orders without coordinates have an address-search link
when an address is present.
