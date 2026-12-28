// Project home and fictional previews. No personal IDs or match history.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {writeExamples} from './build-examples.mjs'
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)))
const output=path.join(root,'outputs/downloads')
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replaceAll('\r\n','\n')
const version=read('android/AndroidManifest.xml').match(/android:versionName="([0-9.]+)"/)[1]
const project='https://github.com/mouseshuor/haidou-wrapped'
const release=project+'/releases/download/v'+version+'/'
const choosePlatform=`const agent=navigator.userAgent
const platform=/Android/i.test(agent)?'android':/Windows/i.test(agent)?'windows':'edge'
const links=document.querySelector('.platforms')
const primary=document.querySelector('.downloads .primary')
const selected=links.querySelector('[data-os="'+platform+'"]')
primary.href=selected.href
primary.textContent='下载'+(platform==='edge'?'浏览器扩展':' '+selected.textContent)+' ↓'
selected.remove()
const year=new Date(Date.now()+8*3600000).getUTCFullYear()
const printed=document.getElementById('printedYear')
printed.textContent=printed.dataset.year=year`
const main=read('guest/index.html')
const cover=main.slice(main.indexOf('<div class="visual"'),main.indexOf('<form id="find"')).replace('@@HERO@@','./illustrations/s4-0.webp')
const faces=[['PortalHeavy','Hanzi900'],['PortalDigits','Grotesk900'],['PortalText','Hanzi680']]
const css=faces.map(([name,font])=>'@font-face{font-family:'+name+';src:url(./'+font+'.woff2);font-display:swap}').join('\n')
const mark='data:image/svg+xml;base64,'+Buffer.from(read('source/v2/fluff.svg')).toString('base64')
const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#d7c8ff"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; img-src data: 'self'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="description" content="输入游戏 ID，无需登录。用海斗实验室提供的年度战绩，生成你的海克斯大乱斗回顾。">
<title>海斗年度回顾 · 免登录版</title><link rel="icon" href="${mark}">
<style>${css}
${read('web/home.css')}
.downloads{margin-top:32px;max-width:560px}
.downloads .primary{display:flex;gap:10px;color:#fff}
.platforms{display:flex;flex-wrap:wrap;align-items:center;gap:8px 22px;margin:12px 0;font-size:14px;color:#43238f}
.platforms a{padding:5px 0}
.platforms a:hover,.features a{text-decoration:underline;text-underline-offset:4px}
.downloads p{font-size:14px;color:var(--muted);line-height:1.65}
.features{display:grid;grid-template-columns:repeat(3,1fr);gap:35px;border-top:1px solid var(--line);padding:34px 0 45px}
.features h2{font:clamp(24px,2.75vw,44px)/1.2 PortalHeavy,sans-serif;letter-spacing:-.04em}
.features p{margin-top:13px;max-width:27em;line-height:1.7}
.navbar nav a{font-size:14px}.navbar nav a:hover,footer a:hover{text-decoration:underline}
.visual .year{color:transparent}
.previews{border-top:1px solid var(--line);padding:clamp(27px,3.4vw,52px) 0 clamp(30px,4vw,64px)}
.previews h2{font:clamp(29px,3.65vw,57px)/1.1 PortalHeavy,sans-serif;letter-spacing:-.052em}
.previews .label{display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap}
.previews .label p,.previews small{font:15px/1.5 PortalText,sans-serif;color:var(--muted)}
.samples{display:grid;grid-template-columns:1fr 1fr;gap:clamp(20px,2.45vw,44px);margin-top:27px}
.samples a{display:block;border-radius:14px}
.samples img{width:100%;height:auto;display:block;border-radius:15px;aspect-ratio:16/9;border:1px solid var(--line)}
.samples a:hover img{outline:3px solid var(--purple);outline-offset:3px}
.samples .caption{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:15px}
.samples strong{font:clamp(21px,2vw,33px)/1.2 PortalHeavy,sans-serif}
.samples b{color:var(--purple);margin-left:7px}
@media(max-width:770px){.samples{grid-template-columns:1fr;gap:27px;margin-top:20px}.previews .label p,.previews small{font-size:13px}.samples .caption{margin-top:11px}.samples img{border-radius:10px}}
@media(max-width:770px){.downloads{width:100%;margin-top:14px}.features{grid-template-columns:1fr;gap:22px;padding-top:26px}.features p{margin-top:5px;font-size:15px}.navbar nav{gap:13px}.navbar nav a{font-size:13px}.platforms{gap:6px 16px;font-size:13px}}
</style></head><body><div id="home">
<header class="navbar wrap"><div class="brand"><img alt="" src="${mark}" width="47" height="42">海斗手记</div><nav>
<a href="#examples">看示例</a><a href="${project}">GitHub ↗</a></nav></header>
<main class="wrap"><div class="intro">
<div class="headline"><h1>我们的海斗<br><em>年度回顾。</em></h1>
<p>输入一个游戏 ID，回看这一年。</p></div>
${cover}
<div class="downloads"><a class="primary" href="${project}/releases/tag/v${version}">下载免登录版 ↓</a>
<div class="platforms"><a data-os="windows" href="${release}Haidou-Wrapped.exe">Windows 版</a><a data-os="android" href="${release}Haidou-Wrapped.apk">Android 版</a><a data-os="edge" href="${release}Haidou-Browser.zip">浏览器扩展</a></div>
<p>安装后输入「游戏名#编号」，点「生成年度回顾」。无需登录或选择大区。</p></div>
</div>
<section id="examples" class="previews">
  <div class="label"><h2>先翻翻这两份回顾。</h2><p>使用模拟战绩，点开即可体验。</p></div>
  <div class="samples">
    <a href="./solo/"><img src="solo.webp" width="1120" height="630" alt="单人示例中的常用英雄和胜率">
      <div class="caption"><strong>单人回顾<b>↗</b></strong><small>拿手英雄与高光时刻</small></div></a>
    <a href="./squad/"><img src="squad.webp" width="1120" height="630" alt="六人示例中胜率最高的双人搭档">
      <div class="caption"><strong>六人开黑<b>↗</b></strong><small>搭档胜率与年度颁奖</small></div></a>
  </div>
</section>
<section class="features">
<article><h2>和谁开黑最容易赢？</h2><p>每批最多查 6 人，本机可保留 10 人。每对搭档单独算胜率，没凑齐全员也能比较。</p></article>
<article><h2>查到一半关掉了？</h2><p>每查完一人，App 就会保存结果。重开后点「继续查询」，只查剩下的成员。</p></article>
<article><h2>战绩从哪来？</h2><p>应用将当前 ID 提交给<a href="https://www.haidoulab.cn/jicha/report">海斗实验室</a>，由绩查查提供战绩。来源站可能<a href="https://www.haidoulab.cn/privacy">缓存年报</a>。回顾在本机生成，可保存整份 HTML。</p></article>
</section></main>
<footer class="wrap"><span>v${version} · 非官方玩家作品</span><a href="${project}/releases/tag/v${version}">更新记录 ↗</a></footer></div>
<script src="./platform.js"></script></body></html>`
fs.mkdirSync(path.join(output,'illustrations'),{recursive:true})
for(const [,font]of faces)fs.copyFileSync(path.join(root,'source/annual/fonts',font+'.woff2'),path.join(output,font+'.woff2'))
const atlas=fs.readFileSync(path.join(root,'source/atlas.bin'))
const start=atlas.readUInt32LE(0)+4
const index=JSON.parse(atlas.subarray(4,start))
const info=index['s4-0']
fs.writeFileSync(path.join(output,'illustrations/s4-0.webp'),atlas.subarray(start+info.offset,start+info.offset+info.length))
fs.writeFileSync(path.join(output,'index.html'),html)
fs.writeFileSync(path.join(output,'platform.js'),choosePlatform)
fs.writeFileSync(path.join(output,'.nojekyll'),'')
writeExamples(root,output,atlas,index,start)
for(const [source,file]of [['LICENSE.txt','LICENSE.txt'],['source/v2/headline-license.txt','font-license.txt'],
  ['source/v2/inter-tight-license.txt','digits-license.txt'],['screenshots/solo.webp','solo.webp'],['screenshots/squad.webp','squad.webp']]){
  if(!fs.existsSync(path.join(root,source))&&process.argv.includes('--prepare-previews'))continue
  fs.copyFileSync(path.join(root,source),path.join(output,file))
}
console.log('Online downloads page',version)
