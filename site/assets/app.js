import { Connection, PublicKey, Transaction, Keypair, SystemProgram } from 'https://esm.sh/@solana/web3.js@1.98.0'

const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const STORE = 'seedless.v1'
const connection = new Connection(`${location.origin}/api/rpc`, 'confirmed')

let wallet = null
let provider = null
let data = load()

function load () {
  try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {} } catch { return {} }
}
function save () {
  try { localStorage.setItem(STORE, JSON.stringify(data)) } catch {}
}
function toast (msg) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('show')
  clearTimeout(toast._t)
  toast._t = setTimeout(() => el.classList.remove('show'), 3200)
}
async function rpc (method, params = []) {
  const r = await fetch('/api/rpc', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
  })
  const j = await r.json()
  if (j.error) throw new Error(j.error.message || 'RPC error')
  return j.result
}
async function uploadAsset (name, base64) {
  const r = await fetch('/api/upload', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, data: base64 }),
  })
  const j = await r.json()
  if (!r.ok || !j.url) throw new Error(j.error || 'Upload failed')
  return j.url
}
function readFileBase64 (file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '')
    reader.onerror = () => reject(new Error('Could not read the image.'))
    reader.readAsDataURL(file)
  })
}
async function confirmSignature (sig, blockhash, lastValidBlockHeight) {
  try {
    await Promise.race([
      connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('confirm timeout')), 90000)),
    ])
    return true
  } catch (err) {
    try {
      const state = await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: true }])
      const value = state && state.value && state.value[0]
      if (value && (value.confirmationStatus === 'confirmed' || value.confirmationStatus === 'finalized') && !value.err) return true
    } catch {}
    throw err
  }
}

const LAUNCHED_CA = 'BsT49UVSbR1w6Q8RcqY57AVE3XKRuMhYKpyC4WJSSDLS'

async function loadLaunchedToken () {
  try {
    const program = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s')
    const [pda] = PublicKey.findProgramAddressSync(
      [new TextEncoder().encode('metadata'), program.toBuffer(), new PublicKey(LAUNCHED_CA).toBuffer()],
      program,
    )
    const info = await rpc('getAccountInfo', [pda.toBase58(), { encoding: 'base64' }])
    const raw = info && info.value && info.value.data && info.value.data[0]
    if (!raw) return
    const bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))
    const view = new DataView(bytes.buffer)
    const readField = (offset, size) => {
      const len = view.getUint32(offset, true)
      const text = new TextDecoder().decode(bytes.slice(offset + 4, offset + 4 + Math.min(len, size))).replace(/\0/g, '').trim()
      return text
    }
    const name = readField(65, 32)
    const symbol = readField(101, 10)
    if (name) $('#launchedName').textContent = name.toUpperCase()
    if (symbol) $('#launchedSymbol').textContent = `$${symbol}`
  } catch {
    /* token metadata not readable yet — keep the CA card */
  }
}

/* ---------------- wallet ---------------- */
async function connect () {
  const p = window.solana && window.solana.isPhantom ? window.solana : window.solflare
  if (!p) throw new Error('Install Phantom or Solflare to continue.')
  const res = await p.connect()
  const pk = res && (res.publicKey || p.publicKey)
  if (!pk) throw new Error('The wallet did not return a public key.')
  wallet = typeof pk === 'string' ? pk : pk.toString()
  provider = p
  $('#connectBtn').textContent = `${wallet.slice(0, 4)}…${wallet.slice(-4)}`
  renderWallet()
  toast('Passkey wallet connected.')
}
async function ensureWallet () {
  if (!wallet) await connect()
  return provider
}

async function renderWallet () {
  $('#walletAddr').textContent = wallet || '—'
  $('#walletTag').textContent = wallet ? 'Connected' : 'Not connected'
  $('#walletTag').classList.toggle('tag-live', !!wallet)
  $('#connectBtn').textContent = wallet ? `${wallet.slice(0, 4)}…${wallet.slice(-4)}` : 'Connect'
  if (wallet) {
    try {
      const balance = await rpc('getBalance', [wallet])
      $('#walletBalance').textContent = `${(balance.value / 1e9).toFixed(4)} SOL`
    } catch {
      $('#walletBalance').textContent = '—'
    }
  } else {
    $('#walletBalance').textContent = '0.0000 SOL'
  }
  renderPortfolio()
}

/* ---------------- routing ---------------- */
const routes = {
  '/': 'seedless — Your wallet. Your face.',
  '/wallet': 'Wallet — seedless',
  '/token': 'Create a token — seedless',
  '/gift': 'Gift — seedless',
  '/punt': 'Punt — seedless',
  '/portfolio': 'Portfolio — seedless',
}
function currentRoute () {
  const raw = location.hash.replace(/^#/, '')
  if (!raw || raw === '/') return '/'
  const path = raw.startsWith('/') ? raw.split('?')[0] : ''
  return Object.prototype.hasOwnProperty.call(routes, path) ? path : '/'
}
function closeMobileNav () {
  $('#mobileNav').hidden = true
  $('#menuBtn').setAttribute('aria-expanded', 'false')
}
function renderRoute () {
  const route = currentRoute()
  $$('.view').forEach((v) => { v.hidden = v.dataset.view !== route })
  $$('.nav a, .mobile-nav a, .bottom-nav a').forEach((a) => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page')
    else a.removeAttribute('aria-current')
  })
  document.title = routes[route]
  closeMobileNav()
  window.scrollTo({ top: 0, behavior: 'auto' })
}

