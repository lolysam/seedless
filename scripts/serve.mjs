import { createServer } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const root = new URL('../site/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
const port = Number(process.env.PORT || 4198)
const RPC = 'https://api.mainnet-beta.solana.com'
const DEX = 'https://api.dexscreener.com/latest/dex/search'
const JUP = 'https://lite-api.jup.ag/tokens/v2/search'

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.ttf': 'font/ttf',
}

const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob: https://static.jup.ag https://*.jup.ag https://pbs.twimg.com https://files.catbox.moe https://*.uguu.se; font-src 'self'; style-src 'self'; script-src 'self' https://esm.sh https://cdn.jsdelivr.net; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}

const json = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
  res.end(JSON.stringify(body))
}

const rpcCache = new Map()

function proxyRpc (body) {
  const hit = rpcCache.get(body)
  if (hit && Date.now() - hit.at < 60000) return Promise.resolve(hit.value)
  return new Promise((resolve, reject) => {
    const req = httpsRequest({
      hostname: 'api.mainnet-beta.solana.com',
      path: '/',
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) },
    }, (res) => {
      let text = ''
      res.on('data', (c) => { text += c })
      res.on('end', () => {
        const value = { status: res.statusCode, text }
        rpcCache.set(body, { at: Date.now(), value })
        resolve(value)
      })
    })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

async function uploadAsset (name, bytes) {
  const safeName = String(name).replace(/[^A-Za-z0-9._-]/g, '_').slice(-80)
  const hosts = [
    { url: 'https://catbox.moe/user/api.php', build: () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('fileToUpload', new Blob([bytes]), safeName)
      return f
    } },
    { url: 'https://uguu.se/upload.php', json: true, build: () => {
      const f = new FormData()
      f.append('files[]', new Blob([bytes]), safeName)
      return f
    } },
    { url: 'https://litterbox.catbox.moe/resources/internals/api.php', build: () => {
      const f = new FormData()
      f.append('reqtype', 'fileupload')
      f.append('time', '72h')
      f.append('fileToUpload', new Blob([bytes]), safeName)
      return f
    } },
  ]
  let last = ''
  for (const host of hosts) {
    try {
      const up = await fetch(host.url, {
        method: 'POST', body: host.build(), headers: { 'user-agent': 'Mozilla/5.0' },
      })
      const text = (await up.text()).trim()
      if (host.json) {
        const data = JSON.parse(text)
        const url = data && data.files && data.files[0] && data.files[0].url
        if (url) return url
      } else if (up.ok && /^https?:\/\//.test(text)) {
        return text
      }
      last = text.slice(0, 120)
    } catch (e) {
      last = e.message
    }
  }
  throw new Error(`Upload failed: ${last}`)
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`)
  try {
    if (url.pathname === '/api/rpc' && req.method === 'POST') {
      const chunks = []
      for await (const c of req) chunks.push(c)
      const body = Buffer.concat(chunks).toString('utf8')
      const upstream = await proxyRpc(body)
      res.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
      res.end(upstream.text)
      return
    }
    if (url.pathname === '/api/upload' && req.method === 'POST') {
      const chunks = []
      for await (const c of req) chunks.push(c)
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const bytes = Buffer.from(String(payload.data || ''), 'base64')
      if (!bytes.length || bytes.length > 5 * 1024 * 1024) {
        json(res, 400, { error: 'File must be between 1 byte and 5 MB.' })
        return
      }
      const uploaded = await uploadAsset(payload.name || 'file.bin', bytes)
      json(res, 200, { url: uploaded })
      return
    }
    if (url.pathname === '/api/dex') {
      const q = url.searchParams.get('q') || 'SOL'
      const upstream = await fetch(`${DEX}?q=${encodeURIComponent(q)}`)
      const data = await upstream.json()
      json(res, 200, data)
      return
    }
    if (url.pathname === '/api/token') {
      const q = url.searchParams.get('q') || ''
      const upstream = await fetch(`${JUP}?query=${encodeURIComponent(q)}`)
      const data = await upstream.json()
      json(res, 200, data)
      return
    }
    let path = decodeURIComponent(url.pathname)
    if (path.endsWith('/')) path += 'index.html'
    const safe = normalize(path).replace(/^(\.\.[/\\])+/, '')
    let file = join(root, safe)
    let info = await stat(file).catch(() => null)
    if (!info || info.isDirectory()) {
      file = join(root, 'index.html')
      info = await stat(file).catch(() => null)
    }
    if (!info) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...headers }); res.end('Not found'); return }
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', ...headers })
    res.end(body)
  } catch (e) {
    json(res, 500, { error: String(e && e.message || e) })
  }
}).listen(port, () => console.log(`SEEDLESS local: http://localhost:${port}`))
