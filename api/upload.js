export default async function handler (req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    const bytes = Buffer.from(String(payload.data || ''), 'base64')
    if (!bytes.length || bytes.length > 5 * 1024 * 1024) {
      res.status(400)
      res.send(JSON.stringify({ error: 'File must be between 1 byte and 5 MB.' }))
      return
    }
    const safeName = String(payload.name || 'file.bin').replace(/[^A-Za-z0-9._-]/g, '_').slice(-80)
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
    let url = ''
    let last = ''
    for (const host of hosts) {
      try {
        const up = await fetch(host.url, {
          method: 'POST', body: host.build(), headers: { 'user-agent': 'Mozilla/5.0' },
        })
        const text = (await up.text()).trim()
        if (host.json) {
          const data = JSON.parse(text)
          url = data && data.files && data.files[0] && data.files[0].url || ''
        } else if (up.ok && /^https?:\/\//.test(text)) {
          url = text
        }
        if (url) break
        last = text.slice(0, 120)
      } catch (e) {
        last = e.message
      }
    }
    if (!url) throw new Error(`Upload failed: ${last}`)
    res.status(200)
    res.send(JSON.stringify({ url }))
  } catch (e) {
    res.status(500)
    res.send(JSON.stringify({ error: String(e && e.message || e) }))
  }
}
