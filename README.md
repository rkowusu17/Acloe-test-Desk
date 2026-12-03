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

To see what happens when a fulfil times out, put the test proxy between the desk and the API:

```bash
node scripts/slow-proxy.mjs late   # fulfil is saved, but the reply arrives too late (or: lost = never arrives)
ORDERS_API_URL=http://localhost:4100 npm run dev
```

## Tests

```bash
npm test          # 28 tests
npm run check     # typecheck + lint + tests
```

The tests use `docs/orders.json` (the calm server's orders, with fixed times) plus the messy values the live API actually sent. They cover:

- **The money rules** (`orders-rules`): only a paid order can be fulfilled; on-hold, part-refunded and unrecognised orders ask for a cross-check; a scan opens the exact number; line totals are not multiplied by quantity again; an unreadable total shows "Check total", never £NaN.
- **Cleaning live data** (`normalise`): `"Paid "` becomes paid, `"1,233.00"` becomes 1233, Unix seconds become the right date, missing names stay missing, and phone numbers are dropped.
- **Search, filter, sort, paging** (`orderQuery`): totals sort as numbers with unreadable ones last; accent-insensitive name search; the exact number comes first; status counts for the filter.
- **The server routes** (`api-routes`): the key stays on the server; every page is read and cleaned; a 429 is waited out, and six packers share one load; the last good copy is served, marked stale, when a refresh fails; a fulfil without a version is refused; a timed-out fulfil is checked before the packer is told anything.
- **The fulfil control** (`FulfilPanel`): there is no button for unpaid orders; a fulfil sends the version on screen; a conflict tells the packer not to pack twice.

## Using the desk

| To | Do this |
|---|---|
| Open an order with the scanner | Scan the parcel. The scanner types the number and presses Enter, and the order opens. This works wherever focus is: digits typed on a button or link go to the scan box, so a scan's Enter can never press the wrong button. |
| Search | Type a customer name or part of a number in **Scan or search**. The list filters as you type. |
| Filter or sort | Use **Show** (each status with its count) and **Sort by**, or click a column heading (Customer, Total, Date) on wide screens. |
| Fulfil | Open a paid order and press **Mark #1234 fulfilled**. Focus returns to the scan box, ready for the next parcel. |
| Go back | **Back to orders**, or press Escape. You return to the same search and page. |

From the keyboard alone: Tab moves through everything, `/` jumps to the scan box, Enter opens or fulfils, and Escape goes back.

## How it is built

```
app/
  page.tsx                  orders list
  orders/[id]/page.tsx      one order
  api/orders/route.ts         GET list: search/filter/sort/page over the shared, cleaned snapshot
  api/orders/lookup/route.ts  GET exact order number (the scan): snapshot first, then the API
  api/orders/[id]/route.ts    GET one order (live), PATCH fulfil (version required, timeouts re-checked)
components/
  ui/                       generic pieces: Button, StatusBadge, Pagination, loading/empty/error states
  layout/                   AppHeader
  orders/                   ScanBar, OrdersDesk, OrdersTable, OrdersToolbar, OrderDetail, OrderLines, FulfilPanel
lib/
  server/ordersApi.ts       the only code that talks to the Orders API (server-only, waits out 429s)
  server/orderStore.ts      shared 5-second snapshot of all orders, cleaned page by page
  normalise.ts              turns whatever the API sends into one clean shape; flags what it can't read
  orderQuery.ts             search, filter, sort and paging (pure)
  client/                   browser fetch calls and React Query hooks
  orders.ts                 business rules (canFulfil, crossCheckWarning, parseOrderNumber, linesMismatch)
  format.ts                 money and London-time formatting
  listParams.ts             search/filter/sort/page, kept in the URL
tests/
docs/                       the brief, API notes, mock server and fixtures as provided
```

### Main choices

- **The browser never sees the API key.** The notes say it is the key for the whole platform, so the browser calls our own `/api/*` routes and only the Next.js server holds the key, in env vars without the `NEXT_PUBLIC_` prefix.
- **No phone numbers on the desk.** Tomasz says phone numbers are for the owner and customer care, not every packer. Without logins we cannot tell who is who, so the server removes `phone` from every response. Showing it to the owner needs roles and the narrower key Tomasz mentioned.
- **The server decides the order's status, not the screen.** The fulfil button exists only for paid orders. It always sends the order's `version`, so if someone else changed the order first the API answers 409, and the desk shows the order as it is now. Our route refuses a fulfil with no version, because the upstream API quietly accepts one and skips its conflict check. Nothing is shown as fulfilled until the server confirms it.
- **Our server cleans the data and does the search, filter, sort and paging.** On the live platform the API's sort is broken, its search is fuzzy and its list data is messy, so our server reads all of today's orders (3–4 pages), cleans each page as it arrives, and serves pages of 50 from one shared 5-second copy. Details are in `DECISIONS.md`. The list state lives in the URL, so refresh and Back keep your place.
- **Scanner.** Enter opens only the order whose number matches exactly, checking the API directly if it's brand new. If none matches, the desk says "No order #2290" and offers to show partial matches.
- **Refreshes every minute** while the page is visible, pauses when the phone is locked or the tab is hidden, and refreshes on returning to it. There is also a Refresh button. If a refresh fails, the desk says the list may be out of date rather than showing old data as current.
- **Times are shop times.** Dates are shown in London time with real clock times. "Updated" times come from our server, because some packers' phones have the wrong clock.
- **Accessible on old phones.** It is dark by default. On narrow screens the table becomes cards. Everything is sized in rem, so the large-text setting works. Touch targets are at least 44px. Each status has a symbol and words as well as a colour (for Joe, who is colour blind), and focus is always visible.

### More detail

- `DECISIONS.md`: what broke on the live API, what I changed, what I left out (Excel export, TV view, logins and roles, live push, cancel), and the questions for Kerbwise.
- `REVIEW.md` and `REPLY.md`: the Step 3 review and the reply to Hannah.
