// Regression checks for the new album, navigation, data links and small screens.
// Run after the standard offline build. No account or network service is used.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const {pathToFileURL} = require('node:url')
const path = require('node:path')

async function check() {
  const browser = await chromium.launch({channel:'msedge', headless:true})
  try {
    const errors = []
    for (const [index, name] of ['海斗报告示例', '多人开黑报告示例'].entries()) {
      const file = path.resolve(__dirname, '../outputs', name + '.html')
      const page = await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce',offline:true,hasTouch:true})
      page.setDefaultTimeout(6500)
      page.on('pageerror', e => errors.push(e.message))
      page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('Unexpected network request') })
      const book = s => page.locator('#journal').locator(s)
      const current = () => book('main section:visible').getAttribute('id')
      const open = async id => {
        await book('#index').click()
        const i = await book('section').evaluateAll((pages, target) => pages.findIndex(p => p.id === target), id)
        await book('nav [data-go="'+i+'"]').click()
        assert.equal(await current(), id)
      }
      await page.goto(pathToFileURL(file).href)
      await page.evaluate(() => document.fonts.ready)
      assert.equal(await current(), 'cover')
      assert.equal(await book('.imprint text').first().textContent(), '2026')
      const src = () => book('#cover .splash').getAttribute('src')
      const first = await src()
      await book('#cover .crop').click()
      assert(await book('#viewer').isVisible())
      await page.keyboard.press('ArrowRight')
      assert.equal(await current(), 'cover')
      await book('#nextArt').click()
      assert.notEqual(await src(), first)
      assert.equal(await src(), await book('#viewer img').getAttribute('src'))
      await page.keyboard.press('Escape')
      assert(!(await book('#viewer').isVisible()))
      await book('#cover .shuffle').click()
      assert.equal(await src(),first)
      await book('#mute').click()
      await book('#start').click()
      if (!index) {
        assert.equal(await current(),'summary')
        assert.equal(await book('#summary .splash').getAttribute('alt'), '洗地专家 锤石')
        assert.deepEqual(await book('#summary .vals b').allTextContents(), ['62.4%','50.4','8'])
        await open('penta')
        for (const thumb of await book('[data-fight]').all()) {
          await thumb.click()
          const hero = await thumb.locator('img').getAttribute('alt')
          assert((await book('#moment').innerText()).includes(hero))
          assert((await book('#fight').innerText()).includes(hero))
          assert((await book('#loot h4').innerText()).includes(hero))
          assert((await book('#penta .splash').getAttribute('alt')).includes(hero))
        }
        await open('form')
        await book('#diaryPoint').focus()
        await page.keyboard.press('Home')
        assert.equal(await current(), 'form')
        assert.equal(await book('#diaryPoint').inputValue(), '0')
        await book('#form .more').click()
        assert.equal(await page.locator('#scrub').inputValue(), '0')
        await page.locator('#backBook').click()
        assert.equal(await current(),'form')
        await open('timing')
        await book('[data-hour-pick="21"]').click()
        assert.match(await book('.hourDetail').innerText(),/21:00/)
        await book('#timing .more').click()
        assert.match(await page.locator('#atHour').innerText(),/21:00/)
        await page.locator('#backBook').click()
        await page.keyboard.press('End')
        assert.equal(await current(),'end')
        await book('#forward').click()
        assert.equal(await current(),'cover')
      } else {
        await book('.logo').click()
        for (let size = 2; size <= 5; size++) {
          await book('[data-pick="'+size+'"]').click()
          const n = await page.evaluate(() => rows.length)
          assert((await book('.hello h2').innerText()).includes(n+' 局'))
          await book('.readStats').click()
          assert.equal(await page.locator('#joint').innerText(),String(n))
          assert.equal(await page.locator('.detailPrint img').first().getAttribute('src'),await src())
          await page.locator('#backBook').click()
        }
        await book('[data-pick="3"]').click()
      }
      await page.setViewportSize({width:390,height:844})
      await book('#cover .crop').tap()
      assert(await book('#viewer').isVisible())
      await book('#viewer .dismiss').tap()
      const touch = await page.context().newCDPSession(page)
      async function swipe(x1,x2) {
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y:380}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x2,y:382}]})
        await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }
      await swipe(315,64)
      await book(index ? '#roster' : '#summary').waitFor({state:'visible'})
      await swipe(75,290)
      await book('#cover').waitFor({state:'visible'})
      const artOK = await book('img[src]').evaluateAll(async imgs => {
        await Promise.all(imgs.map(img=>img.decode()))
        return imgs.every(img=>img.naturalWidth > 0)
      })
      assert(artOK)
      if (!index) {
        const raw = await fs.readFile(file,'utf8')
        const mixed = raw.replace(/(<script type="application\/json" id="data">)(.+?)(<\/script>)/s,
          (_,prefix,json,suffix) => {
            const data = JSON.parse(json)
            data.player = '一位留在雪桥上的超长名字召唤师#12345'
            data.games[data.games.length-1].t = Date.UTC(2025,11,30)
            return prefix + JSON.stringify(data) + suffix
          })
        const test = await browser.newPage({viewport:{width:320,height:640},offline:true})
        test.on('pageerror',e => errors.push(e.message))
        await test.setContent(mixed)
        await test.evaluate(()=>document.fonts.ready)
        const root = test.locator('#journal')
        assert.equal(await root.locator('.imprint text').first().textContent(), '2025–26')
        assert.equal(await root.locator('.date').innerText(), '2025.12.30 — 2026.12.13')
        assert(await test.evaluate(()=>document.documentElement.scrollWidth === 320))
        assert(await root.locator('#start').isVisible())
        await test.close()
      }
      await page.close()
      console.log('PASS', name, 'navigation, touch, art, data and offline use')
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
check().catch(e=>{console.error(e.stack.slice(0,570));process.exitCode=1})
