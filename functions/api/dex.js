export async function onRequest ({ request }) {
  try {
    const url = new URL(request.url)
    const q = url.searchParams.get('q') || 'SOL'
    const upstream = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`)
    const data = await upstream.json()
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json; charset=utf-8' } })
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e && e.message || e) }), { status: 500, headers: { 'content-type': 'application/json; charset=utf-8' } })
  }
}
