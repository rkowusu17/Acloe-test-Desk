# Review: "Add the order panel with a packing note and the packing slip"

Kwesi, thanks for this. Designing for the scanner first is exactly right for the packing room, and so are Escape to close and a slip that prints without the mouse. The problems below are not about effort. They are things that only show up with real orders, real data and more than one device, and the log from Fern & Thistle (build 15, 12 Nov) shows each of them happening. I've put them in order of harm to the shop, with the reason behind each, because the reasons will come up again in other work.

**Verdict: request changes.** Problems 1–5 block the merge. The rest can follow in a second PR.

---

## 1. Every opened panel adds another Enter listener, and Enter prints whatever is on screen (blocks)

```tsx
useEffect(() => {
  getOrder(id).then(setOrder)
  window.addEventListener('keydown', (e) => { ... })   // never removed
}, [id])
```

**What happens.** The effect runs every time a panel opens, and the listener is never removed. After four orders, one Enter prints four times. The log shows it exactly: `print() x1`, `x2`, `x3`, `x4`, then `Escape -> panel closed x4`. That is Marcus's "same slip four times". It gets worse all day until someone reloads the page.

It is also worse than duplicates. The scanner presses Enter as part of every scan, and that Enter now prints. At 13:05:52 the scan of 2270 triggered a print one second *before* order 2270 had loaded (`GET ... 13:05:53`). So it printed whatever the panel was showing at that moment, which could be the previous order's slip, going into this order's bag. Enter also prints while someone is typing in the note box.

**Why.** An effect that subscribes to something (a listener, a timer, a socket) must return a function that unsubscribes. Otherwise each run adds a subscriber. The handler also captures the `onClose` from the first render, so it can call a stale callback.

**Fix.** Printing is a deliberate action, so give it a button, and don't let Enter print. If you want a shortcut, use one the scanner never sends, only when the order has loaded, and clean it up:

```tsx
useEffect(() => {
  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose()
  }
  window.addEventListener('keydown', onKey)
  return () => window.removeEventListener('keydown', onKey)
}, [onClose])
```

A test that opens two panels and presses a key once would have caught this. See 7 below.

## 2. The total multiplies `lineTotal` by `qty` a second time (blocks)

```tsx
const total = order.lines.reduce((sum, l) => sum + l.lineTotal * l.qty, 0)
<td>£{(l.lineTotal * l.qty).toFixed(2)}</td>
```

**What happens.** In this API, `lineTotal` is already the price of the whole line (`desk-api-notes.md`: "`lineTotal` is the price of the whole line (already multiplied by `qty`)"). Any line with 2 or more items is counted again. Order 2273 was £88 and its slip said **£132**. Every order in the log is wrong the same way: 2265 £160.90 → £241.35, 2270 £185.90 → £309.84, 2274 £149.50 → £249.16. Customers were charged correctly; the slip in the bag is wrong.

**Why.** Money shown to a customer should come from one place, the server, not be recalculated on the screen. The API already sends `order.total`. Working it out again in the browser gives a second answer that can disagree with the first, and here it did.

**Fix.** Show `order.total` and each `l.lineTotal` as they come. If you want a safety check, add up the `lineTotal`s and show a warning if they don't match `order.total`, rather than printing your own number. Format money with `Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })`, not `£` + `toFixed`.

## 3. The slip prints the customer's phone number, and renders the customer's note as HTML (blocks)

```tsx
<p>{order.customerName} · {order.phone}</p>
<p dangerouslySetInnerHTML={{ __html: order.notes }} />
```

**What happens.**
- **The phone number.** Tomasz said phone numbers are for "the owner and customer care, not every packer". Here it's shown to every packer and printed on a slip that travels in the bag past couriers and neighbours.
- **The note.** `notes` is text the *customer* typed on the website. Rendering it as HTML means a customer can put a `<script>` or an `<img onerror=…>` in their note and run code on the packing-room laptop. That laptop holds a session and, in our setup, a platform-wide API key.

