# Pull request to review: the order panel

This is a pull request from Kwesi, a newer engineer on the team, on the order desk. Review it as you would on a client project. The repository is not included; the changed files are below. `lib/api.ts` already has `getOrder` and is not part of the change.

---

**Title:** Add the order panel with a packing note and the packing slip

**Description:**

Opening an order now shows a panel with its lines and the total, a note box so packers can leave a message for each other, and a packing slip to print and put in the bag. Enter prints the slip, so with the scanner you can scan and print without the mouse, and Escape closes the panel. Notes are saved as you type so nothing is lost. Tested on my laptop with the office printer, works fine.

**Files changed:** `app/orders/OrderPanel.tsx`, `app/orders/OrderPanel.test.tsx`, `app/orders/panel.css`

---

## app/orders/OrderPanel.tsx

```tsx
'use client'
import { useEffect, useState } from 'react'
import { getOrder } from '../../lib/api'
import './panel.css'

export default function OrderPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const [order, setOrder] = useState<any>(null)
  const [note, setNote] = useState(localStorage.getItem('note-' + id) || '')

  useEffect(() => {
    getOrder(id).then(setOrder)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') window.print()
      if (e.key === 'Escape') onClose()
    })
  }, [id])

  function saveNote(text: string) {
    setNote(text)
    localStorage.setItem('note-' + id, text)
  }

  if (!order) return <div className="panel">Loading…</div>
  const total = order.lines.reduce((sum: number, l: any) => sum + l.lineTotal * l.qty, 0)

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Order #{order.number}</h2>
        <span className="close" onClick={onClose}>×</span>
      </div>
      <table>
        {order.lines.map((l: any) => (
          <tr key={l.name}>
            <td>{l.qty} × {l.name}</td>
            <td>£{(l.lineTotal * l.qty).toFixed(2)}</td>
          </tr>
        ))}
      </table>
      <p className="total">Total £{total.toFixed(2)}</p>
      <textarea placeholder="Note for the other packers" value={note} onChange={(e) => saveNote(e.target.value)} />
      <div className="slip">
        <h3>Packing slip #{order.number}</h3>
        <p>{order.customerName} · {order.phone}</p>
        <p>{order.address?.line1}, {order.address?.area}</p>
        <p dangerouslySetInnerHTML={{ __html: order.notes }} />
        <p>Total £{total.toFixed(2)}</p>
      </div>
      <button onClick={() => window.print()}>Print slip</button>
    </div>
  )
}
```

## app/orders/panel.css

```css
.panel { position: fixed; right: 0; top: 0; bottom: 0; width: 420px; background: #fff; padding: 24px; }
.close { font-size: 14px; cursor: pointer; }
.slip { margin-top: 24px; border-top: 1px dashed #ccc; }
```

## app/orders/OrderPanel.test.tsx

```tsx
import { render } from '@testing-library/react'
import OrderPanel from './OrderPanel'

test('renders', () => {
  const { container } = render(<OrderPanel id="ord_2201" onClose={() => {}} />)
  expect(container).toMatchSnapshot()
})
```
