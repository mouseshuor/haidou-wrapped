// Optional print proof for the original, public simulated sample only.
// Use Chromium to preserve the typesetting of the offline report and real text in the PDF.
const {chromium} = require('playwright')
const {PDFDocument,PDFName,PDFHexString} = require('pdf-lib')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const fs = require('node:fs/promises')
const width = 1440, height = 900
const file = path.resolve(__dirname, '../outputs/海斗报告示例.html')
const output = path.resolve(__dirname, '../outputs/雪桥回顾-个人画册.pdf')

function linkChapters(pdf, chapters) {
  const pages = pdf.getPages()
  const context = pdf.context
  const root = context.nextRef()
  const items = pages.map(() => context.nextRef())
  context.assign(root, context.obj({Type:'Outlines', First:items[0], Last:items.at(-1), Count:pages.length}))
  pdf.catalog.set(PDFName.of('Outlines'), root)
  pages.forEach((page, i) => {
    const entry = {
      Parent:root, Title:PDFHexString.fromText(chapters[i].title), Dest:[page.ref, 'Fit']
    }
    if (i > 0) entry.Prev = items[i - 1]
    if (i + 1 < pages.length) entry.Next = items[i + 1]
    context.assign(items[i], context.obj(entry))
    const sx = page.getWidth()/width, sy = page.getHeight()/height
    for (const {left,right,top,bottom,target} of chapters[i].links) {
      const ref = context.register(context.obj({
        Type:'Annot', Subtype:'Link', Border:[0,0,0],
        Rect:[left*sx, (height-bottom)*sy, right*sx, (height-top)*sy],
        Dest:[pages[target].ref, 'Fit']
      }))
      page.node.addAnnot(ref)
    }
  })
}

async function album() {
  const browser = await chromium.launch({channel:'msedge', headless:true})
  const pdf = await PDFDocument.create()
  pdf.setTitle('海斗手记 · 雪桥回顾（模拟示例）')
  pdf.setAuthor('海斗手记 · 雪桥回顾')
  pdf.setSubject('海克斯大乱斗个人战绩回顾')
  try {
    const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce', offline:true})
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(8000)
    await page.emulateMedia({media:'screen'})
    await page.goto(pathToFileURL(file).href)
    await page.addStyleTag({content:`
      @page { size: 1440px 900px; margin: 0 }
      html, body, #journal { margin: 0; width: 1440px; height: 900px; overflow: hidden }
      body { position: fixed; inset: 0; print-color-adjust: exact }
    `})
    const count = await page.evaluate(async () => {
      if (!D.demo || D.kind === 'squad') throw Error('Only the personal simulated example may be printed here.')
      const root = document.querySelector('#journal').shadowRoot
      const get = s => root.querySelector(s)
      get('#mute').click()
      const style = document.createElement('style')
      style.textContent = `
        .stage, .book { height: 900px; min-height: 0; print-color-adjust: exact }
        header,footer { min-height: 94px }
        .srOnly { display:none }
        header .tools, .more, #start, .shuffle, .zoom, #hint, .turn, .actions,
        .bridgePicks, .bridgeFind, #diaryPoint, #status { display: none !important }
        .photo { box-shadow: 0 3px 6px #20133414, 0 17px 38px -13px #20133440 }
        .caption { padding: 16px 18% 15px 7px }
        .invitation { flex-direction: column; align-items: flex-end; justify-content: center; gap: 7px }
        .invitation strong { font: 900 35px var(--display); letter-spacing: -.025em }
        .date { font-size: 20px }
        .printLabel { font-size: 16px; font-weight: 650; color: var(--muted) }
        .stage[data-page="0"] .printLabel { color: var(--ink) }
        #route span { display:none }
        #route { gap: 4px }
        footer .folio { font-weight: 780; font-size: 18px; letter-spacing: .05em }
        .copy > p { font-size: 19px; margin-block: 25px }
        #summary .copy h2 { font-size: 99px }
        .chapter { margin-bottom: 28px }
        .copy h2 { font-size: 75px }
        .copy p.note { font-size: 16px }
        .bridgeName { margin: 25px 0 16px }
        .bridgeNote { font-size: 14px }
        .bridgeSelf { margin: 21px 0 7px }
        .bridgeCard { font-size: 17px }
        .bridgeCard b { font-size: 47px }
        .clockBars { margin-top: 22px }
        .reel { gap: 17px }
        .reel small { font-size: 14px }
        .reel button { flex-basis: 70px }
        .reel [aria-pressed=true] img { outline-color: var(--accent) }
        .slip small, .slip span, .vals small, .paper > small { font-size: 16px }
        .hex, .badge { font-size: 16px }
        .hexes { column-gap: 25px }
        #bridgeStory .slip > div:first-child { font-size: 18px }
        .copy h4 { font-size: 17px }
        #end .vals { margin-bottom: 0 }
        .crop { display:block }
        .dates b { font-size: 19px }
      `
      root.append(style)
      const header = document.createElement('div')
      header.className = 'printLabel'
      header.textContent = '海克斯大乱斗   /   个人战绩'
      get('header').append(header)
      const record = document.createElement('strong')
      record.textContent = days.length + ' 天，' + w + ' 场胜利。'
      get('.invitation').prepend(record)
      const caption = document.createElement('div')
      caption.className = 'printLabel'
      caption.textContent = get('.date').textContent
      const folio = document.createElement('span')
      folio.className = 'folio'
      get('footer').append(caption, folio)
      get('#lucky .paper > small').textContent = '每种至少选取 ' + initialMin + ' 局，按实际选取后的胜率排序。'
      get('#timing .paper > small').textContent = '按北京时间统计开局时段，柱高表示场次。'
      await Promise.all([document.fonts.ready, ...Array.from(root.querySelectorAll('img[src]'), img=>img.decode())])
      return root.querySelectorAll('main section').length
    })
    const chapters = []
    for (let i = 0; i < count; i++) {
      const chapterInfo = await page.evaluate(async n => {
        const root = document.querySelector('#journal').shadowRoot
        const get = s => root.querySelector(s)
        get('#route [data-go="'+n+'"]').click()
        get('.folio').textContent = get('#route span').textContent
        await document.fonts.ready
        const target = get('section:not([hidden])')
        const r = target.getBoundingClientRect()
        if (r.bottom > 901 || (n && r.bottom > get('footer').getBoundingClientRect().top + 1)) {
          throw Error('Check page height: ' + target.id)
        }
        const hotspot = (el, target) => {
          const {left,right,top,bottom} = el.getBoundingClientRect()
          return {left,right,top,bottom,target}
        }
        const links = n === 0 ? [hotspot(get('.invitation'),1)]
          : [hotspot(get('.logo'),0), ...Array.from(root.querySelectorAll('#route button'), b => hotspot(b,Number(b.dataset.go)))]
        return {title:target.getAttribute('aria-label'), links}
      }, i)
      chapters.push(chapterInfo)
      const {title} = chapterInfo
      const bytes = await page.pdf({width:width+'px',height:height+'px',printBackground:true,displayHeaderFooter:false,preferCSSPageSize:true})
      const single = await PDFDocument.load(bytes)
      if (single.getPageCount() !== 1) throw Error('Unexpected extra page for ' + title)
      const [chapter] = await pdf.copyPages(single, [0])
      pdf.addPage(chapter)
      console.log(i+1, title)
    }
    if (errors.length) throw Error(errors.join('\n'))
    linkChapters(pdf, chapters)
    await fs.writeFile(output, await pdf.save())
  } finally {
    await browser.close()
  }
}
album().catch(e=>{console.error(e);process.exitCode=1})
