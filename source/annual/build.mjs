import fs from 'node:fs'
import scoring from './engine.cjs'
const raw=file=>fs.readFileSync('annual/'+file,'utf8')
const base=file=>fs.readFileSync('annual/'+file).toString('base64')
const fonts={YearBold:'Grotesk900',YearSemi:'Grotesk770',YearBody:'Grotesk600',YearCN:'Hanzi900',YearCnSemi:'Hanzi680',YearCnBody:'Hanzi500'}
const css=Object.entries(fonts).map(([key,file])=>'@font-face{font-family:'+key+';src:url(data:font/woff2;base64,'+base('fonts/'+file+'.woff2')+') format("woff2");font-display:swap}').join('\n')
const fontNotes=['inter-tight','headline'].map(file=>fs.readFileSync('v2/'+file+'-license.txt','utf8')).join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')
const html=`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; media-src data: blob:; img-src data: blob:; frame-src 'self' blob: data:; base-uri 'none'; form-action 'none'">
<title>海斗手记 · 年度回顾</title>
<style>${css}
${raw('view.css')}</style></head>
<body>
<main id="year">
  <div id="screen">
    <canvas id="story" aria-label="年度回顾" width="1920" height="1080"></canvas>
    <canvas id="curtain" aria-hidden="true" width="1920" height="1080" hidden></canvas>
  </div>
  <nav id="controls" aria-label="回顾控制">
    <div class="actions"><button id="chapters" title="打开目录" aria-label="打开目录"><svg viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.2M3 12h.2M3 18h.2"/></svg><span>目录</span></button>
      <button id="details" aria-label="原版统计" title="打开战绩手记和完整统计"><svg viewBox="0 0 24 24"><path d="M5 20v-8M12 20V4M19 20V8"/></svg><span>完整统计</span></button></div>
    <div class="transport">
      <button id="previous" aria-label="上一页"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg><span>上一页</span></button>
      <button id="play"><i></i><span>播放</span></button>
      <button id="next" aria-label="下一页"><span>下一页</span><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button>
    </div>
    <div class="actions right">
      <button id="music" title="音乐开关" aria-label="音乐开关"><svg viewBox="0 0 24 24"><path d="M9 17V5l12-2v12M9 10l12-2"/><ellipse cx="5.5" cy="17.5" rx="3.5" ry="3"/><ellipse cx="17.5" cy="15.5" rx="3.5" ry="3"/></svg></button>
      <button id="savePage" title="保存本页图片" aria-label="保存本页图片"><svg viewBox="0 0 24 24"><path d="M12 3v12l-5-5m5 5 5-5M3 16v5h18v-5"/></svg><span>保存本页</span></button>
    </div>
  </nav>
  <div class="seek"><input type="range" id="seek" aria-label="播放进度" min="0" max="160" value="0" step=".1"></div>
</main>
<dialog id="toc">
 <header><strong>年度回顾</strong><button data-close aria-label="关闭目录">×</button></header>
 <div id="links"></div>
 <details><summary>数据与素材来源</summary>
 <p>海斗手记基于时雨遥香的开源项目，由 ZZZZAN 维护上游版本。统计来自国服可读取的战绩，英雄配图取自原项目内置的 Riot Data Dragon 原画，未必对应当局皮肤。海克斯图标来自 CommunityDragon，中文名称参考 AramHex。游戏素材归 Riot Games 及相关权利人所有，仅供个人非商业使用。</p>
 <p>战绩手记保留了原项目的完整说明和许可。年度回顾的版式与页面节奏参考 T3 Code Wrapped。此工具与 Riot Games 及腾讯无官方关联。</p>
 <pre>${fontNotes}</pre></details>
</dialog>
<dialog id="menu">
 <header><strong>查看战绩</strong><button data-close aria-label="关闭面板">×</button></header>
 <div id="modes">
 <button id="openRanks" hidden>好友同队榜</button>
 <button data-mode="profile">个人统计</button>
 <button data-mode="party">多人选队与统计</button>
 <button data-mode="profile" data-book>个人手记</button>
 <button data-mode="party" data-book>开黑手记</button>
 </div>
</dialog>
<dialog id="ranks" aria-labelledby="rankTitle">
 <header><strong id="rankTitle">好友同队榜</strong><button data-close aria-label="关闭同队榜">×</button></header>
 <div class="rankViews" role="group" aria-label="统计内容">
   <button id="rankDuos" aria-pressed="false" hidden>搭档胜率</button>
   <button id="rankAwards" aria-pressed="true">MVP 和 SVP</button>
   <button id="rankStats" aria-pressed="false">胜率和 KDA</button>
 </div>
 <div class="rankScroll"><table><thead id="rankHead"></thead><tbody id="rankRows"></tbody></table></div>
 <p id="rankNote"></p>
</dialog>
<div id="archive" hidden>
 <div class="archiveHead"><button id="returnYear">‹ 年度回顾</button><strong id="archiveName"></strong><span></span></div>
 <iframe id="viewer" title="海斗手记" sandbox="allow-scripts allow-downloads allow-modals"></iframe>
</div>
<div id="busy" role="status">正在整理你的海斗回顾……</div>
<div id="notice" role="status"></div>
<audio id="score" preload="none" src="data:audio/mpeg;base64,${base('sound.mp3')}"></audio>
<script type="application/json" id="source">%%RECORD%%</script>
<script type="application/json" id="names">%%NAMES%%</script>
<script type="application/json" id="atlas">%%ART%%</script>
<script type="application/json" id="tools">%%TOOLS%%</script>
<script>'use strict'
${scoring}
${raw('pair-stats.js')}
${raw('group.js')}
${raw('group-scene.js')}
${raw('model.js')}
${raw('stage.js')}
${raw('portrait.js')}
${raw('view.js')}
</script></body></html>`
fs.writeFileSync('annual.bundle',html)
