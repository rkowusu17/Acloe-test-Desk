# Brief: an order desk for Kerbwise

This is a forwarded email thread. Kerbwise and everyone in it are invented for this exercise.

**About Kerbwise.** A London startup, two years old, eleven people. Independent shops (bakeries, florists, delis, gift shops) use Kerbwise to take orders, send them out with same-day couriers and talk to their customers. You are an engineer from Acloe who has just joined their team.

---

**From:** Hannah Whitlock, founder of Kerbwise
**To:** you

Hi, welcome aboard. Our busiest shops handle about 150 orders a day through their website, WhatsApp and the till. Today their staff pack from a printed list, and nobody can see what has been packed and what has not. Our pilot shop, Fern & Thistle in Hackney, has agreed to try an order desk in the browser.

What I picture:

- A page where the shop's team sees the orders. They can find one fast, by the customer or by the order number, and sort by the columns.
- They open an order to see what is in it, and press a button when it is packed ("fulfilled"). A mistake here costs the shop money, so an order that has not been paid must never be marked fulfilled.
- It should update by itself when a new order comes in.
- An Excel export for the shop's accountant.
- Dark mode, because the packing room is dim.
- I want it to look as clean as Shopify's admin.
- The owner uses an iPad and a laptop. The packers use their phones, and there is a big TV in the packing room.

Thanks,
Hannah

---

**From:** Marcus Reid, operations (he spends two days a week in the pilot shops)
**To:** you, Hannah

Some things from the packing room. The packers have a barcode scanner: it types the order number and presses Enter. Please make that work without touching the mouse. Most of them have older Android phones with small screens and several use the large text setting. A few phones have the wrong date and time. Joe is colour blind: red and green look the same to him. The TV is read from about 3 metres away. Six people use the desk at the same time, and sometimes two of them grab the same order.

---

**From:** Tomasz Zielinski, developer (he built the first version of the platform)
**To:** you, Hannah

Quick notes from me. The API is the one described in `desk-api-notes.md`. The key in the notes is the one the whole platform uses; I will give you a narrower one later. Customers' phone numbers are personal data and we have to be able to justify who sees them: the owner and customer care, not every packer. I am travelling this week and will not see replies until Friday.

---

## What you are building

An order desk in React. Next.js is what we use, so it is a good choice, but a plain React setup is fine if you say why. The steps are on the challenge page. Use the mock API in `desk-api-notes.md` and `orders-server.js` (run it with Node; it needs no packages).
