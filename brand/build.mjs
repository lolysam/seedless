import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'out')
mkdirSync(out, { recursive: true })

const INK = '#0B0B0F'
const PINK = '#E5007D'
const fonts = [
  join(here, 'fonts', 'Geist-700.ttf'),
  join(here, 'fonts', 'Geist-500.ttf'),
  join(here, 'fonts', 'Geist-400.ttf'),
  join(here, 'fonts', 'GeistMono-400.ttf'),
]

const render = (svg, width, file) => {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Geist' } })
  writeFileSync(join(out, file), r.render().asPng())
  console.log('wrote', file)
}

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <path d="M22 12H15a3 3 0 0 0-3 3v7M42 12h7a3 3 0 0 1 3 3v7M49 42v7a3 3 0 0 1-3 3h-7M15 42v7a3 3 0 0 0 3 3h7" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
  <circle cx="32" cy="32" r="15" stroke="currentColor" stroke-opacity=".25" stroke-width="2"/>
  <circle cx="32" cy="32" r="6" fill="currentColor"/>
</svg>`
writeFileSync(join(out, 'mark.svg'), mark)

const aurora = `
  <defs>
    <radialGradient id="a" cx="18%" cy="0%" r="82%"><stop offset="0" stop-color="#FBD9EC" stop-opacity=".9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx="88%" cy="18%" r="70%"><stop offset="0" stop-color="#E9E1FF" stop-opacity=".7"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${PINK}"/><stop offset="1" stop-color="#7C3AED"/></linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="#FFFFFF"/>
  <rect width="1024" height="1024" fill="url(#a)"/>
  <rect width="1024" height="1024" fill="url(#b)"/>`

const pfp = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  ${aurora}
  <circle cx="512" cy="512" r="332" fill="none" stroke="url(#g)" stroke-opacity=".22" stroke-width="2"/>
  <circle cx="512" cy="512" r="264" fill="none" stroke="url(#g)" stroke-opacity=".14" stroke-width="2" stroke-dasharray="3 10"/>
  <g transform="translate(512 512) scale(7.2) translate(-32 -32)">
    ${mark.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/currentColor/g, 'url(#g)')}
  </g>
</svg>`
writeFileSync(join(out, 'pfp.svg'), pfp)
render(pfp, 1024, 'pfp-1024.png')
render(pfp, 400, 'pfp-400.png')
render(pfp, 64, 'pfp-64.png')

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${INK}"/>
  <g transform="translate(32 32) scale(.78) translate(-32 -32)" color="#FFFFFF">${mark.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
</svg>`
writeFileSync(join(out, 'favicon.svg'), favicon)
render(favicon, 192, 'icon-192.png')
render(favicon, 512, 'icon-512.png')

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="o1" cx="14%" cy="-6%" r="78%"><stop offset="0" stop-color="#FBD9EC" stop-opacity=".95"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="o2" cx="88%" cy="8%" r="72%"><stop offset="0" stop-color="#E9E1FF" stop-opacity=".8"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#FFFFFF"/>
  <rect width="1200" height="630" fill="url(#o1)"/>
  <rect width="1200" height="630" fill="url(#o2)"/>
  <g font-family="Geist Mono" fill="#77717A" font-size="13" letter-spacing="4"><text x="72" y="84">SEEDLESS / SOLANA</text><text x="72" y="566">NO SEED PHRASE. JUST YOU.</text></g>
  <text x="68" y="310" font-family="Geist" font-weight="700" font-size="92" letter-spacing="-5" fill="${INK}">Your wallet.</text>
  <text x="72" y="400" font-family="Geist" font-weight="700" font-size="92" letter-spacing="-5" fill="${PINK}">Your face.</text>
  <text x="72" y="456" font-family="Geist" font-weight="400" font-size="28" fill="#5F5F6B">Create, send and gift in seconds.</text>
  <g transform="translate(995 300) scale(4.1) translate(-32 -32)" color="${INK}">${mark.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
</svg>`
render(og, 1200, 'og.png')

const wm = (color) => `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="420" viewBox="0 0 1500 420">
  <g transform="translate(70 122) scale(1.2) translate(-32 -32)" color="${color}">${mark.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
  <text x="160" y="210" font-family="Geist" font-weight="700" font-size="140" letter-spacing="-6" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="${color}">seedless</text>
  <text x="164" y="282" font-family="Geist Mono" font-size="20" letter-spacing="7" fill="#8A8490">NO SEED PHRASE. JUST YOU.</text>
</svg>`
writeFileSync(join(out, 'wordmark-dark.svg'), wm(INK))
render(wm(INK), 1500, 'wordmark-dark.png')
