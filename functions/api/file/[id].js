export async function onRequest ({ params, env }) {
  try {
    const id = String(params.id || '').replace(/[^A-Za-z0-9]/g, '')
    const stored = await env.SEEDLESS_UPLOADS.getWithMetadata(id)
    if (!stored || !stored.value) return new Response('Not found', { status: 404 })
    const bytes = Uint8Array.from(atob(stored.value), (c) => c.charCodeAt(0))
    const type = stored.metadata && stored.metadata.type ? stored.metadata.type : 'application/octet-stream'
    return new Response(bytes, {
      headers: {
        'content-type': type,
        'cache-control': 'public, max-age=31536000, immutable',
      },
    })
  } catch (e) {
    return new Response(String(e && e.message || e), { status: 500 })
  }
}
