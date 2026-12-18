import { Resvg } from '@resvg/resvg-js'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = join(here, 'out')
const INK = '#0B0B0F'
const PINK = '#E5007D'
const fonts = [
  join(here, 'fonts', 'Geist-700.ttf'),
  join(here, 'fonts', 'Geist-500.ttf'),
  join(here, 'fonts', 'GeistMono-400.ttf'),
]

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">
  <defs>
    <radialGradient id="a" cx="12%" cy="-10%" r="86%"><stop offset="0" stop-color="#FBD9EC" stop-opacity=".95"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="b" cx="88%" cy="14%" r="70%"><stop offset="0" stop-color="#E9E1FF" stop-opacity=".7"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1500" height="500" fill="#FFFFFF"/>
  <rect width="1500" height="500" fill="url(#a)"/>
  <rect width="1500" height="500" fill="url(#b)"/>
  <text x="86" y="214" font-family="Geist" font-weight="700" font-size="78" letter-spacing="-4" fill="${INK}">Your wallet.</text>
  <text x="86" y="302" font-family="Geist" font-weight="700" font-size="78" letter-spacing="-4" fill="${PINK}">Your face.</text>
  <text x="90" y="366" font-family="Geist" font-weight="400" font-size="27" fill="#5F5F6B">No seed phrase. Just you.</text>
  <g transform="translate(1200 250) scale(4.4) translate(-32 -32)" color="${INK}">
    <path d="M22 12H15a3 3 0 0 0-3 3v7M42 12h7a3 3 0 0 1 3 3v7M49 42v7a3 3 0 0 1-3 3h-7M15 42v7a3 3 0 0 0 3 3h7" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none"/>
    <circle cx="32" cy="32" r="15" stroke="currentColor" stroke-opacity=".25" stroke-width="2" fill="none"/>
    <circle cx="32" cy="32" r="6" fill="currentColor"/>
  </g>
</svg>`

const r = new Resvg(svg, { fitTo: { mode: 'width', value: 1500 }, font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Geist' } })
writeFileSync(join(out, 'banner.png'), r.render().asPng())
console.log('wrote banner.png')
