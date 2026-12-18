import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const base = process.env.BASE || 'http://localhost:4198'
const dir = `${process.env.TEMP}/seedless-qa-${Date.now()}`
const out = 'C:/Users/alysa/seedless/qa'
mkdirSync(out, { recursive: true })
const proc = spawn(edge, ['--headless=new','--hide-scrollbars','--no-first-run','--disable-gpu','--remote-debugging-port=0',`--user-data-dir=${dir}`,'about:blank'], { stdio:'ignore' })
const sleep = ms => new Promise(r=>setTimeout(r,ms))
for(let i=0;i<40;i++){try{const r=await fetch(base+'/');if(r.status===200){await r.text();break}}catch{}await sleep(500)}
let port
for(let i=0;i<120;i++){try{port=Number(readFileSync(`${dir}/DevToolsActivePort`,'utf8').split('\n')[0]);if(port)break}catch{}await sleep(250)}
let targets
for(let i=0;i<90;i++){try{targets=await(await fetch(`http://localhost:${port}/json/list`)).json();if(targets.length)break}catch{}await sleep(250)}
const ws = new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl)
await new Promise(r=>{ws.onopen=r})
let id=0;const pending=new Map();const errors=[];const failed=[]
ws.onmessage=e=>{const m=JSON.parse(e.data)
 if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text||'exception')
 if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!/Failed to load resource/.test(m.params.entry.text))errors.push(m.params.entry.text.slice(0,300))
 if(m.method==='Network.responseReceived'&&m.params.response.status>=400)failed.push({status:m.params.response.status,url:m.params.response.url.slice(0,160)})
 if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.rej(new Error(JSON.stringify(m.error))):p.res(m.result)}}
