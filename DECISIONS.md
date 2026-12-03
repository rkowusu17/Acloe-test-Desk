# Decisions

How the desk holds up against the live platform on a busy day (`node docs/orders-server.js --real`), what I changed, what I left out, and what I would ask Kerbwise.

I tested by using the desk as a packer would: loading everything, searching, scanning, sorting, opening and fulfilling. I also ran six phones at once, scanned an order seconds after it arrived, and had two packers press fulfil on the same order together. I did not unpack the mock server's code. Everything below was found by using it, as it would be with the real platform. Before and after screenshots are in `docs/step2/`.

## What I found, worst first

I ranked by the brief's test: what would cost the shop money, or show a packer something false.

| # | Found on the live API | Effect on the Step 1 desk | Risk |
|---|---|---|---|
| 1 | List statuses come in mixed spellings (`Paid`, `paid`, `New`, `"new "`), plus two the notes never mention: `on_hold` and `part_refunded` | Blank status badges. A packer could not tell paid from unpaid in the list | False information |
| 2 | Some totals arrive as text (`"1,233.00"`) | **£NaN** | False information |
| 3 | Some dates arrive as Unix seconds (`1796289047`) | "21 Jan" (a 1970 date) | False information |
| 4 | The API's sort does not work: `sort=total` returns them unsorted | The list said "Total, highest first" but was not | False information |
| 5 | Search is fuzzy: `q=2273` also returns 2293, and `q=2343` returns 2255 | Confusing results. The scan was already safe because it opens exact matches only | Wrong order opened, if a scan ever picked the first result |
| 6 | Bursts are refused: of 12 requests at once, 6 got **429** `slow_down` with `Retry-After: 3` | Error screens when several packers load at once | Desk unusable at peak |
| 7 | New orders arrive about every 75 seconds and push rows down between pages | An order could show on two pages, or be skipped | Missed order |
| 8 | Fulfils take about 0.9s. `Idempotency-Key` and `If-Match` are advertised in CORS but **ignored**. A PATCH with no version is accepted, skipping the conflict check | A slow fulfil invites a second tap. Only the version stops a double fulfil | Double packing, or a wrong record |
| 9 | Names can be `null`, very long, have extra spaces, or contain emoji or `<script>` | Blank cells. React already shows `<script>` as text, so it was never run | Minor |

The **single-order endpoint** (`GET /orders/:id`) was clean on every order I read, and it agreed with the list once the list was cleaned. It also correctly refuses to fulfil `new`, `on_hold` and `part_refunded` orders (409).

## What I decided, and why

**1. Clean every order on our server, one page at a time as it arrives** (`lib/normalise.ts`).
Statuses are trimmed and lowercased; text totals are read as pounds; Unix seconds become dates; names are tidied. The rule is to fix what has one obvious meaning and flag what does not. A total that can't be read shows as "⚠ Check total", never £0. An unrecognised status becomes "Check status" with a cross-check warning, never a guess. A wrong total or status costs more than a visible warning.

**2. Read all of today's orders into one shared copy, and search, filter, sort and page it ourselves** (`lib/server/orderStore.ts`, `lib/orderQuery.ts`).
About 150 orders a day is 3–4 pages. Page 1 gives the total; the rest are fetched together and cleaned as each one lands. Duplicates are dropped (keeping the newest version), and if orders arrived mid-read we fetch up to two more pages. Sorting waits until every page is in, because you cannot know the top 50 by total without seeing all of them. Showing a partial page first would put the wrong orders on screen. The desk still shows pages of 50.
- **Shared and short-lived (5s), single-flight.** Six phones cost the API one load every few seconds, not six. Requests that arrive during a load wait for it instead of starting their own.
- **When a refresh fails, the desk keeps the last good copy, marked stale.** It says "may be out of date" rather than showing nothing or pretending the data is fresh.
- **The order page is always read live,** never from the shared copy. The decision to fulfil is made on fresh data.

**3. Respect 429s.** Our server waits for `Retry-After` (capped at 3.5s) and retries, twice for reads and once for a fulfil. Retrying a fulfil after a 429 is safe: a 429 means the change was not applied, and if the order changed meanwhile, the version turns the retry into a 409.

**4. Scanning checks the shared copy, then asks the API** (`/api/orders/lookup`).
A scan is instant from the shared copy. If the number isn't there (it may have arrived in the last few seconds), the server asks the API directly before saying "No order #N". This was tested with an order created and scanned straight away.

