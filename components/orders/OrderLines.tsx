import { formatMoney } from '@/lib/format'
import { linesMismatch } from '@/lib/orders'
import type { OrderDetail } from '@/lib/types'

export function OrderLines({ order }: { order: OrderDetail }) {
  const diff = linesMismatch(order)
  return (
    <>
      <table className="lines">
        <caption className="visually-hidden">What is in order #{order.number}</caption>
        <thead>
          <tr>
            <th scope="col" className="num">
              Qty
            </th>
            <th scope="col">Item</th>
            <th scope="col" className="num">
              Price
            </th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line, i) => (
            <tr key={`${line.name}-${i}`}>
              <td className="num lines__qty">{line.qty > 0 ? `${line.qty} ×` : '?'}</td>
              <td>{line.name}</td>
              {/* lineTotal is already the price of the whole line: never multiply by qty again. */}
              <td className="num">{formatMoney(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={2}>
              Total
            </th>
            <td className="num lines__total">{formatMoney(order.total)}</td>
          </tr>
        </tfoot>
      </table>
      {diff === null && (
        <p className="notice notice--warn" role="alert">
          Part of this order&apos;s prices could not be read. Check the total with the shop owner before putting a slip in the
          bag.
        </p>
      )}
      {diff !== null && diff !== 0 && order.total !== null && (
        <p className="notice notice--warn" role="alert">
          The items add up to {formatMoney(order.total + diff)}, not the order total of {formatMoney(order.total)}. Check
          with the shop owner before packing.
        </p>
      )}
    </>
  )
}
