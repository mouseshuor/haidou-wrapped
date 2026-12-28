// Playwright smoke test for the static site. Every request resolves to built
// files or fails. The optional capture mode exports the real sample canvases.
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const capture=process.argv.includes('--capture')
const origin='https://preview.invalid'
const root=path.resolve('outputs/downloads')
const output=path.resolve(process.env.QA_OUT||'outputs/tests')
const examples=require('../examples/season.cjs').buildExamples()
const model=require('../source/annual/group.js')
const names=require('../source/names.json')
const mime={'.js':'application/javascript','.mp3':'audio/mpeg','.woff2':'font/woff2','.webp':'image/webp','.html':'text/html; charset=utf-8'}

async function inspect(browser,type,portrait){
  const page=await browser.newPage({viewport:portrait?{width:393,height:852}:{width:1366,height:890},reducedMotion:'reduce'})
  const problems=[]
  const states=model(examples[type],names).states
  const prefix=type+'-'+(portrait?'phone':'wide')
  page.on('pageerror',e=>problems.push(e.message.slice(0,160)))
  page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,160))})
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    const file=path.resolve(root,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''))
    if(url.origin!==origin||!file.startsWith(root+path.sep)||!fs.existsSync(file)){
      problems.push(url.pathname)
      return route.abort()
    }
    return route.fulfill({path:file,contentType:mime[path.extname(file)]})
  })
  try{
    await page.goto(origin+'/'+type+'/')
    await page.locator('#busy').waitFor({state:'hidden',timeout:22000})
    assert((await page.locator('#previewNav').innerText()).includes('模拟战绩'))
    assert.equal(await page.locator('#links button').count(),states.length)
    const files=[]
    for(const [i,state]of states.entries()){
      if(i)await page.locator('#next').click()
      const label=await page.locator('#story').getAttribute('aria-label')
      assert(label.includes('第 '+(i+1)+' 页'),label)
      assert(await page.evaluate(()=>{
        const board=document.getElementById('story')
        const r=board.getBoundingClientRect()
        const tray=document.getElementById('controls').getBoundingClientRect()
        return r.top>=41&&r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=tray.top+1&&tray.bottom<=innerHeight+1
      }),prefix+' / '+state.key+' layout')
      if(capture){
        const file=prefix+'-'+String(i).padStart(2,'0')+'-'+state.key+'.webp'
        const snapshot=await page.locator('#story').evaluate(canvas=>canvas.toDataURL('image/webp',.91).split(',')[1])
        fs.writeFileSync(path.join(output,file),Buffer.from(snapshot,'base64'))
        files.push(file)
        if(!portrait&&((type==='solo'&&state.key==='groupFavorites')||
          (type==='squad'&&state.key==='groupBest'))){
          await require('sharp')(path.join(output,file)).resize(1120,630).webp({quality:93})
            .toFile(path.resolve('screenshots',type+'.webp'))
        }
      }
    }
    await page.locator('#details').click()
    assert(await page.locator('#ranks').isVisible())
    assert.equal(await page.locator('#rankRows tr').count(),type==='solo'?1:15)
    await page.keyboard.press('Escape')
    await page.locator('#chapters').click()
    await page.locator('#links button').first().click()
    const pending=page.waitForEvent('download',{timeout:12000})
    await page.locator('#savePage').click()
    const shot=await pending
    assert(shot.suggestedFilename().includes('模拟示例'))
    const png=fs.readFileSync(await shot.path())
    assert.equal(png.readUInt32BE(16),portrait?1080:1920)
    assert.equal(png.readUInt32BE(20),portrait?1920:1080)
    if(capture){
      await page.screenshot({path:path.join(output,prefix+'-frame.png')})
      fs.writeFileSync(path.join(output,prefix+'-frames.json'),JSON.stringify(files))
    }
    assert.deepEqual(problems,[])
    console.log('PASS',prefix,states.length,'slides, rankings, chapters, PNG and no external requests')
  }finally{await page.close()}
}
;(async()=>{
  if(capture){
    fs.mkdirSync(output,{recursive:true})
    fs.mkdirSync('screenshots',{recursive:true})
  }
  const browser=await chromium.launch({channel:'msedge',headless:true})
  try{
    for(const type of ['solo','squad'])await inspect(browser,type,false)
    for(const type of ['solo','squad'])await inspect(browser,type,true)
  }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,350),e.stack.split('\n').slice(-4));process.exitCode=1})
