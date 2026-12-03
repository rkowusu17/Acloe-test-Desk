// Test tool: sits between the desk and the orders API and makes fulfils (PATCH) time out, so the
// desk's "did it save or not?" handling can be checked live. Everything else passes straight through.
//
//   node scripts/slow-proxy.mjs late   # PATCH reaches the API and is saved, but the reply comes 10s later
//   node scripts/slow-proxy.mjs lost   # PATCH never reaches the API; the connection hangs for 10s
//
// Then run the desk against it:  ORDERS_API_URL=http://localhost:4100 npm run dev
import http from 'node:http'

const MODE = process.argv[2] ?? 'late'
const TARGET = { host: 'localhost', port: 4000 }
const PORT = 4100
const DELAY_MS = 10_000 // longer than the desk's 8-second timeout

if (!['late', 'lost'].includes(MODE)) {
  console.error('Usage: node scripts/slow-proxy.mjs late|lost')
  process.exit(1)
}

function forward(req, body) {
  return new Promise((resolve, reject) => {
    const up = http.request({ ...TARGET, method: req.method, path: req.url, headers: req.headers }, (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
    })
    up.on('error', reject)
    up.end(body)
  })
}

http
  .createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = Buffer.concat(chunks)

    if (req.method === 'PATCH') {
      if (MODE === 'lost') {
        console.log(`${req.url}: PATCH dropped, holding the connection ${DELAY_MS / 1000}s`)
        setTimeout(() => res.destroy(), DELAY_MS)
        return
      }
      const result = await forward(req, body)
      console.log(`${req.url}: PATCH applied by the API (${result.status}), reply held ${DELAY_MS / 1000}s`)
      setTimeout(() => {
        if (res.destroyed) return
        res.writeHead(result.status, result.headers)
        res.end(result.body)
      }, DELAY_MS)
      return
    }

    try {
      const result = await forward(req, body)
      res.writeHead(result.status, result.headers)
      res.end(result.body)
    } catch {
      res.writeHead(502)
      res.end()
    }
  })
  .listen(PORT, () => console.log(`slow-proxy (${MODE}) on :${PORT} -> :${TARGET.port}`))
