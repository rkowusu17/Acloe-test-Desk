# Kerbwise order desk

A browser order desk for the packing room at Fern & Thistle. Packers scan or search for an order, check what is in it, and mark it fulfilled. An order that has not been paid can never be fulfilled.

Built with Next.js 15 (App Router), React 19, TypeScript and TanStack Query. Plain CSS, no UI library.

## Run it (about 2 minutes)

You need Node 18.18 or newer.

```bash
npm install
cp .env.example .env.local     # API address and key, read on the server only

# terminal 1: the mock orders API on port 4000
npm run api                    # Step 1, the calm system
# npm run api:real             # Step 2, a busy day on the live platform

# terminal 2: the desk on port 3000
npm run dev                    # or: npm run build && npm start
```

Open http://localhost:3000.

The mock keeps its data in memory. Restart it to reset (for example, after fulfilling orders).

## Tests

```bash
npm test          # 14 tests: business rules, server routes, fulfil control
npm run check     # typecheck + lint + tests
```

The tests use `docs/orders.json`, the same orders the calm server sends, with fixed times. They cover:

- **The money rules** (`tests/orders-rules.test.ts`): only a paid order can be fulfilled; a scan opens the exact order number, not a partial match; line totals are not multiplied by quantity again; times show in London time whatever the device's time zone.
- **The server routes** (`tests/api-routes.test.ts`): the key is added on the server; phone numbers never reach the browser (in a 409 conflict body either); a fulfil without a version is refused; an unreachable API gives a clear 502.
- **The fulfil control** (`tests/FulfilPanel.test.tsx`): there is no button for an unpaid order; a fulfil sends the version on screen; when someone else fulfilled first, the packer is told instead of the order being fulfilled twice.

## Using the desk

| To | Do this |
|---|---|
| Open an order with the scanner | Scan the parcel. The scanner types the number and presses Enter, and the order opens. This works wherever focus is: digits typed on a button or link go to the scan box, so a scan's Enter can never press the wrong button. |
| Search | Type a customer name or part of a number in **Scan or search**. The list filters as you type. |
| Filter or sort | Use **Status** and **Sort by**, or click a column heading (Customer, Total, Date) on wide screens. |
| Fulfil | Open a paid order and press **Mark #1234 fulfilled**. Focus returns to the scan box, ready for the next parcel. |
| Go back | **Back to orders**, or press Escape. You return to the same search and page. |

From the keyboard alone: Tab moves through everything, `/` jumps to the scan box, Enter opens or fulfils, and Escape goes back.

## How it is built

```
app/
  page.tsx                  orders list
  orders/[id]/page.tsx      one order
  api/orders/route.ts       GET list    (server: adds key, strips phone, pages of 50)
  api/orders/[id]/route.ts  GET, PATCH  (server: requires a version to fulfil)
components/
  ui/                       generic pieces: Button, StatusBadge, Pagination, loading/empty/error states
  layout/                   AppHeader
  orders/                   ScanBar, OrdersDesk, OrdersTable, OrdersToolbar, OrderDetail, OrderLines, FulfilPanel
lib/
  server/ordersApi.ts       the only code that talks to the Orders API (marked server-only)
  client/                   browser fetch calls and React Query hooks
  orders.ts                 business rules (canFulfil, parseOrderNumber, linesMismatch)
  format.ts                 money and London-time formatting
  listParams.ts             search/filter/sort/page, kept in the URL
tests/
docs/                       the brief, API notes, mock server and fixtures as provided
```

### Main choices

- **The browser never sees the API key.** The notes say it is the key for the whole platform, so the browser calls our own `/api/*` routes and only the Next.js server holds the key, in env vars without the `NEXT_PUBLIC_` prefix.
- **No phone numbers on the desk.** Tomasz says phone numbers are for the owner and customer care, not every packer. Without logins we cannot tell who is who, so the server removes `phone` from every response. Showing it to the owner needs roles and the narrower key Tomasz mentioned.
- **The server decides the order's status, not the screen.** The fulfil button exists only for paid orders. It always sends the order's `version`, so if someone else changed the order first the API answers 409, and the desk shows the order as it is now. Our route refuses a fulfil with no version, because the upstream API quietly accepts one and skips its conflict check. Nothing is shown as fulfilled until the server confirms it.
- **Search, filter, sort and paging are done by the API**, in pages of 50 (its maximum). The state lives in the URL, so refresh and Back keep your place.
- **Scanner.** The API's search matches parts of numbers ("227" finds 2270 to 2279), so Enter opens only the order whose number matches exactly. If none does, the desk says "No order #2290" and offers to show the partial matches.
- **Refreshes every minute** while the page is visible, pauses when the phone is locked or the tab is hidden, and refreshes on returning to it. There is also a Refresh button. If a refresh fails, the desk says the list may be out of date rather than showing old data as current.
- **Times are shop times.** Dates are shown in London time with real clock times. "Updated" times come from our server, because some packers' phones have the wrong clock.
- **Accessible on old phones.** It is dark by default. On narrow screens the table becomes cards. Everything is sized in rem, so the large-text setting works. Touch targets are at least 44px. Each status has a symbol and words as well as a colour (for Joe, who is colour blind), and focus is always visible.

### Not in this step

Excel export, the TV view, logins and roles, cancelling orders, and a light theme. Reasons and next steps are in `DECISIONS.md`.