**5. Fulfil is decided by the server's answer, never by the screen.**
- There is only a button for `paid`. Our route refuses a fulfil without a version, closing the API's loophole.
- **If a fulfil times out, our server re-reads the order and reports what's true.** If it's now fulfilled, the packer sees "done". If it's unchanged, they see "not saved, try again". If it can't be checked, they see "we can't tell, don't pack it twice". Fulfils on the mock took about 0.9s, so I tested this live with `scripts/slow-proxy.mjs`, a small proxy between the desk and the real API. In "late" mode the fulfil is saved but the reply is held for 10s: the packer saw "✓ marked fulfilled", and the API agreed. In "lost" mode the fulfil never arrives: the packer saw "Not saved… still paid. Try again", and the API agreed (still paid, version 1). Screenshots are in `docs/step2/`, and a unit test covers it too.
- **Conflict messages are neutral:** "already marked fulfilled (maybe an earlier tap went through, or another packer did it)". With a slow API, the "someone else" is often the packer's own first tap.
- **Two packers pressing fulfil together:** one succeeds, and the other is told not to pack it twice. This was tested with two browsers.

**6. A status filter with counts, and a cross-check warning.**
The "Show" filter is a dropdown with a count on every option: All orders (148) · To pack (66) · Not paid · On hold · Part refunded · Fulfilled · Cancelled, plus "Check status" when one appears. Packers see at a glance how many orders are waiting. I first built it as a row of tabs, then switched to a dropdown: with seven options and large text, the tabs took half a phone screen before the first order, and a native select is easy to use with the keyboard and screen readers on every phone. On-hold and part-refunded orders stay visible but clearly marked: hiding them leads to "where's my order?". Opening one shows a warning telling the packer to cross-check with the shop owner, and there is no fulfil button.

### Trade-offs I accepted

- **The shared copy lives in the server's memory.** On a serverless host, each instance has its own copy. With one shop that's fine. Many shops would need a shared cache (Redis) and per-shop keys.
- **Reading every page doesn't scale forever.** It's right at a few hundred orders a day. Beyond that, the fix belongs on the platform: a working sort, or a "today only" filter. See the questions below.
- **Up to 5 seconds of staleness in the list.** The order page is always live, and fulfils update the shared copy at once.

## What I chose not to do, and why

| Left out | Why |
|---|---|
| **Live push of new orders** (WebSockets or server-sent events) | The API has no push. A 1-minute refresh (paused while the phone is locked), refresh on returning to the tab, a Refresh button, and the scan look-up through to the API cover the packing room. |
| **Excel export** | It's for the accountant, not the packing room, and nothing breaks without it. It's next on the list: a CSV/XLSX route over the same cleaned snapshot is small, but needs a decision on columns, date range and who may download (phone numbers?). |
| **TV view (read from 3m)** | It needs its own layout (large type, "to pack" queue only, no controls). It's worth doing properly once the desk is trusted, not half-done now. |
| **Logins, roles, phone numbers for the owner** | It needs a decision on accounts and the narrower key Tomasz mentioned. Until then, phone numbers never leave our server. |
| **Cancel or undo a fulfil** | The API can cancel but not un-fulfil. A wrong cancel loses a sale, so it's owner-only once roles exist. |
| **Light theme, "Shopify-clean" polish** | Dark is the default for the dim packing room. Polish comes after correctness. |
| **Offline mode / queued fulfils** | Queuing a fulfil to send later risks double packing and "fulfilled" records that never reached the server. It's better to say clearly that it was not saved. |
| **Relying on `Idempotency-Key`** | The API advertises it but ignores it. I tested: the same key twice gave a 200 and then a 409. The version check is what actually protects us. |
| **Packing slips and packer notes** | They're in Kwesi's PR (see REVIEW.md), and notes need a server-side store everyone can see. |

## What I would ask Kerbwise

**Tomasz (platform):**
1. Why does `GET /orders` send different formats from `GET /orders/:id` (status casing, text totals, Unix seconds)? Can the list be fixed at the source, so every client doesn't need its own cleaning?
2. Can `sort` be fixed, and can we have a date filter (`createdAfter`) so the desk reads only today's orders?
3. Please send the full list of statuses. What do `on_hold` and `part_refunded` mean in the shop, and who can change them?
4. Will `Idempotency-Key` be honoured? It's in the CORS headers but has no effect.
5. What are the rate limits, per key or per IP? The narrower key for the desk: read orders and fulfil only, with no phone numbers?
6. Is there a webhook or event feed for new orders, to replace polling?

**Marcus and Fern & Thistle (the shop):**
1. Can a part-refunded order ever be packed (the remaining items), or must the owner always step in?
2. Should packers see on-hold orders at all, or only the owner?
3. Does "fulfilled" mean packed, or handed to the courier? It changes when a packer should press it.
4. When a packer presses fulfil by mistake, who fixes it, and how?
5. What should the TV show: only the "to pack" queue, oldest first?

**Hannah:**
1. Is Excel export needed for this pilot, or by month-end? And should it include phone numbers? That decides who may download it.
