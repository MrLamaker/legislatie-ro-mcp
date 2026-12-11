// Runs this repository's Cloudflare Worker (cloudflare-worker.js) on Node, so any server with Docker can host it, such as
// UmbrixPacks. Each request goes to the Worker's fetch handler, with the environment variables as `env`: ACCESS_TOKEN
// (one or more tokens, separated by commas) or PUBLIC_ACCESS=true, as the README describes.
import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import worker from './worker.mjs'

// Cloudflare adds timingSafeEqual to crypto.subtle, and the Worker compares tokens with it; Node has it in node:crypto.
crypto.subtle.timingSafeEqual ??= (a, b) => timingSafeEqual(new Uint8Array(a), new Uint8Array(b))

const PORT = Number(process.env.PORT) || 8787
const MAX_BODY = 1024 * 1024
// Cloudflare's Cache API isn't here, so the Worker keeps what it found in memory; waitUntil only has to keep errors quiet.
const ctx = { waitUntil: (work) => Promise.resolve(work).catch(() => {}), passThroughOnException() {} }

createServer(async (req, res) => {
  try {
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > MAX_BODY) return void res.writeHead(413, { 'content-type': 'application/json' }).end('{"eroare":"Cerere prea mare"}')
      chunks.push(chunk)
    }
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'
    const request = new Request(`${proto}://${req.headers.host ?? 'localhost'}${req.url}`, {
      method: req.method,
      headers: Object.entries(req.headers).flatMap(([name, value]) => (Array.isArray(value) ? value.map((v) => [name, v]) : [[name, String(value)]])),
      body: chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined,
    })
    const response = await worker.fetch(request, process.env, ctx)
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (err) {
    console.error(err)
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' })
    res.end('{"eroare":"Eroare interna"}')
  }
}).listen(PORT, () => console.log(`legislatie-ro-mcp: listening on port ${PORT}`))
