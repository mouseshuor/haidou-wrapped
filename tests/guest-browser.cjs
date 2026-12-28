const fs=require('node:fs')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
const vm=require('node:vm')
const out=path.resolve(process.env.QA_OUT||'outputs/tests')
const root=path.resolve(process.argv[2]||'outputs/guest/windows')
const home=fs.readFileSync(path.join(root,'index.html'),'utf8')
const catalog=JSON.parse(home.split('<script id="bootstrap" type="application/json">')[1].split('</script>')[0])
const selected=catalog.platform
assert(['android','windows'].includes(selected))
assert(!catalog.journal&&!catalog.catalog&&!catalog.matches)
assert(!/登录 WeGame|id="fast"|id="area"/.test(home))
const bridge=fs.readFileSync(path.join(root,'public-report.js'),'utf8')
const batch=process.argv.includes('--batch')
const sites=batch?Array.from({length:10},(_,i)=>'测试'+(i+1)+'#'+(91000+i)):['测试者#00102','队友#22222']
function table(id){
  const [name,tag]=id.split('#')
  const index=sites.indexOf(id)
  const count=batch&&index===5?380:12
  const records=Array.from({length:count},(_,i)=>{
    const t=(i+1).toString().padStart(2,'0')
    const hero=i%2?(index?22:17):(index?901:4)
    const date=batch?new Date(Date.UTC(2026,0,1,14,i*60+(index>=5&&i>=2?index:0))).toISOString().slice(5,16).replace('T',' '):
      i===2&&index===1?'11-21 15:25':'11-'+t+' 17:00'
    return '<tr><td class="rp-when">'+date+'</td><td class="rp-who"><img src="/assets/img/champion/'+hero+'.webp"></td><td class="rp-outcome">'+(i%3?'胜':'负')+
      '</td><td class="rp-kda-cell">2/4/18</td><td class="rp-performance">78.7<br>良好</td><td class="rp-damage-cell">2.5万</td><td class="rp-duration">'+(i===10?'02:10':'14:51')+'</td></tr>'
  })
  return '<div class="rp-player-info"><strong>'+name+'<em>#'+tag+'</em></strong><span>模拟区 · Lv.1</span></div>'+
    '<p class="rp-range">共 '+count+' 场海克斯大乱斗 2026-01-01 — 2026-12-21</p>'+
    '<div class="rp-card-table"><table><tbody>'+records.join('')+'</tbody></table></div>'
}
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'})
 try{
  fs.mkdirSync(out,{recursive:true})
  const app=await browser.newPage({viewport:selected==='android'?{width:393,height:852}:{width:1366,height:870},reducedMotion:'reduce'})
  const form=await browser.newPage()
  const failures=[],submitted=[]
  const calls=[],messages=[]
  const mobileParts=[]
  let transferSize=0,received=0
  app.on('pageerror',e=>failures.push(e.message.slice(0,130)))
  await app.route('**/*',async req=>{
    const u=new URL(req.request().url())
    if(u.host!=='guest.invalid'){failures.push('unexpected app connection');return req.abort()}
    const file=path.join(root,u.pathname.slice(1))
    if(!fs.existsSync(file))return req.fulfill({status:404,body:''})
    return req.fulfill({path:file,contentType:file.endsWith('html')?'text/html; charset=utf-8':file.endsWith('woff2')?'font/woff2':'text/plain; charset=utf-8'})
  })
  await form.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<main><form><input id="rp-name"><input id="rp-tag"><button type="button" id="rp-btn">生成总结</button></form></main>'}))
  await form.goto('http://localhost/jicha/report')
  const read=vm.runInNewContext('('+bridge.replaceAll('https://www.haidoulab.cn','http://localhost')+')')
  await app.exposeFunction('handle',async raw=>{
    if(raw.startsWith('begin:')||raw.startsWith('chunk:')){
      assert.equal(selected,'android')
      if(raw.startsWith('begin:')){
        const options=JSON.parse(raw.slice(6))
        assert.equal(options.format,'html')
        assert(!options.name.includes('#'))
        transferSize=options.length
      }else{
        const part=Buffer.from(raw.slice(6),'base64')
        received+=part.length
        assert(received<=transferSize)
        mobileParts.push(part)
      }
      await app.evaluate(state=>window.trustedReturn(state),received===transferSize?'file:done':'file:next')
      return
    }
    const m=JSON.parse(raw)
    if(m.cmd==='progress')messages.push(m.text)
    if(m.cmd==='open'){
      await form.goto('http://localhost/jicha/report')
      if(m.history){
        await form.evaluate(()=>{
          const area=document.createElement('section')
          area.innerHTML='<div>在本机保留查询历史 最多 6 条 · 30 天 <button type="button">清空</button></div><div>测试#91000</div>'
          area.querySelector('button').onclick=()=>area.lastElementChild.remove()
          document.querySelector('main').append(area)
        })
      }
      return
    }
    if(m.cmd!=='read')return
    calls.push(m.params.op)
    if(!['history','clearHistory'].includes(m.params.op))assert(sites.includes(m.params.id))
    const value=await form.evaluate(read,m.params)
    if(value.state==='submitted'){
      const identity=await form.evaluate(()=>document.getElementById('rp-name').value+'#'+document.getElementById('rp-tag').value)
      submitted.push(identity)
      if(batch&&identity===sites[5]){
        await form.evaluate(()=>{
          const pause=document.createElement('section')
          pause.innerHTML='暂时中断 <span>第 19 页 · 已读 360 场</span> <button type="button">继续读取</button>'
          pause.querySelector('button').onclick=()=>{pause.innerText='第 19 页 · 已读取 360 场 停止读取'}
          document.querySelector('main').prepend(pause)
        })
      }else await form.setContent(table(identity))
    }else if(value.state==='resumed'){
      assert.equal(value.count,360)
      assert.equal(value.page,19)
      assert((await form.locator('main').innerText()).includes('停止读取'))
      await form.setContent(table(sites[5]))
    }
    await app.evaluate(reply=>window.trustedReturn(reply),JSON.stringify({event:'reply',request:m.request,value}))
  })
  await app.addInitScript(android=>{
    if(android){
      window.addEventListener('load',()=>{
        const pair=new MessageChannel()
        pair.port1.onmessage=m=>window.handle(m.data)
        window.trustedReturn=data=>pair.port1.postMessage(data)
        window.postMessage('haidou-live','*',[pair.port2])
      })
    }else{
      const c=window.chrome||(window.chrome={})
      c.webview={postMessage:raw=>window.handle(raw),addEventListener:(name,fn)=>{window.trustedReturn=data=>fn({data})}}
    }
  },selected==='android')
  await app.goto('https://guest.invalid/index.html')
  const id=s=>app.locator('#'+s)
  await app.evaluate(()=>document.fonts.ready)
  assert.equal(await app.locator('#find input:visible').count(),1)
  assert.equal(await app.locator('#find button[type=submit]:visible').count(),1)
  assert.equal(await app.locator('input:visible').count(),1)
  assert.equal(await id('results').isVisible(),false)
  if(!catalog.defaultRole){
    assert.equal(await id('player').inputValue(),'')
    assert.equal(await id('pick').isVisible(),false)
    assert.equal(catalog.roster.length,0)
  }
  assert.equal(submitted.length,0)
  if(!catalog.defaultRole)await app.screenshot({path:path.join(out,'v2-'+selected+'-home.png'),fullPage:true})
  const b=app.frameLocator('#book')
  const view=async()=>{
    await b.locator('#links button').first().waitFor({state:'attached',timeout:batch?65000:23000})
    await id('work').waitFor({state:'hidden',timeout:23000})
    assert((await b.locator('#links button').count())>=7)
  }
  if(batch){
    const menu=async ids=>{
      await id('batchButton').click()
      await id('batchIds').fill(ids.join('\n'))
      await id('batchStart').click()
      await view()
      await id('squad').click()
    }
    for(const name of ['demoSolo','demoSquad']){
      await id('examplesButton').click()
      await id(name).click()
      await view()
      assert.equal(await b.locator('#links button').count(),name==='demoSolo'?8:21)
      await id('back').click()
    }
    assert.deepEqual(submitted,[])
    await id('batchButton').click()
    await id('batchIds').fill(sites.slice(0,7).join('\n'))
    assert(await id('batchStart').isDisabled())
    await id('batch').locator('[data-close]').click()
    await menu(sites.slice(0,6))
    assert.deepEqual(submitted,sites.slice(0,6))
    assert.equal(calls.filter(op=>op==='resume').length,1)
    assert(messages.some(s=>s.includes('第 19 页')&&s.includes('360 场')))
    assert(!messages.some(s=>s.includes('点一次「生成总结」')))
    assert.equal(await id('loaded').locator('button').count(),6)
    assert.equal(await id('duos').locator('button').count(),15)
    assert(await id('intersection').isHidden())
    await id('historyButton').click()
    assert((await id('savedList').innerText()).includes('379 局'))
    assert.equal(await id('savedList').locator('.savedItem').count(),6)
    await id('history').locator('.providerHistory').click()
    await id('confirmAction').click()
    await app.waitForFunction(()=>document.getElementById('status').innerText.includes('本机历史已空'),null,{timeout:9000})
    assert.equal(calls.filter(op=>op==='clearHistory').length,1)
    await app.reload()
    assert.equal(await id('loaded').locator('button').count(),6)
    await menu(sites.slice(6))
    assert.deepEqual(submitted,sites)
    assert.equal(await id('loaded').locator('button').count(),10)
    assert.equal(await id('duos').locator('button').count(),45)
    await app.reload()
    await id('historyButton').click()
    assert.equal(await id('savedList').locator('.savedItem').count(),10)
    await id('savedList').locator('.remove').first().click()
    await id('confirmAction').click()
    assert.equal(await id('savedList').locator('.savedItem').count(),9)
    await id('bookAll').click()
    await view()
    await id('squad').click()
    assert.equal(await id('duos').locator('button').count(),36)
    await app.reload()
    assert.equal(await id('loaded').locator('button').count(),9)
    await id('historyButton').click()
    await id('clear').click()
    await id('confirmAction').click()
    await app.reload()
    assert.equal(await app.evaluate(()=>localStorage.getItem('haidou.annual.library.v1')),null)
    assert.deepEqual(submitted,sites)
    assert.deepEqual(failures,[])
    console.log('PASS',selected,'no account lookups for demos; 6th player resumed at p19/360; site cleared independently; restart; 6+4 players, 45 pairs; delete one, reopen a 9-player report, clear all.')
    return
  }
  async function saveAndReopen(){
    let doc
    if(selected==='android'){
      await id('save').click()
      await app.waitForFunction(()=>!document.getElementById('save').disabled)
      assert(transferSize>50000)
      assert.equal(received,transferSize)
      doc=Buffer.concat(mobileParts)
    }else{
      const pending=app.waitForEvent('download',{timeout:9000})
      await id('save').click()
      const file=await pending
      assert(!file.suggestedFilename().includes('#'))
      doc=fs.readFileSync(await file.path())
    }
    const saved=doc.toString('utf8')
    assert(saved.includes('测试者')&&!sites.some(name=>saved.includes(name)))
    assert(!catalog.roster.some(name=>saved.includes(name)))
    const preview=await browser.newPage({viewport:{width:390,height:830}})
    try{
      preview.on('pageerror',e=>failures.push(e.message.slice(0,130)))
      await preview.route('**/*',route=>{
        if(route.request().url()==='https://offline.invalid/report.html'){
          return route.fulfill({body:doc,contentType:'text/html; charset=utf-8'})
        }
        return route.abort()
      })
      await preview.goto('https://offline.invalid/report.html')
      await preview.locator('#links button').first().waitFor({state:'attached',timeout:9000})
      assert((await preview.locator('#links button').count())>=7)
    }finally{await preview.close()}
  }
  const test=async (s,save=false)=>{
    await id('player').fill(s)
    assert(await id('players').isHidden())
    await id('lookup').click()
    await view()
    if(save)await saveAndReopen()
    await id('squad').click()
  }
  await test(sites[0],true)
  assert.deepEqual(submitted,[sites[0]])
  assert((await id('scopeNote').textContent()).includes('排除不足 3 分钟的 1 场'))
  await test(sites[1])
  assert.deepEqual(submitted,sites)
  assert((await id('duos').innerText()).includes('10 局'))
  await test(sites[0])
  assert.deepEqual(submitted,sites)
  await id('selectAll').click()
  for(const width of [320,360,412,768,1300]){
    await app.setViewportSize({width,height:840})
    // A real paint is needed after switching the headless tab across a breakpoint.
    await app.screenshot({path:path.join(out,'guest-'+selected+'-'+width+'.png')})
    await app.waitForFunction(w=>innerWidth===w&&
      document.querySelector('.wrap').getBoundingClientRect().width<=w&&
      (getComputedStyle(document.querySelector('.intro')).display==='flex')===(w<=770)&&
      matchMedia('(max-width:770px)').matches===(w<=770),width,{timeout:2400})
    assert(await app.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width '+width)
    assert(await app.evaluate(()=>Array.from(document.querySelectorAll('#metrics b')).every(node=>
      node.scrollWidth<=node.parentNode.clientWidth&&node.clientHeight<=parseFloat(getComputedStyle(node).lineHeight)+2
    )), 'single-line metrics at '+width)
  }
  await app.reload()
  assert.equal(await id('loaded').locator('button').count(),2)
  assert.equal(await id('duos').locator('button').count(),1)
  assert.deepEqual(submitted,sites)
  await id('historyButton').click()
  await id('clear').click()
  await id('confirmAction').click()
  assert.equal(await id('results').isVisible(),false)
  assert.equal(await id('player').inputValue(),'')
  assert.equal((await id('results').textContent()).includes('测试者'),false)
  await app.reload()
  assert.equal(await id('results').isVisible(),false)
  assert.deepEqual(submitted,sites)
  assert.deepEqual(failures,[])
  console.log('PASS guest',selected,'one field and CTA, one submission per ID, full report, save and reopen, comparison, repeated viewing, layout and clearing')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,250),e.stack.split('\n').filter(v=>v.includes('guest-browser')).slice(-2));process.exitCode=1})
