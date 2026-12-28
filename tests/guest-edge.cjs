// Unpacked test build: local service and two artificial roles, no requests to the provider.
const {chromium}=require('playwright')
const path=require('node:path')
const os=require('node:os')
const fs=require('node:fs')
const http=require('node:http')
const assert=require('node:assert/strict')
const source=path.resolve('outputs/guest/edge')
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'Wrapped-Profile-'))
const bundle=fs.mkdtempSync(path.join(os.tmpdir(),'Wrapped-Extension-'))
const manifest=JSON.parse(fs.readFileSync(path.resolve(source,'manifest.json'),'utf8'))
assert.deepEqual(manifest.content_scripts[0].matches,['https://www.haidoulab.cn/jicha/report*'])
assert(!manifest.permissions&&!manifest.host_permissions)
const submitted=[]
const server=http.createServer((req,res)=>{
  if(req.url!=='/jicha/report')return res.writeHead(404).end()
  const rows=Array.from({length:12},(_,i)=>{
    const h=i%2?17:4
    return '<tr><td>12-'+String(10+i)+' 12:31</td><td><img src="/assets/img/champion/'+h+'.webp"></td>'+
      '<td>'+(i%2?'胜':'负')+'</td><td>4/5/23</td><td>64</td><td>3.13万</td><td>15:28</td></tr>'
  }).join('')
  const body='<!doctype html><meta charset="utf-8"><main><input id="rp-name"><input id="rp-tag"><button id="rp-btn">生成总结</button></main><script>'+
    'document.getElementById("rp-btn").onclick=()=>{const id=document.getElementById("rp-name").value+"#"+document.getElementById("rp-tag").value;'+
    'document.querySelector("main").innerHTML=`<div class="rp-player-info"><strong>${id}</strong><span>测试区</span></div><p class="rp-range">共 12 场海克斯大乱斗 2026-12-10 — 2026-12-21</p><div class="rp-card-table"><table><tbody>'+rows+'</tbody></table></div>`;}</script>'
  submitted.push(true)
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(body)
})
;(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  server.unref()
  const origin='http://127.0.0.1:'+server.address().port
  for(const file of fs.readdirSync(source)){
    const from=path.join(source,file),to=path.join(bundle,file)
    if(file==='manifest.json'){
      manifest.content_scripts[0].matches=['http://127.0.0.1/jicha/report*']
      fs.writeFileSync(to,JSON.stringify(manifest))
    }else if(file==='client.js'||file==='public-report.js'){
      fs.writeFileSync(to,fs.readFileSync(from,'utf8').replaceAll('https://www.haidoulab.cn',origin))
    }else fs.copyFileSync(from,to)
  }
  const ctx=await chromium.launchPersistentContext(profile,{headless:true,channel:'chromium',
    args:['--disable-extensions-except='+bundle,'--load-extension='+bundle]})
  try{
    const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:20000})
    const id=new URL(worker.url()).host
    const page=await ctx.newPage()
    const errors=[]
    page.on('pageerror',e=>errors.push(e.name))
    page.setDefaultTimeout(20000)
    await page.goto('chrome-extension://'+id+'/index.html')
    assert.equal(submitted.length,0)
    assert.equal(await page.locator('input:visible').count(),1)
    for(const name of ['测试甲#11111','测试乙#22222']){
      await page.locator('#player').fill(name)
      await page.locator('#lookup').click()
      await page.frameLocator('#book').locator('#links button').first().waitFor({state:'attached'})
      await page.locator('#work').waitFor({state:'hidden'})
      const pending=page.waitForEvent('download',{timeout:10000})
      await page.locator('#save').click()
      const file=await pending
      assert(!file.suggestedFilename().includes('#'))
      const saved=fs.readFileSync(await file.path(),'utf8')
      assert(saved.includes('测试甲')&&!saved.includes('测试甲#11111')&&!saved.includes('测试乙#22222'))
      await page.locator('#squad').click()
    }
    assert.equal(submitted.length,2)
    assert((await page.locator('#duos').innerText()).includes('12 局'))
    assert.deepEqual(errors,[])
    console.log('PASS guest extension: two requested IDs, two public-form pages on localhost, current session comparison and report viewer.')
  }finally{await ctx.close();server.close()}
})().catch(e=>{console.error(e.name,e.message.slice(0,146),e.stack.split('\n').filter(l=>l.includes('guest-edge.cjs')).slice(0,2));process.exitCode=1})