/* ---------------- token ---------------- */
async function createToken (event) {
  event.preventDefault()
  const hint = $('#tkHint')
  const name = $('#tkName').value.trim()
  const symbol = $('#tkSymbol').value.trim().toUpperCase()
  const file = $('#tkImage').files && $('#tkImage').files[0]
  if (!name || !symbol) { hint.textContent = 'Name and ticker are required.'; hint.className = 'hint bad'; return }
  if (!file) { hint.textContent = 'Choose an image.'; hint.className = 'hint bad'; return }
  if (file.size > 5 * 1024 * 1024) { hint.textContent = 'Image must be under 5 MB.'; hint.className = 'hint bad'; return }
  try {
    const p = await ensureWallet()
    hint.textContent = 'Uploading image…'
    const imageUrl = await uploadAsset(file.name, await readFileBase64(file))
    hint.textContent = 'Publishing metadata…'
    const metadata = JSON.stringify({
      name, symbol, description: `${name} created with seedless`, image: imageUrl,
    })
    const uri = await uploadAsset('metadata.json', btoa(unescape(encodeURIComponent(metadata))))
    hint.textContent = 'Building mint transaction…'
    const spl = await import('https://esm.sh/@solana/spl-token@0.4.9')
    const mpl = await import('https://esm.sh/@metaplex-foundation/mpl-token-metadata@2.13.0')
    const mintKeypair = Keypair.generate()
    const mint = mintKeypair.publicKey
    const payer = new PublicKey(wallet)
    const rent = await connection.getMinimumBalanceForRentExemption(82)
    const createAccountIx = SystemProgram.createAccount({
      fromPubkey: payer, newAccountPubkey: mint, space: 82, lamports: rent, programId: spl.TOKEN_PROGRAM_ID,
    })
    const createMintIx = spl.createInitializeMintInstruction(mint, 6, payer, payer, spl.TOKEN_PROGRAM_ID)
    const [metadataAccount] = PublicKey.findProgramAddressSync(
      [new TextEncoder().encode('metadata'), new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s').toBuffer(), mint.toBuffer()],
      new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s'),
    )
    const metaIx = mpl.createCreateMetadataAccountV3Instruction({
      metadata: metadataAccount, mint, mintAuthority: payer, payer, updateAuthority: payer,
    }, {
      createMetadataAccountArgsV3: {
        data: { name, symbol, uri, sellerFeeBasisPoints: 0, creators: null, collection: null, uses: null },
        isMutable: true, collectionDetails: null,
      },
    })
    const tx = new Transaction().add(createAccountIx, createMintIx, metaIx)
    const latest = await rpc('getLatestBlockhash', [])
    const blockhash = latest && latest.value && latest.value.blockhash
    const lastValidBlockHeight = latest && latest.value && latest.value.lastValidBlockHeight
    if (!blockhash) throw new Error('Could not get a recent blockhash from Solana.')
    tx.recentBlockhash = blockhash
    tx.feePayer = payer
    tx.partialSign(mintKeypair)
    const signed = await p.signTransaction(tx)
    hint.textContent = 'Waiting for confirmation…'
    const sig = await connection.sendRawTransaction(signed.serialize())
    await confirmSignature(sig, blockhash, lastValidBlockHeight)
    data.tokens = data.tokens || []
    data.tokens.push({ name, symbol, mint: mint.toBase58(), image: imageUrl, sig, at: Date.now() })
    save()
    hint.textContent = `Created $${symbol} · ${mint.toBase58()}`
    hint.className = 'hint ok'
    toast(`Token created · tx ${sig.slice(0, 8)}…`)
    renderWallet()
    $('#tokenForm').reset()
    $('#tkPreview').hidden = true
    $('#tkDropText').textContent = 'Choose an image or drop it here · up to 5 MB'
  } catch (err) {
    hint.textContent = err.message
    hint.className = 'hint bad'
  }
}

/* ---------------- gift ---------------- */
function createGift (event) {
  event.preventDefault()
  const amount = Number($('#giftAmount').value)
  const note = $('#giftNote').value.trim()
  if (!Number.isFinite(amount) || amount <= 0) {
    $('#giftHint').textContent = 'Enter an amount above zero.'
    $('#giftHint').className = 'hint bad'
    return
  }
  const code = `SEED-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Math.floor(amount * 1000)}`
  data.gifts = data.gifts || []
  data.gifts.push({ code, amount, note, at: Date.now() })
  save()
  $('#giftCode').textContent = code
  $('#giftNoteOut').textContent = note ? `“${note}”` : `${amount} SOL, ready to claim.`
  $('#giftCard').hidden = false
  $('#giftHint').textContent = 'Gift code created and saved locally.'
  $('#giftHint').className = 'hint ok'
  renderPortfolio()
}

function renderPortfolio () {
  const list = $('#portfolioList')
  const tokens = data.tokens || []
  const gifts = data.gifts || []
  if (!tokens.length && !gifts.length) {
    list.innerHTML = '<p class="pf-empty">Nothing here yet. Create a token or send a gift.</p>'
    return
  }
  list.innerHTML = [
    ...tokens.map((t) => `<div class="pf-item"><div><strong>$${t.symbol}</strong><br><span>${t.mint.slice(0, 8)}…${t.mint.slice(-4)}</span></div><span>TOKEN</span></div>`),
    ...gifts.map((g) => `<div class="pf-item"><div><strong>${g.code}</strong><br><span>${g.amount} SOL · ${g.note || 'gift'}</span></div><span>GIFT</span></div>`),
  ].join('')
}

/* ---------------- wiring ---------------- */
function init () {
  if (!location.hash) history.replaceState(null, '', `${location.pathname}${location.search}#/`)
  renderRoute()
  renderWallet()
  renderPortfolio()

  loadLaunchedToken()
  $('#copyLaunchedCa').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(LAUNCHED_CA); toast('Contract address copied.') } catch { toast('Copy failed — select the address manually.') }
  })

  $('#connectBtn').addEventListener('click', () => connect().catch((e) => toast(e.message)))
  $('#walletConnect').addEventListener('click', () => connect().catch((e) => toast(e.message)))
  $('#setupBtn').addEventListener('click', () => connect().catch((e) => toast(e.message)))

  $$('[data-open="find"]').forEach((el) => el.addEventListener('click', () => {
    if (!$('#findDialog').open) $('#findDialog').showModal()
  }))
  $$('[data-close]').forEach((el) => el.addEventListener('click', () => el.closest('dialog').close()))
  $('#findForm').addEventListener('submit', async (event) => {
    event.preventDefault()
    const hint = $('#findHint')
    const address = $('#findAddress').value.trim()
    if (address.length < 32 || address.length > 44) {
      hint.textContent = 'Enter a valid Solana address (32–44 characters).'
      hint.className = 'hint bad'
      return
    }
    try {
      hint.textContent = 'Checking mainnet…'
      const result = await rpc('getBalance', [address])
      const sol = result.value / 1e9
      hint.textContent = sol > 0
        ? `Active · ${sol.toFixed(4)} SOL at this address.`
        : 'Address exists with no SOL balance.'
      hint.className = 'hint ok'
    } catch (err) {
      hint.textContent = 'No on-chain account found for that address.'
      hint.className = 'hint bad'
    }
  })

  $$('[data-route]').forEach((el) => el.addEventListener('click', () => {
    const route = el.dataset.route
    if (location.hash !== `#${route}`) location.hash = route
    else renderRoute()
  }))
  window.addEventListener('hashchange', renderRoute)

  $('#menuBtn').addEventListener('click', () => {
    const open = $('#menuBtn').getAttribute('aria-expanded') !== 'true'
    $('#mobileNav').hidden = !open
    $('#menuBtn').setAttribute('aria-expanded', String(open))
  })
  $('#bottomMenu').addEventListener('click', () => {
    const open = $('#mobileNav').hidden
    $('#mobileNav').hidden = !open
  })

  $$('[data-toast]').forEach((el) => el.addEventListener('click', () => toast(el.dataset.toast)))

  $('#tokenForm').addEventListener('submit', createToken)
  $('#giftForm').addEventListener('submit', createGift)
  $('#copyGift').addEventListener('click', async () => {
    const text = $('#giftCode').textContent
    try { await navigator.clipboard.writeText(text); toast('Gift code copied.') } catch { toast('Copy failed — select the code manually.') }
  })

  const drop = $('#tkDrop')
  const preview = $('#tkPreview')
  const dropText = $('#tkDropText')
  const showFile = (file) => {
    if (!file) return
    if (preview.src && preview.src.startsWith('blob:')) URL.revokeObjectURL(preview.src)
    preview.src = URL.createObjectURL(file)
    preview.hidden = false
    dropText.textContent = file.name
  }
  $('#tkImage').addEventListener('change', (e) => showFile(e.target.files[0]))
  ;['dragenter', 'dragover'].forEach((evt) => drop.addEventListener(evt, (e) => { e.preventDefault(); drop.classList.add('drag') }))
  ;['dragleave', 'drop'].forEach((evt) => drop.addEventListener(evt, (e) => { e.preventDefault(); drop.classList.remove('drag') }))
  drop.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files[0]
    if (!file) return
    $('#tkImage').files = e.dataTransfer.files
    showFile(file)
  })
}

init()
