# seedless

**Name:** seedless  
**Line:** Your wallet. Your face.  
**Concept:** A passkey-first Solana wallet experience — create tokens, send, gift, punt and track everything without a seed phrase.

**Scope:** Static front end with real wallet connection (Phantom / Solflare) and a real SPL mint + Metaplex metadata transaction. No backend database; gift codes and locally created token records live in `localStorage`. X profile banner at `brand/out/banner.png` (1500×500), link-preview image at `brand/out/og.png` (1200×630).

## Identity

- **Mark:** face-scan frame with a centre point.
- **Palette:** white, ink `#0B0B0F`, magenta `#E5007D`, soft pink `#FCE7F3`.
- **Type:** Geist + Geist Mono, self-hosted in `site/assets/fonts/`.

## Site

Views: Home, Wallet, Token, Gift, Punt, Portfolio. Desktop top nav + mobile bottom tabs. Token creation uploads the image and metadata, builds create-account, initialize-mint and metadata instructions, and asks the connected wallet to sign.

Local: `npm run serve` → `http://localhost:4198`  
QA: `npm run qa` (headless Edge, 23 checks, screenshots in `qa/`)  
Brand: `npm run brand` · `npm run banner`

Canonical URL in the files is `https://seedless-app.pages.dev/`; update after choosing a deployment URL.
