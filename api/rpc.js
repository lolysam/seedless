export default async function handler (req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = Buffer.concat(chunks).toString('utf8')
    const upstream = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body,
    })
    const text = await upstream.text()
    res.status(upstream.status)
    res.send(text)
  } catch (e) {
    res.status(500)
    res.send(JSON.stringify({ error: String(e && e.message || e) }))
  }
}
