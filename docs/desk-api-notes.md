# Orders API v1 (notes from the platform)

Run the mock with `node orders-server.js` (Node 18 or newer, no packages). It listens on port 4000 and keeps its data in memory, so restart it to reset.

- **Step 1:** `node orders-server.js` is the calm system that these notes describe.
- **Step 2:** `node orders-server.js --real` behaves like the live platform on a busy day. New orders arrive as they do in the shop; to make one arrive now, send `POST /dev/new-order`.

Every request needs the header `Authorization: Bearer desk-demo-key`. Without it the API answers 401. Responses are JSON. Money is in pounds (GBP). The API allows requests from any website, so you can call it from a browser.

## GET /orders

Query:

- `q`: finds orders by customer or by order number
- `status`: one of new, paid, fulfilled, cancelled
- `sort`: createdAt, total, customer or status
- `dir`: asc or desc (default desc)
- `page`: starts at 1
- `pageSize`: default 20, at most 50

Returns `{ "orders": [Order], "page": 1, "pageSize": 20, "total": 148 }`. `total` is the number of orders that match.

## GET /orders/:id

Returns one order with its `lines`, an `address` and `notes`, or 404. Each line is `{ "name": string, "qty": integer, "lineTotal": number }`, and `lineTotal` is the price of the whole line (already multiplied by `qty`). Till orders have no address.

## Order

| field | type | notes |
|---|---|---|
| id | string | for example `ord_2201` |
| number | integer | the number printed on the parcel |
| customerName | string | |
| phone | string | the customer's number |
| status | string | `new`, `paid`, `fulfilled` or `cancelled` |
| total | number | order total in pounds, 2 decimals |
| itemCount | integer | |
| createdAt | string | ISO 8601 with a time zone |
| channel | string | `web`, `whatsapp` or `pos` (the till) |
| version | integer | goes up by one every time the order changes |

## PATCH /orders/:id

Changes the status. Body: `{ "status": "fulfilled" | "cancelled", "version": number }`. Only a paid order can be fulfilled.

Answers:

- 200 the updated order
- 404 unknown order
- 409 conflict
- 422 the request is not valid
- 429 too many requests
