# StockPal API Contract (Single Source of Truth)

All routes except `GET /health`, `POST /auth/signup`, `POST /auth/login`, `POST /auth/forgot`, and `POST /auth/reset` require:

```
Authorization: Bearer <token>
```

Error responses use the unified JSON format:

```json
{"error": "message"}
```

with HTTP status `400`, `401`, `403`, `422`, or `429`.

---

## Endpoints

### `GET /health`
- **Auth**: None
- **Response `200`**:
```json
{"status": "ok"}
```

### `POST /auth/signup`
- **Auth**: None
- **Body**:
```json
{"name": "Ramesh", "shop_name": "Ramesh Kirana", "phone": "9876500001", "password": "password123"}
```
- **Rules**: `phone` must be 10 digits; `password` at least 8 characters.
- **Response `200`**:
```json
{"token": "<jwt>", "role": "shop"}
```

### `POST /auth/login`
- **Auth**: None
- **Body**:
```json
{"phone": "9876500001", "password": "password123"}
```
- **Response `200`**:
```json
{"token": "<jwt>", "role": "shop"}
```
- **Errors**: `401` `{"error": "Invalid phone or password"}` (same message for wrong phone or wrong password); `429` if rate-limited.

### `POST /auth/logout`
- **Auth**: Bearer token
- **Response `200`**:
```json
{"ok": true}
```
- **Behavior**: Increments `token_version` so existing tokens fail with `401`.

### `POST /auth/forgot`
- **Auth**: None
- **Body**:
```json
{"phone": "9876500001"}
```
- **Response `200`**:
```json
{"ok": true, "demo_code": "123456"}
```
(`demo_code` is returned only when `DEMO_MODE=true` for non-demo accounts; reset is blocked with `403` for jury demo accounts.)

### `POST /auth/reset`
- **Auth**: None
- **Body**:
```json
{"phone": "9876500001", "code": "123456", "new_password": "newpassword123"}
```
- **Rules**: 6-digit code, 10-minute expiry, max 5 tries, single-use. Increments `token_version`.
- **Response `200`**:
```json
{"ok": true}
```

### `GET /me`
- **Auth**: Bearer token
- **Response `200`**:
```json
{"name": "Ramesh", "role": "shop", "shop_name": "Ramesh Kirana"}
```

### `GET /products`
- **Auth**: Bearer token
- **Response `200`**:
```json
[{"id": 1, "name": "Rice", "unit": "kg", "aliases": ["chawal", "basmati"]}]
```

### `GET /suggestions`
- **Auth**: Bearer token (shop)
- **Response `200`**:
```json
[
  {
    "product_id": 1,
    "name": "Rice",
    "qty": 20,
    "unit": "kg",
    "reason": "You usually order 18 kg a week"
  }
]
```
- **Rules**: 4-week average weekly quantity * 1.2 minus estimated stock left, rounded up, never below 0. New shops with no history receive `[]`.

### `POST /voice`
- **Auth**: Bearer token
- **Input**: Multipart audio file (`file`, 30 s max) OR JSON `{"text": "..."}`
- **Response `200`**:
```json
{
  "transcript": "10 kilo rice bhejo",
  "mode": "ai",
  "items": [
    {
      "product_id": 3,
      "heard": "rice",
      "qty": 10,
      "unit": "kg",
      "action": "add",
      "needs_check": false,
      "why": null
    }
  ]
}
```
- `mode`: `"ai"` or `"basic"` (fallback when AI is unavailable).
- `action`: `"add"` | `"remove"` | `"finished"`.
- Unknown products, missing quantities (for `add`/`finished`), or unusual quantities always set `needs_check: true` and `why` message.

### `POST /orders`
- **Auth**: Bearer token (shop)
- **Body**:
```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "items": [{"product_id": 3, "qty": 10}]
}
```
- **Response `200`**:
```json
{"order_id": 42}
```
- **Rules**: Idempotent per `(shop_id, request_id)` so double-taps return the same `order_id`.

### `GET /orders`
- **Auth**: Bearer token
- **Response `200`**: List of orders scoped to the caller (own orders for shop; incoming orders for distributor). Each item includes `id`, `request_id`, `shop_name`, `shop_phone`, `status`, `note`, `created_at`, and `items` (`[{product_id, name, qty, unit}]`).

### `PATCH /orders/{id}`
- **Auth**: Bearer token (distributor)
- **Body**:
```json
{"status": "accepted", "note": "Dispatching tomorrow morning"}
```
- `status`: `"accepted"` | `"query"` | `"delivered"`
- **Response `200`**:
```json
{"id": 42, "status": "accepted", "note": "Dispatching tomorrow morning"}
```

### `POST /invoices`
- **Auth**: Bearer token (distributor)
- **Input**: Multipart CSV file (`file`) with header `shop_phone,date,product,qty,unit` (or raw CSV body).
- **Response `200`**:
```json
{"added": 12, "errors": ["Row 4: unknown product 'xyz'"]}
```