**Why.** Treat anything that came from outside as text, never as code. React escapes text for you, and `dangerouslySetInnerHTML` switches that off. The name is the warning. Personal data should be cut out on the server, not merely left unshown, so it never reaches the device.

**Fix.** `<p>{order.notes}</p>`, plus `white-space: pre-line` if line breaks matter. Remove `phone` from the slip and the panel. Better still, have the server stop sending it to the desk at all.

## 4. "Notes are saved as you type" saves them only on that one device (blocks)

```tsx
const [note, setNote] = useState(localStorage.getItem('note-' + id) || '')
...
localStorage.setItem('note-' + id, text)
```

**What happens.** `localStorage` belongs to one browser on one device. The note about the birthday card was typed on the laptop at 13:02:40, and at 13:20:11 the packer's phone opened 2265 to an empty box. The feature can't do what the description promises, and the packers trusted that promise. There are two more bugs here:
- The `useState` initial value is read only once. If the panel stays open and `id` changes, the previous order's note is shown, and then saved, on the new order.
- `localStorage` doesn't exist during Next.js server rendering, so this line can crash the page before the browser takes over.

**Why.** Something shared by a team has to live on the server. Browser storage is for things that belong to one person on one device, like a remembered filter.

**Fix.** The Orders API has no notes endpoint, so this needs a decision first: ask Tomasz for a notes field or a small notes store. Until then, take the note box out rather than ship a box that looks shared and isn't. A missing feature is safer than one that quietly loses messages.

## 5. The panel never shows the status, and doesn't handle slow, failed or out-of-order loads (blocks)

```tsx
getOrder(id).then(setOrder)
if (!order) return <div className="panel">Loading…</div>
```

**What happens.**
- **No status.** The panel never shows whether the order is paid, and it lets you print a slip for an unpaid or cancelled order. A packer can scan, print, pack and send an order that was never paid.
- **Out-of-order answers.** If two scans are close together and the first request answers last, `setOrder` puts the *first* order on screen under the second scan. Together with problem 1, that's the wrong slip in the wrong bag.
- **Failures.** If `getOrder` fails there's no `.catch`, so the panel says "Loading…" forever.

**Why.** Every request can be slow, fail, or come back after a newer one. On the live platform on a busy day, all three happen. The screen should only ever show the answer to the latest question, and should say clearly when there isn't one.

**Fix.**
- Show the status prominently, and only offer packing actions for `paid`.
- Ignore stale answers, with an `ignore` flag or an `AbortController` in the effect's cleanup, or use the data library the desk already has (TanStack Query) to handle this for you.
- Show an error with a "Try again" button.
- Reset the order when `id` changes, so the old order is never shown under the new number.

---

## Also worth fixing (not blocking)

6. **Keyboard and phone use.**
   - The close "button" is a `<span onClick>`. It can't be reached with the keyboard, has no name for screen readers, and is a 14px target. Use `<button aria-label="Close">`.
   - The panel isn't announced or focused when it opens.
   - It's `420px` wide on 390px phones, and white in a dark app.
   - The table has no header row, and `key={l.name}` breaks if the same item appears twice.
7. **The test doesn't test anything.** It renders without mocking `getOrder`, so the snapshot is of "Loading…", and it would pass with every bug above. Test behaviour instead, with the API mocked:
   - Opening two panels then pressing Enter prints at most once.
   - A line of 2 × £22 (`lineTotal: 44`) shows a total of £44, not £88.
   - Notes containing `<b>` show as text.
   - Unpaid orders can't be printed.
8. **Printing prints the whole page.** There's no `@media print` stylesheet, so the slip comes out with the panel and the page behind it. Print just `.slip`.
9. **`any` everywhere** hides exactly the mistakes in 2 and 4. An `OrderDetail` type with `lineTotal` documented as "already includes qty" would have made the bug in 2 easier to spot.

"Tested on my laptop with the office printer" is worth reflecting on: the bugs only appear with a scanner, several orders in a row, quantities above 1, and a second device. Testing the way the packers work (scan, scan, scan, then open on a phone) would have shown all five. Happy to pair on the fixes.