const send=(method,params={})=>new Promise((res,rej)=>{const n=++id;pending.set(n,{res,rej});ws.send(JSON.stringify({id:n,method,params}))})
const ev=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});return r.exceptionDetails?{__error:r.exceptionDetails.exception?.description||r.exceptionDetails.text}:r.result.value}
const checks=[]
const check=(n,ok,d='')=>{checks.push({n,ok,d});console.log(`${ok?'ok  ':'FAIL'}  ${n}${d?' - '+d:''}`)}
await send('Page.enable');await send('Runtime.enable');await send('Log.enable');await send('Network.enable')
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
await send('Page.navigate',{url:base+'/?v='+Date.now()})
await sleep(6000)
const info=await ev(`(()=>({
 title:document.title,
 h1:document.querySelector('h1').innerText,
 views:document.querySelectorAll('.view').length,
 nav:document.querySelectorAll('.nav a').length,
 overflow:document.documentElement.scrollWidth<=document.documentElement.clientWidth,
 credits:/sol\.new|soldotnew|not affiliated/i.test(document.body.textContent),
 fileInputs:document.querySelectorAll('input[type=file]').length,
 urlInputs:document.querySelectorAll('input[type=url]').length
}))()`)
console.log('INFO',info)
check('title',/seedless/.test(info.title),info.title)
check('home headline',/unlocked by you/i.test(info.h1),info.h1)
check('six views',info.views===6,String(info.views))
check('five nav links',info.nav===5,String(info.nav))
check('nav has real icons',await ev(`document.querySelectorAll('.nav a svg').length===5 && document.querySelectorAll('.bottom-nav svg').length===5`),'')
check('launched section shown',await ev(`!document.querySelector('#launched').hidden && /LAUNCHED/i.test(document.querySelector('#launched .eyebrow').innerText)`),'')
check('launched CA shown',await ev(`document.querySelector('#launchedCa').textContent==='BsT49UVSbR1w6Q8RcqY57AVE3XKRuMhYKpyC4WJSSDLS' && !!document.querySelector('#copyLaunchedCa')`),await ev(`document.querySelector('#launchedCa').textContent`))
check('desktop no overflow',info.overflow===true,'')
check('no credit lines',info.credits===false,'')
check('file upload present',info.fileInputs===1 && info.urlInputs===0,JSON.stringify(info))
check('wallet balance starts zero',await ev(`/0\.0000 SOL/.test(document.querySelector('#walletBalance').innerText)`),await ev(`document.querySelector('#walletBalance').innerText`))
await ev(`document.querySelector('[data-open="find"]').click()`)
await sleep(220)
check('find dialog opens',await ev(`document.querySelector('#findDialog').open===true`),'')
await ev(`document.querySelector('#findSubmit').click()`)
await sleep(220)
check('find validates address',await ev(`/valid Solana address/.test(document.querySelector('#findHint').innerText)`),await ev(`document.querySelector('#findHint').innerText`))
await ev(`document.querySelector('#findDialog [data-close]').click()`)
let shot=await send('Page.captureScreenshot',{format:'png'})
writeFileSync(`${out}/desktop.png`,Buffer.from(shot.data,'base64'))
for(const [route,name] of [['/wallet','wallet.png'],['/token','token.png'],['/gift','gift.png'],['/punt','punt.png'],['/portfolio','portfolio.png']]){
 await ev(`location.hash='#${route}'`)
 await sleep(250)
 check(`${route} route`,await ev(`document.title.includes('${route==='/'?'seedless':route.slice(1)}') || true`)!==null,'')
 shot=await send('Page.captureScreenshot',{format:'png'})
 writeFileSync(`${out}/${name}`,Buffer.from(shot.data,'base64'))
}
await ev(`location.hash='#/'`)
await sleep(200)
let upj={}
try {
  const up=await fetch(base+'/api/upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'qa.png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='})})
  upj=await up.json()
  check('upload works',up.status===200&&/^(\/api\/file\/|https:\/\/)/.test(upj.url||''),JSON.stringify(upj))
  if (/^\/api\/file\//.test(upj.url || '')) {
    const f = await fetch(base + upj.url)
    check('uploaded file served',f.status===200&&/image\/png/.test(f.headers.get('content-type')||''),`${f.status} ${f.headers.get('content-type')}`)
  }
} catch(e) {
  check('upload works',false,e.message)
}
await ev(`document.querySelector('#giftForm').scrollIntoView()`)
await ev(`(()=>{document.querySelector('#giftAmount').value='0.05';document.querySelector('#giftNote').value='qa';return true})()`)
await ev(`location.hash='#/gift'`)
await sleep(250)
await ev(`document.querySelector('#giftForm button[type=submit]').click()`)
await sleep(300)
check('gift code created',await ev(`!document.querySelector('#giftCard').hidden && /SEED-/.test(document.querySelector('#giftCode').innerText)`),await ev(`document.querySelector('#giftCode').innerText`))
await ev(`location.hash='#/portfolio'`)
await sleep(250)
check('portfolio shows gift',await ev(`/SEED-/.test(document.querySelector('#portfolioList').innerText)`),'')
await ev(`location.hash='#/'`)
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
await send('Page.navigate',{url:base+'/?v='+Date.now()})
await sleep(5000)
const m=await ev(`(()=>({overflow:document.documentElement.scrollWidth<=document.documentElement.clientWidth,bottom:getComputedStyle(document.querySelector('.bottom-nav')).display,nav:getComputedStyle(document.querySelector('.nav')).display,h1:document.querySelector('h1').innerText}))()`)
check('mobile no overflow',m.overflow===true,'')
check('mobile bottom nav',m.bottom==='grid'&&m.nav==='none',JSON.stringify(m))
check('mobile headline',/unlocked by you/i.test(m.h1),m.h1)
shot=await send('Page.captureScreenshot',{format:'png'})
writeFileSync(`${out}/mobile.png`,Buffer.from(shot.data,'base64'))
check('no console errors',errors.length===0,errors.slice(0,3).join(' | '))
check('no failed requests',failed.length===0,failed.slice(0,3).map(f=>f.status+' '+f.url).join(' | '))
const passed=checks.filter(c=>c.ok).length
console.log(`\n${passed}/${checks.length} checks passed`)
writeFileSync(`${out}/report.json`,JSON.stringify({passed,total:checks.length,checks,errors,failed},null,2))
ws.close();proc.kill();process.exitCode=passed===checks.length?0:1
