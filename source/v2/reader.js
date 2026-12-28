'use strict'
const host=document.getElementById('journal'),root=host.attachShadow({mode:'open'})
root.innerHTML=@@BOOK@@
const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s))
const atlas=JSON.parse(document.getElementById('atlas').textContent),fluff=$('#fluff').src
const group=D.kind==='squad',drawer=$('#drawer'),back=document.getElementById('backBook')
const icon=id=>atlas['c'+id]?.[1]||fluff,gem=id=>atlas['a'+id]?.[1]
const svg=id=>`<svg aria-hidden="true"><use href="#${id}"/></svg>`
const pad=x=>String(x).padStart(2,'0'),num=x=>x==null?'—':Math.round(x).toLocaleString('en-US')
const iso=g=>new Date(+g.t+28800000).toISOString(),day=g=>iso(g).slice(0,10).replaceAll('-','.'),clock=g=>iso(g).slice(11,16)
const stamp=g=>`<b class="${g.w?'won':'lost'}">${g.w?'胜利':'落败'}</b> ${day(g).slice(5)} · ${clock(g)}`
const kda=g=>`${g.k} / ${g.d} / ${g.a}`,add=(arr,k)=>arr.reduce((s,g)=>s+(Number(g[k])||0),0)
const ratio=a=>((add(a,'k')+add(a,'a'))/Math.max(1,add(a,'d'))).toFixed(2)
const topBy=(a,k)=>a.slice().sort((x,y)=>(y[k]??-1)-(x[k]??-1))[0]
const label=id=>esc(N.heroes[id]||'英雄 '+id),hex=id=>esc(N.augments[id]?.[0]||'强化 '+id)
let current=0,pages=[],title,period,leftMedal,rightMedal,finalStats,lastLine,clockId,dirty=false
function toast(s){$('#status').textContent=s;clearTimeout(clockId);clockId=setTimeout(()=>$('#status').textContent='',2600)}
@@AUDIO@@
@@POSTER@@
const viewer = $('#viewer')
let enlarged
const positions = new Map()
const skins = id => [atlas['s' + id + '-0'], atlas['s' + id + '-1']].filter(Boolean)
function album(id) {
  return `<div class="album" data-id="${+id}">
    <div class="photo">
      <i class="tape" aria-hidden="true"></i>
      <button class="crop" aria-haspopup="dialog">
        <img class="splash" alt="">
        <span class="zoom">${svg('zoom')}</span>
      </button>
      <div class="caption">
        <span></span>
        <button class="shuffle" title="切换皮肤原画">${svg('swap')}换一张</button>
      </div>
    </div>
    <img src="${fluff}" class="sticker" alt="">
    <span class="glints" aria-hidden="true">${svg('star')}${svg('star')}</span>
  </div>`
}

function paint(el, id = el.dataset.id, next = false) {
  const list = skins(id)
  const key = String(id)
  // Keep the two example albums reproducible when comparing different builds.
  if (!positions.has(key)) {
    const start = D.demo ? Number(key === '412') : Math.floor(Math.random() * list.length)
    positions.set(key, list[start] ? start : 0)
  }
  let i = positions.get(key)
  if (next && list.length > 1) i = (Number(el.dataset.pos) + 1) % list.length
  else if (el.closest('#end, #signature') && list.length > 1) i = (i + 1) % list.length
  el.dataset.pos = i
  el.dataset.id = id
  const img = el.querySelector('.splash')
  const shot = list[i] || [N.heroes[id] || '英雄 ' + id, icon(id)]
  el.classList.toggle('portrait', !list.length)
  img.src = shot[1]
  img.alt = shot[0]
  el.querySelector('.crop').setAttribute('aria-label', '放大插图，' + shot[0])
  el.querySelector('.caption span').textContent = shot[0]
  el.querySelector('.shuffle').hidden = list.length < 2
}

function showArt(album) {
  enlarged = album
  const target = $('#viewer img')
  const source = album.querySelector('.splash')
  target.src = source.src
  target.alt = source.alt
  $('#viewer strong').textContent = source.alt
  $('#nextArt').hidden = album.querySelector('.shuffle').hidden
  if (!viewer.open) viewer.showModal()
}
$('#nextArt').onclick = () => {
  paint(enlarged, undefined, true)
  showArt(enlarged)
}
$('#viewer .dismiss').onclick = () => viewer.close()
viewer.onclick = e => { if (e.target === viewer) viewer.close() }
viewer.onclose = () => {
  enlarged = null
  $('#viewer img').removeAttribute('src')
}

