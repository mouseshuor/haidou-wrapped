// From source/, run "node v2/launcher.cjs" to rebuild the two in-app illustrations.
// Uses the same offline hero atlas and the same typefaces as the reader.
const {chromium} = require('playwright')
const fs = require('node:fs')

const uri = (file, mime) => 'data:' + mime + ';base64,' + fs.readFileSync('v2/' + file).toString('base64')
const atlas = fs.readFileSync('atlas.bin')
const start = 4 + atlas.readUInt32LE(0)
const index = JSON.parse(atlas.subarray(4, start).toString('utf8'))
function illustration(key) {
  const {offset, length} = index[key]
  return 'data:image/webp;base64,' + atlas.subarray(start + offset, start + offset + length).toString('base64')
}
const poro = uri('fluff.svg', 'image/svg+xml')

async function paint() {
  const browser = await chromium.launch({channel: 'msedge', headless: true})
  try {
    const page = await browser.newPage({viewport:{width:360,height:566},deviceScaleFactor:2})
    for (const group of [false,true]) {
      const sample = group ? 's412-1' : 's99-0'
      const ink = group ? '#122642' : '#201334'
      const accent = group ? '#183eaa' : '#3e209d'
      const background = group ? '#c1dfff' : '#d5c6ff'
      const floor = group ? '#a9cefc' : '#c4aff9'
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        @font-face{font-family:Headline;src:url(${uri('headline.woff2','font/woff2')});font-weight:900}
        @font-face{font-family:Inter;src:url(${uri('inter-tight.woff2','font/woff2')});font-weight:100 900}
        *{box-sizing:border-box}
        body{margin:0;background:${background};color:${ink};overflow:hidden;font-family:Headline,sans-serif}
        header{position:absolute;left:24px;top:25px;display:flex;align-items:center;gap:7px;font-size:19px}
        header img{width:35px;transform:rotate(-10deg)}
        h1{position:absolute;left:23px;top:77px;margin:0;font:900 61px/1.15 Headline;letter-spacing:-2px}
        figure{position:absolute;width:276px;padding:7px 7px 25px;margin:0;background:#fffef9;left:41px;top:188px;transform:rotate(4deg);border-radius:3px;box-shadow:0 11px 22px -7px #1813294a}
        figure:after{content:"";position:absolute;left:33%;top:-10px;width:34%;height:18px;transform:rotate(-9deg);background:repeating-linear-gradient(48deg,#ffdf89ec 0 6px,#ffeaa9ec 6px 12px);clip-path:polygon(0 0,100% 0,98% 25%,100% 50%,98% 75%,100% 100%,0 100%,2% 75%,0 50%,2% 25%)}
        figure img{display:block;width:100%;aspect-ratio:1.72;object-fit:cover}
        .sticker{position:absolute;right:14px;top:315px;width:84px;transform:rotate(10deg);filter:drop-shadow(1px 2px 0 white) drop-shadow(-2px -2px 0 white) drop-shadow(0 4px 4px #1c10252e)}
        i{position:absolute;top:160px;left:36px;transform:rotate(-9deg);width:24px;height:29px;background:${accent};clip-path:polygon(50% 0,64% 37%,100% 50%,64% 63%,50% 100%,36% 63%,0 50%,36% 37%)}
        i+i{top:178px;left:22px;width:14px;height:17px}
        footer{position:absolute;bottom:0;left:0;right:0;height:75px;border-top:2px solid ${accent};background:${floor}}
        svg{position:absolute;left:22px;top:410px;width:316px;overflow:visible}
        text{font:900 95px Inter;letter-spacing:-3px;fill:${accent}}
        .echo{top:493px;transform:scaleY(-1);opacity:.4;mask-image:linear-gradient(to top,#000,transparent 85%)}
      </style>
      <header><img src="${poro}">海斗手记</header>
      <h1>${group ? '开黑' : '海斗'}回顾。</h1>
      <figure><img src="${illustration(sample)}"></figure>
      <i></i><i></i><img class="sticker" src="${poro}">
      <footer></footer>
      <svg viewBox="0 0 316 81"><text x="-2" y="80" textLength="313" lengthAdjust="spacingAndGlyphs">ARAM</text></svg>
      <svg class="echo" viewBox="0 0 316 81"><text x="-2" y="80" textLength="313" lengthAdjust="spacingAndGlyphs">ARAM</text></svg>`)
      await page.evaluate(() => Promise.all([document.fonts.ready,...Array.from(document.images, i => i.decode())]))
      await page.screenshot({path: 'v2/'+(group ? 'multi' : 'solo')+'.png'})
    }
  } finally {
    await browser.close()
  }
}
paint().catch(err => { console.error(err); process.exitCode = 1 })
