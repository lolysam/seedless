export async function onRequest ({ request, env }) {
  try {
    const payload = await request.json()
    const data = String(payload.data || '')
    if (!data || data.length > 7 * 1024 * 1024) return json({ error: 'File must be under 5 MB.' }, 400)
    const id = crypto.randomUUID().replace(/-/g, '')
    const name = String(payload.name || 'file.bin').replace(/[^A-Za-z0-9._-]/g, '_').slice(-80)
    const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.jpg') || name.endsWith('.jpeg') ? 'image/jpeg' : name.endsWith('.webp') ? 'image/webp' : name.endsWith('.gif') ? 'image/gif' : 'application/octet-stream'
    await env.SEEDLESS_UPLOADS.put(id, data, { metadata: { type, name, at: Date.now() } })
    const url = new URL(request.url)
    return json({ url: `${url.origin}/api/file/${id}` })
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500)
  }
}

function json (body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
}
