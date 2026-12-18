export async function onRequest ({ request }) {
  try {
    if (request.method !== 'POST') return json({ error: 'POST required' }, 405)
    const body = await request.text()
    const upstream = await fetch('https://solana-rpc.publicnode.com', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body,
    })
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    })
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500)
  }
}

function json (body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
