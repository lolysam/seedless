export default async function handler (req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const q = (req.query && req.query.q) || 'SOL'
    const upstream = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`)
    const data = await upstream.json()
    res.status(200)
    res.send(JSON.stringify(data))
  } catch (e) {
    res.status(500)
    res.send(JSON.stringify({ error: String(e && e.message || e) }))
  }
}