function vals(items){return `<div class="vals">${items.map(([v,l])=>`<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>`}
function chips(arr){return `<div class="hexes">${arr.map(item=>{
 const id=item.id||item
 return `<div class="hex">${gem(id)?`<img src="${gem(id)}" class="${N.augments[id]?.[1]}" alt="">`:'◇'}<span>${hex(id)}</span>${item.n?`<b>${item.n} 局</b>`:''}</div>`
}).join('')||'<small>没有强化记录</small>'}</div>`}
const mini=(g,text)=>`<div class="slip"><div>${text}<small>${stamp(g)}</small></div><div><b>${kda(g)}</b><span>对英雄伤害　<strong>${num(g.dmg)}</strong></span></div></div>`
const more=(id,text)=>`<button class="more" data-more="${id}">${text} ${svg('next')}</button>`
function sheet(id, name, heading, body, right, link = '') {
  const page = all('main section').length + 1
  $('main').insertAdjacentHTML('beforeend', `<section hidden id="${id}" aria-label="${name}">
    <div class="copy">
      <div class="chapter"><b>${pad(page)}</b>${name}</div>
      <h2>${heading}</h2>
      ${body}${link}
    </div>
    <div class="picture">${right}</div>
  </section>`)
}
function paper(heading, body, note = '') {
  return `<article class="paper"><h3>${heading}</h3>${body}<small>${note}</small></article>`
}
function row(x, y, z, img = '') {
  return `<div class="entry">${img ? `<img alt="" src="${img}">` : ''}<strong>${x}</strong><small>${y}</small><b>${z}</b></div>`
}
function bars(list) {
  return '<div class="bars">' + list.map(({x, y, p}) =>
    `<div><span>${x}</span><i><u style="width:${100 * p}%"></u></i><b>${y}</b></div>`
  ).join('') + '</div>'
}

function dateMark(list) {
  const start = day(list[0]).slice(0, 4)
  const end = day(list.at(-1)).slice(0, 4)
  return start === end ? start : start + '–' + end.slice(2)
}
function front(list, subtitle, heroId) {
  const first = day(list[0])
  const last = day(list.at(-1))
  period = first === last ? first : first + '  —  ' + last
  $('.date').textContent = period
  $('.hello h2').innerHTML = subtitle
  $('#edition').textContent = D.demo ? '模拟示例' : group ? '多人开黑' : '海克斯大乱斗'
  $('.coverArt').innerHTML = album(heroId)
  const mark = dateMark(list)
  const width = mark.length === 4 ? 800 : 1400
  const art = `<svg viewBox="0 0 ${width} 256" aria-hidden="true">
    <text x="-7" y="251" textLength="${width - 3}" lengthAdjust="spacingAndGlyphs">${mark}</text>
  </svg>`
  $('.imprint').innerHTML = art + '<div class="reflection">' + art + '</div>'
}
function finish(id, closing, medals) {
  const actions = `<div class="actions">
    <button class="primary" id="save">${svg('download')} 保存纪念海报</button>
    ${more('anon','分享 PDF / PNG')}
  </div>`
  const awards = medals.map(([img, h, v]) =>
    `<div><img src="${img || fluff}" alt=""><span>${h}<b>${v}</b></span></div>`
  ).join('')
  sheet('end', '回顾尾页', esc(title) + '<em>。</em>',
    `<p>${closing}</p>${vals(finalStats)}${actions}`,
    album(id) + `<div class="slip medal">${awards}</div>`)
  bindSave()
}
@@CHAPTERS@@
function rebuild(){
 all('main section:not(#cover)').forEach(p=>p.remove())
 chapters();dirty=false
 pages=all('main section')
 const names=pages.map(p=>p.getAttribute('aria-label'))
 $('#route').innerHTML=names.map((n,i)=>`<button aria-label="${n}" data-go="${i}" title="${n}"><i></i></button>`).join('')+'<span></span>'
 $('nav').innerHTML=names.map((n,i)=>`<button data-go="${i}"><b>${pad(i+1)}</b>${n}${svg('next')}</button>`).join('')
 for(const el of all('.album'))paint(el)
}
function go(i) {
  if (i < 0 || i >= pages.length) return
  if (i > 0 && !started) {
    started = true
    play()
  }
  if (drawer.open) drawer.close()
  const stage = $('.stage')
  stage.dataset.direction = i >= current ? 'next' : 'prev'
  current = i
  stage.dataset.page = i
  stage.dataset.chapter = pages[i].id
  pages.forEach((p, j) => { p.hidden = j !== i })
  $('#route span').textContent = pad(i + 1) + ' / ' + pad(pages.length)
  const last = i === pages.length - 1
  $('#forward').innerHTML = (last ? '再读一遍' : '下一页') + svg(last ? 'swap' : 'next')
  all('[data-go]').forEach(b => b.setAttribute('aria-current', +b.dataset.go === i ? 'page' : 'false'))
  $('#announcer').textContent = `第 ${i+1} 页，共 ${pages.length} 页。${pages[i].getAttribute('aria-label')}`
  $('#prev').disabled = !i
  window.scrollTo({top:0, behavior:'instant'})
  document.title = pages[i].getAttribute('aria-label') + ' · ' + (group ? '开黑回顾' : '海斗回顾') + '｜海斗手记'
}
function decorate() {
 const cover = document.querySelector('#out .cover')
 if (!cover) return
 const artwork = $('#cover .splash')
 if (cover.querySelector('.detailPrint')) {
   cover.querySelector('.detailPrint').classList.toggle('iconOnly', !!artwork.closest('.portrait'))
   cover.querySelector('.detailPrint img').src = artwork.src
   return
 }
 const print = document.createElement('figure')
 print.className = 'detailPrint'
 print.classList.toggle('iconOnly', !!artwork.closest('.portrait'))
 const photo = new Image()
 photo.src = artwork.src
 photo.alt = ''
 const mascot = new Image()
 mascot.src = fluff
 mascot.alt = ''
 mascot.className = 'detailPoro'
 print.append(photo, mascot)
 cover.prepend(print)
 for(const [key,arr,pic] of group?[]:[['champ',H,icon],['aug',A,gem]]){
  const entries=document.querySelectorAll('#'+key+' .row')
  entries.forEach((el,i)=>{
   const url=arr[i]&&pic(arr[i].id)
   if(url)el.querySelector('.num')?.insertAdjacentHTML('afterend','<img class="statIcon" alt="" src="'+url+'">')
  })
 }
}
function details(id){
 decorate()
 document.body.classList.remove('reading')
 document.title='完整统计 · '+(group?'多人开黑':'个人手记')
 const target=document.getElementById(id)
 if(id==='out'||!target)window.scrollTo({top:0,behavior:'instant'})
 else target.scrollIntoView({behavior:'instant',block:'start'})
}
const quick=document.getElementById('quickChapter'),share=document.getElementById('goShare')
quick.hidden=group&&!!D.fixed
quick.textContent=group?'选队友':'桥上相遇'
quick.onclick=()=>details(group?'picker':'season')
share.onclick=()=>details('anon')
back.onclick=()=>{
 if(dirty){rebuild();current=0;back.textContent='‹ 回画册'}
 document.body.classList.add('reading');go(current)
}
document.addEventListener('teamchange',()=>{
 dirty=true;back.disabled=selected.length<2||!rows.length
 back.textContent=back.disabled?'先选队友':'‹ 看新画册'
 if(!back.disabled) {
  // Refresh the cover from the selected team, including in a direct statistics view.
  if(document.body.classList.contains('reading')) {
   rebuild()
   go(0)
   back.textContent='‹ 回画册'
  } else {
   const selectedPlayers = [...rows].reverse().flatMap(g => selected.map(i => seat(g,i)))
   paint($('#cover .album'), teamArt(selectedPlayers))
   decorate()
  }
 }
})
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.go!=null)go(+b.dataset.go)
 if(b.dataset.more){
  if(group&&b.dataset.more==='picker'&&!expanded){expanded=true;render();decorate()}
  details(b.dataset.more)
 }
 if(b.matches('.shuffle'))paint(b.closest('.album'),undefined,true)
 if(b.matches('.crop'))showArt(b.closest('.album'))
})
$('#index').onclick=()=>{drawer.showModal();drawer.scrollTop=0}
$('#close').onclick=()=>drawer.close()
drawer.onclick=e=>{if(e.target===drawer){const r=drawer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)drawer.close()}}
$('#start').onclick=()=>go(1);$('.logo').onclick=()=>go(0)
$('#prev').onclick=()=>go(current-1);$('#forward').onclick=()=>go((current+1)%pages.length)
const reading=()=>document.body.classList.contains('reading')&&!$('dialog[open]')
document.addEventListener('keydown',e=>{
 if(root.activeElement?.matches("input,textarea,select")||!reading()||e.ctrlKey||e.altKey||e.metaKey)return
 if (e.key === 'Home' || e.key === 'End') {
  e.preventDefault()
  go(e.key === 'Home' ? 0 : pages.length - 1)
  return
 }
 const move={ArrowLeft:-1,ArrowRight:1,PageDown:1,PageUp:-1}[e.key]
 if(move){e.preventDefault();go(current+move)}
})
let finger
root.addEventListener('touchstart',e=>finger=reading()&&!e.target.closest('input,.reel,.bridgeMenu')&&e.touches.length===1?e.touches[0]:null,{passive:true})
root.addEventListener('touchcancel', () => {finger=null}, {passive:true})
root.addEventListener('touchend',e=>{
 if(!finger||!reading())return
 const t=e.changedTouches[0],dx=t.clientX-finger.clientX,dy=t.clientY-finger.clientY;finger=null
 if(Math.abs(dx)>60&&Math.abs(dx)>1.6*Math.abs(dy))go(current+(dx>0?-1:1))
},{passive:true})
rebuild()
@@EXPORT@@
if(new URLSearchParams(location.search).get('view')==='stats')details('out')
else back.onclick()
