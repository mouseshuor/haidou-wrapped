// Landscape master. All title treatments, charts and scorecards share one coordinate system.
function drawRecap(c, m, assets, index, t, phoneHeight=0) {
  const W=1920,H=1080
  const palettes={
    lilac:['#D5C4FF','#1C1036','#3B1A9E','#C3ACF6'],
    paper:['#F3F0E8','#0E1015','#153CC6','#D9D4C9'],
    ink:['#0F1117','#FFFDF7','#FF915F','#343440'],
    ice:['#E4E9F7','#10152C','#B4461F','#C8D2EA'],
    wood:['#082A20','#FAF6E8','#6EE7B7','#225444'],
    gold:['#FFD02E','#1D1603','#1B33D1','#F0B61F'],
    sky:['#8FD3FF','#08233D','#1B33D1','#70B7E4'],
    green:['#04392C','#FFF4E3','#7CF3C2','#1F5849'],
    cream:['#FFF3E2','#1D1511','#C2410C','#F2DDC7'],
    red:['#B81D0C','#FFFDF6','#FFD9A0','#D54A31'],
    purple:['#2B1166','#F8F2FF','#F5C2FF','#503381'],
    blue:['#153CC6','#FBFBFF','#7DE3FF','#3C5ED6'],
    mint:['#BDF5D6','#07291D','#0A7A52','#93DFBD'],
    orange:['#F2541B','#271104','#FFF3E2','#FF7C49'],
    pink:['#FFB8DA','#2D0C1E','#C4005F','#EF92BC'],
    violet:['#3D1BA8','#F8F4FF','#DDFB4B','#613AC9'],
    berry:['#951657','#FFECFA','#F7F769','#B72F72'],
    coral:['#FF8065','#361223','#781138','#F5684F']
  }
  const state=m.states[index],{key,tone,h}=state
  const [bg,ink,accent,shade]=palettes[tone]
  if(!c)return palettes[tone]
  const {heroes,day,cnDay,clock,sum,group,wins,max,hours,pct,side,rank}=m
  const digits=n=>Math.round(n).toLocaleString('en-US')
  const pad=n=>('0'+n).slice(-2)
  const cut=(v,l=0,r=1)=>Math.max(l,Math.min(r,v))
  const pctT=(at=0,d=.7)=>cut((t-at)/d)
  const up=(at=0,d=.8)=>1-Math.pow(1-pctT(at,d),4)
  const slow=(at=0,d=.8)=>{const a=pctT(at,d);return a*a*(3-2*a)}
  const spring=(at,d=.82)=>{const a=pctT(at,d);return a===1?1:1-Math.exp(-6*a)*Math.cos(a*8.4)}
  const ph=(at,fn,dy=40,d=.72)=>{
    const a=up(at,d)
    if(!a)return
    c.save();c.globalAlpha*=Math.min(1,a*1.4);c.translate(0,(1-a)*dy);fn(a);c.restore()
  }
  function rect(x,y,w,ht,fill,r=0){
    if(w<=0||ht<=0)return
    c.fillStyle=fill
    if(!r){c.fillRect(x,y,w,ht);return}
    c.beginPath();c.roundRect(x,y,w,ht,Math.min(r,w/2,ht/2));c.fill()
  }
  function line(x,y,x1,y1,color=ink,weight=2){
    c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.lineWidth=weight;c.strokeStyle=color;c.stroke()
  }
  function circle(x,y,r,color){if(r<=0)return;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  function type(sz,weight=900,spacing=sz>75?-.041:sz>32?-.019:0){
    const stack=weight>=850?'YearBold,YearCN':weight>=650?'YearSemi,YearCnSemi':'YearBody,YearCnBody'
    c.font=sz+'px '+stack+',"Microsoft YaHei UI","PingFang SC",sans-serif'
    c.letterSpacing=sz*spacing+'px'
    c.textBaseline='alphabetic';c.textAlign='left'
  }
  function words(s,x,y,sz=40,col=ink,w=900,limit=1760,align='left',tracking){
    type(sz,w,tracking)
    const wide=c.measureText(String(s)).width
    if(wide>limit)type(sz*limit/wide,w,tracking)
    c.fillStyle=col;c.textAlign=align;c.fillText(String(s),x,y)
  }
  function mixed(parts,x,y,size,maxW,at=0,w=900){
    const bits=parts.map(s=>Array.isArray(s)?s:[s,ink])
    type(size,w)
    const span=bits.reduce((p,s)=>p+c.measureText(String(s[0])).width,0)
    size=Math.min(size,size*maxW/Math.max(1,span))
    type(size,w)
    let offset=x
    for(const [i,part] of bits.entries()){
      const txt=String(part[0])
      const len=c.measureText(txt).width
      const k=up(at+.056*i,.64)
      if(k>0) {
        c.save();c.beginPath();c.rect(x-18,y-size*1.23,maxW+60,size*1.48);c.clip()
        c.fillStyle=part[1]||accent;c.fillText(txt,offset,y+size*1.36*(1-k));c.restore()
      }
      offset+=len
    }
  }
  const lead=(parts,y=168,limit=1740,size=117,at=.02)=>mixed(parts,77,y,size,limit,at)
  const sub=(value,y=290,limit=1630,at=.6)=>ph(at,()=>words(value,82,y,48,ink,640,limit),30)
  const title=name=>heroes(name).replace(/ · /g,'·')
  const startPic=(id,variant=0)=>assets['s'+id+'-'+variant]||assets['s'+id+'-0']||assets['c'+id]
  function crop(im,x,y,w,ht,fx=.5,fy=.5){
    if(!im||!im.width||!im.height)return
    const factor=Math.max(w/im.width,ht/im.height)
    const px=w/factor,py=ht/factor
    c.drawImage(im,(im.width-px)*fx,(im.height-py)*fy,px,py,x,y,w,ht)
  }
  function portrait(id,x,y,w,ht,opt={}){
    const im=startPic(id,opt.skin||0)
    if(!im)return
    const r=opt.r??16
    c.save();c.beginPath()
    if(opt.slant){
      c.moveTo(x+opt.slant,y);c.lineTo(x+w,y);c.lineTo(x+w,y+ht);c.lineTo(x,y+ht);c.closePath()
    }else c.roundRect(x,y,w,ht,r)
    c.clip()
    crop(im,x,y,w,ht,opt.x??.5,opt.y??.47)
    if(opt.fog){
      const g=c.createLinearGradient(x,y,x+w*opt.fog,y)
      g.addColorStop(0,bg);g.addColorStop(1,bg+'00')
      rect(x,y,w,ht,g)
    }
    if(opt.shadow){
      const g=c.createLinearGradient(x,y+ht*.44,x,y+ht)
      g.addColorStop(0,'#070B1D00');g.addColorStop(1,'#070B1Dea');rect(x,y,w,ht,g)
    }
    c.restore()
  }
  function icon(image,x,y,r){
    if(!image||!image.width||r<=0)return
    c.save();c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.clip();crop(image,x-r,y-r,r*2,r*2);c.restore()
  }
  function vignette(id,x,y,w,ht,skin=0,fx=.5){
    portrait(id,x,y,w,ht,{r:20,skin,x:fx})
  }
  function tally(n,x,y,size,col,width,delay=.3,d=1.6){
    words(digits(n*up(delay,d)),x,y,size,col,900,width)
  }
  function reflected(num,x,base,width,ht){
    c.save()
    type(360,900,-.056)
    const size=c.measureText(num)
    const wide=size.actualBoundingBoxLeft+size.actualBoundingBoxRight
    const high=size.actualBoundingBoxAscent+size.actualBoundingBoxDescent
    c.translate(x,base);c.scale(width/wide,ht/high)
    const y=-size.actualBoundingBoxDescent-3+(1-up(.14,.95))*(high+15)
    c.save();c.beginPath();c.rect(-20,-high-100,wide+60,high+100);c.clip()
    c.fillStyle=accent;c.fillText(num,size.actualBoundingBoxLeft,y);c.restore()
    c.scale(1,-1)
    const fade=c.createLinearGradient(0,0,0,-high*.88)
    fade.addColorStop(0,accent+'70');fade.addColorStop(1,accent+'00')
    c.beginPath();c.rect(-24,-high-54,wide+60,high+48);c.clip()
    c.fillStyle=fade;c.fillText(num,size.actualBoundingBoxLeft,y-5)
    c.restore()
  }
  function mosaic(rows,x,y,width,height){
    const count=rows.length
    const cols=Math.min(count,Math.ceil(Math.sqrt(count*17/8)))
    const lines=Math.ceil(count/cols)
    const step=Math.min(width/cols,height/lines)
    const left=x+(width-cols*step)/2
    const space=y+(height-lines*step)/2
    const gap=Math.max(2,step*.058)
    rows.forEach((hero,i)=>{
      const im=assets['c'+hero.id]
      const d=up(.22+i/count*1.34,.52)
      if(!d||!im?.width)return
      const l=left+i%cols*step,top=space+Math.floor(i/cols)*step
      c.save()
      c.globalAlpha=d
      c.beginPath()
      c.roundRect(l,top,step-gap,step-gap,step*.11)
      c.clip()
      crop(im,l,top,step-gap,step-gap)
      c.restore()
    })
  }
  function medalDots(x,y,w,rows,cols,size,spacingY=1){
    const total=m.medals.personal
    if(m.aggregate&&total>0){
      cols=Math.ceil(total/Math.min(5,Math.ceil(total/10)))
      rows=Math.ceil(total/cols)
    }
    const step=w/cols
    const n=Math.min(total,rows*cols)
    const green=Math.round(n*m.medals.personalWins/Math.max(total,1))
    const radius=Math.min(size,step*.405)
    for(let i=0;i<n;i++){
      const delay=.42+1.03*i/n
      const r=radius*up(delay,.48)
      const cx=x+(i%cols+.5)*step,cy=y+(Math.floor(i/cols)+.5)*Math.min(step,w/32)*spacingY
      circle(cx,cy,r,i<green?accent:'#CAB3FF')
    }
  }
  const shown=m.shared.length?m.shared:m.played
  const spanText=m.spanText||day(m.first).replaceAll('-','.')+'   —   '+day(m.last).replaceAll('-','.')
  const tagged=m.confirmed?'好友':'队友'
  const most=m.closest,focus=m.featured
  if(m.aggregate&&key.startsWith('group')){
    const compose=typeof module==='undefined'?groupScene:require('./group-scene.js')
    return compose(c,m,assets,index,t,phoneHeight,{rect,line,circle,words,mixed,type,ph,up,reflected,portrait,crop,icon,startPic,mosaic,
      bg,ink,accent,shade,h,key,state,spanText,digits,pad})
  }
  if(phoneHeight){
    const compose=typeof module==='undefined'?drawPortrait:require('./portrait.js')
    return compose(c,m,assets,index,t,phoneHeight,{rect,line,circle,words,mixed,type,ph,up,spring,slow,cut,reflected,portrait,crop,icon,startPic,mosaic,medalDots,
      bg,ink,accent,shade,h,key,state,spanText,most,focus,tagged,shown,digits,pad})
  }
  rect(0,0,W,H,bg)
  if(key==='cover'){
    const main=(m.friends.length?'我们的':'你的')+(m.mixedModes?'对局':'海斗')+'年度回顾。'
    mixed([main],72,190,152,1745,-.24)
    const names=m.aggregate&&m.friends.length===1?m.owner.name+' 和 '+m.friends[0].name:m.friends.length?m.owner.name+' 和 '+m.friends.length+' 位'+tagged:m.owner.name
    ph(.08,()=>words(names,85,303,52,ink,700,878))
    rect(0,772,W,308,shade);rect(0,768,W,5,accent)
    reflected(String(m.year),77,768,966,338)
    portrait(h,1030,248,890,520,{slant:100,skin:0,x:.54})
    ph(.64,()=>words(spanText,1828,874,41,ink,700,738,'right'))
    ph(.82,()=>words(m.played.length+(m.mixedModes?' 局比赛，':' 局海斗，')+wins(m.played)+' 场胜利。',1828,963,58,ink,900,772,'right'))
  }
  if(key==='dates'){
    const first=m.days[0],gap=m.gap
    if(gap&&gap.days>=7) {
      lead([cnDay(gap.before.items[0])+' 打完 ',[gap.before.n+' 局'],'，'])
      lead(['下一局已经是 ',[gap.days+' 天后'],'。'],306,1726,119,.23)
      sub(cnDay(gap.after.items[0])+'，'+title(gap.after.items[0].h)+'把你带回雪桥。',398)
    } else {
      lead(['从 ',[cnDay(m.first)],' 开始。'])
      sub('那一局你选了'+title(m.first.h)+'，打出 '+m.first.k+' / '+m.first.d+' / '+m.first.a+'。',285)
    }
    const dx=W/m.calendar.length, bottom=918
    const peak=m.peakDay.n
    const gapSpace=gap&&gap.days*dx>390
    if(gapSpace && gap && gap.days>=7) {
      const left=m.calendar.indexOf(gap.before)*dx+Math.max(70,dx*1.25)
      const w=Math.min(532,dx*gap.days-Math.min(150,dx*8))
      vignette(gap.before.items[0].h,left,486,w,Math.min(w*.6,314),0,.62)
      words(title(gap.before.items[0].h)+'   /   '+cnDay(gap.before.items[0])+'的第一局',left,Math.min(w*.6,314)+838-320,Math.min(31,w/13),ink,680,w)
    }else portrait(h,1340,45,502,286,{skin:1})
    m.calendar.forEach((d,i)=>{
      const value=395*d.n/peak
      const k=spring(.4+i/m.calendar.length*1.62,.72)
      const fill=d===m.peakDay?accent:ink
      rect(i*dx,bottom-value*k,Math.max(1,dx*.76),value*k,fill)
    })
    line(0,bottom,W,bottom,ink,3)
    words(cnDay(m.first),78,972,28,ink,700,290)
    words(cnDay(m.last),1840,972,28,ink,700,290,'right')
    ph(1.6,()=>words('最多 '+peak+' 局',1838,486,37,accent,900,364,'right'))
  }
  if(key==='months'){
    const full=m.months.map(v=>v.items.filter(g=>g.ids.length===4).length)
    const n=Math.max(...full),i=full.indexOf(n),p=max(m.months,'n')
    if(n>0){
      lead([Number(m.months[i].id.slice(-2))+' 月，',[n+' 次五人到齐。']],165,1265,108)
      sub('这个月一共打了 '+m.months[i].n+' 局，赢了 '+m.months[i].w+' 局。',265,1270)
    }else{
      lead([Number(p.id.slice(-2))+' 月最忙，',[p.n+' 局。']],165,1265,107)
      sub('这个月你赢了 '+p.w+' 局。',265)
    }
    portrait(h,1395,46,450,252,{x:.52})
    const colors=m.shared.length?['#595870','#397DF6','#F2EDE1','#C6AAFF','#FF8854']:['#6886E7','#FF8957']
    const keys=m.shared.length?['未同队','两人','三人','四人','五人']:['负','胜']
    keys.forEach((s,i)=>{rect(82+i*159,337,24,24,colors[i],5);words(s,118+i*159,363,30,ink,700,116)})
    const w=1756/m.months.length
    m.months.forEach((month,j)=>{
      const bars=colors.map((_,k)=>month.items.filter(g=>(m.shared.length?g.ids.length:+g.w)===k).length)
      let y=920
      for(const [k,count] of bars.entries()){
        if(!count)continue
        const tall=425*count/p.n*up(.46+j*.112+k*.04,.91)
        y-=tall
        rect(82+w*j,y,w-12,Math.max(.01,tall-5),colors[k],10)
        if(tall>48)words(count,82+w*(j+.5)-6,y+tall*.5+9,32,k===0&&m.shared.length?ink:'#141329',850,w-22,'center')
      }
      ph(.72+j*.12,()=>words(month.n,82+w*(j+.5)-6,y-19,43,ink,900,w-18,'center'))
      words(Number(month.id.slice(5))+' 月',82+w*(j+.5)-6,970,31,ink,680,w-18,'center')
    })
  }
  if(key==='dots'){
    const alone=m.played.length-shown.length
    lead(alone>0?[m.played.length+' 局，'+(alone<m.played.length*.16?'只有 ':''),[alone+' 局']]:[[m.played.length+' 局，']],171,1180,121)
    lead([alone>0?'没和'+tagged+'同队。':'局局都有熟人。'],307,1165,121,.22)
    sub('其余 '+shown.length+' 局，你们一起赢了 '+wins(shown)+' 局。',409,1025)
    const hero=m.friends[2]?.fav?.id||h
    portrait(hero,1254,44,588,358,{x:.52})
    const cols=Math.max(1,Math.ceil(Math.sqrt(m.dots.length*2.81)))
    const rows=Math.ceil(m.dots.length/cols)
    const stepX=Math.min(1758/cols,72),stepY=Math.min(400/rows,68),d=Math.min(stepX,stepY),startX=(W-cols*stepX)/2
    for(const [i,g]of m.dots.entries()){
      const k=spring(.34+i/m.dots.length*1.86,.54),x=startX+(i%cols+.5)*stepX,y=489+(Math.floor(i/cols)+.5)*stepY
      circle(x,y,d*.392*k,g.buddy?accent:'#FFF7B8')
      if(!g.buddy)circle(x,y,d*.248*k,bg)
    }
    circle(98,972,11,accent);words(tagged+'同队',122,981,28,ink,680)
    circle(353,972,11,'#FFF7B8');circle(353,972,6,bg);words('其他对局',378,981,28,ink,680)
  }

  if(key==='heroPick'){
    const fav=m.popular[0]
    lead([m.played.length+' 局，你用过 ',[m.popular.length+' 位英雄。']],161,1295,107)
    sub('选得最多的是'+title(fav.id)+'，'+fav.n+' 局里赢了 '+fav.w+' 局。',266,1258)
    portrait(h,1410,40,431,249,{skin:1})
    const grid=m.popular, cols=Math.max(5,Math.ceil(Math.sqrt(grid.length*3.1)))
    const rows=Math.ceil(grid.length/cols)
    const dx=Math.min(1760/cols,147),dy=Math.min(602/rows,145)
    const left=(W-dx*cols)/2
    for(const [i,r] of grid.entries()){
      const x=left+(i%cols+.5)*dx,y=342+(Math.floor(i/cols)+.5)*dy
      const k=spring(.36+1.85*i/grid.length,.66)
      const radius=Math.min(dx,dy)*.419*k
      if(radius<=0)continue
      if(i===0)circle(x,y,radius+6,accent)
      icon(assets['c'+r.id],x,y,radius)
    }
  }
  if(key==='hours'){
    const hour=m.peakHour
    const prior=(hour+23)%24
    const two=m.hourly[hour].length+m.hourly[prior].length
    lead([pad(prior)+':00 到 '+pad((hour+1)%24)+':00，'],165,1115,114)
    lead(['你们开了 ',[two+' 局。']],296,1107,116,.18)
    sub('最热闹的是 '+hour+' 点，'+m.hourly[hour].length+' 局里赢了 '+wins(m.hourly[hour])+' 局。',394,1130)
    const topCard=(hour>15?m.hourly[hour]:shown).find(g=>g.h===67)||m.hourly[hour][0]
    portrait(topCard.h,1276,49,566,323,{skin:0})
    const gradient=c.createLinearGradient(0,0,W,0)
    ;['#542198','#9740BA','#DB146C','#F23827','#FF9507','#EC4317','#B9045A','#742195'].forEach((x,i,a)=>gradient.addColorStop(i/(a.length-1),x))
    const base=920,dx=W/24
    const level=i=>m.hourly[(i+24)%24].length/m.hourly[hour].length
    const height=400*up(.38,1.18)
    c.save();c.beginPath();c.rect(0,400,W*up(.35,1.92),535);c.clip()
    c.beginPath();c.moveTo(0,base);c.lineTo(0,base-level(0)*height)
    for(let i=0;i<24;i++){
      const y0=base-height*level(i),y1=base-height*level(i+1)
      const a=level(i+1)-level(i-1),b=level(i+2)-level(i)
      c.bezierCurveTo((i+.36)*dx,Math.min(base,y0-height*a/6),(i+.64)*dx,Math.min(base,y1+height*b/6),(i+1)*dx,y1)
    }
    c.lineTo(W,base);c.closePath();c.fillStyle=gradient;c.fill();c.restore()
    line(0,921,W,921,ink,3)
    for(let i=2;i<24;i+=3)if(i!==hour)words(pad(i)+':00',i*dx,971,30,ink,680,144,'center')
    const cx=dx*hour
    ph(1.57,()=>{
      line(cx,500,cx,920,ink,4);circle(cx,520,10,ink)
      words(pad(hour)+':00',cut(cx,89,1830),478,41,ink,900,220,'center')
    })
  }
  if(key==='bonds'){
    if(m.anchor&&m.anchor.c>1) {
      lead([Number(m.anchor.m.id.slice(5))+' 月的 ',[m.anchor.c+' 局，']],162,1240,115)
      lead([[most.name],' 全在。'],297,1286,116,.2)
    } else {
      lead([[most.name],'，'],162,1222,113)
      lead(['和你同队 ',[most.n+' 局。']],297,1222,115,.2)
    }
    sub('从 '+cnDay(most.all[0])+' 开始，你们同队 '+most.n+' 局，拿下 '+most.w+' 胜。',386,1300)
    portrait(h,1390,51,452,323,{skin:1,x:.53})
    const visible=m.friends.slice(0,5),x0=524,x1=1844,w=x1-x0
    const dx=w/m.played.length
    visible.forEach((f,i)=>{
      const y=456+i*93
      const main=i===0
      const color=['#153CC6','#BA411E','#197760','#852FA9','#C71269'][i]
      ph(.38+i*.1,()=>{
        if(f.fav)icon(assets['c'+f.fav.id],111,y+34,29)
        words(f.name,155,y+46,34,ink,730,249)
        words(f.n,493,y+47,37,color,900,72,'right')
      })
      rect(x0,y,w,67,shade,6)
      const progress=up(.42+i*.12,1.52)
      let from=-1
      for(let j=0;j<=m.played.length;j++) {
        const on=j<m.played.length&&m.played[j].ids.includes(f.id)
        if(on&&from<0)from=j
        if(!on&&from>=0){
          const length=Math.min(j,progress*m.played.length)-from
          if(length>0)rect(x0+from*dx,y,length*dx+.18,67,color,Math.min(3,dx*.32))
          from=-1
        }
      }
    })
    let n=0
    for(const month of m.months) {
      const w=month.n*dx
      const x=x0+n*dx
      if(w>58)words(Number(month.id.slice(-2))+' 月',x+w/2,962,29,ink,680,w,'center')
      if(n)line(x,454,x,907,bg,3)
      n+=month.n
    }
  }
  if(key==='together'){
    const a=most,b=focus,both=m.crossover.length
    lead(['和 ',[b.name],' 一起的 '+b.n+' 局，'],155,1760,105)
    lead([[both+' 局'],' 还有 '+a.name+'。'],282,1760,109,.18)
    const flow=(x1,x2,y1,y2,l,r,fill)=>{
      c.beginPath();c.moveTo(x1,y1);const d=(x2-x1)*.52
      c.bezierCurveTo(x1+d,y1,x2-d,y2,x2,y2)
      c.lineTo(x2,y2+r);c.bezierCurveTo(x2-d,y2+r,x1+d,y1+l,x1,y1+l)
      c.closePath();c.fillStyle=fill;c.fill()
    }
    const leftW=420,rightW=420,left=78,right=1842-rightW,top=370,bottom=862
    const h=bottom-top
    const cent=h*both/Math.max(a.n,b.n)
    const band=[h*a.n/Math.max(a.n,b.n),h*b.n/Math.max(a.n,b.n)]
    portrait(a.fav?.id||state.h,left,top,leftW,h,{x:.46,shadow:true})
    portrait(b.fav?.id||state.h,right,top,rightW,h,{x:.53,shadow:true})
    words(a.name,left+23,bottom-81,42,'#fff',800,leftW-46)
    words(b.name,right+23,bottom-81,42,'#fff',800,rightW-46)
    words(a.n+' 局',left+23,bottom-26,43,'#FFF5CC',850)
    words(b.n+' 局',right+23,bottom-26,43,'#FFF5CC',850)
    const x=left+leftW+21,r=right-21
    c.save();c.beginPath();c.rect(x,top,(r-x)*up(.35,1.15),h);c.clip()
    flow(x,r,top+(h-band[0])/2,top+(h-band[1])/2,band[0],band[1],shade)
    flow(x,r,top+(h-cent)/2,top+(h-cent)/2,cent,cent,accent)
    c.restore()
    if(cent>133){
      words(digits(both*up(.5,1.12)),960,643,148,bg,900,700,'center')
      ph(1.1,()=>words('三个人同队',960,718,43,bg,750,675,'center'),19)
    }
    ph(.65,()=>words('这 '+both+' 局里，你们赢下 '+wins(m.crossover)+' 局。',82,948,43,ink,680,1700))
  }
  if(key==='switch'){
    const a=focus.publicFav,b=focus.fav
    if(a.id!==b.id){
      lead([[focus.name],' 最常选'+title(a.id)+'。'],143,1752,100)
      lead(['跟你一起，第一名换成了',[title(b.id)+'。']],261,1770,105,.21)
    }else{
      lead([[focus.name],' 最常玩的英雄，'],143,1752,100)
      lead(['和你同队时也是',[title(b.id)+'。']],261,1770,104,.21)
    }
    const values=[a,b]
    for(const [i,v] of values.entries()){
      const x=82+896*i
      portrait(v.id,x,345,860,458,{skin:i,x:i?.54:.58,shadow:true})
      ph(.48+.18*i,()=>{
        words(title(v.id),x+35,753,66,'#fff9ee',900,625)
        words(v.n+' 局',x+817,754,57,'#fff9ee',870,213,'right')
        words(i?'与你同队的 '+focus.n+' 局':m.year+' 年公开的 '+focus.pub.length+' 局',x,897,45,ink,740,840)
      })
    }
  }
  if(key==='public'){
    const entries=m.publicRows.slice(0,8)
    const margin=entries.length>1?entries[0].pub.length-entries[1].pub.length:0
    lead(entries.length>1?['两位海斗常客，',[margin?'只差 '+margin+' 局。':'并列第一。']]:[[entries[0].name],' 的个人战绩。'],162,1330,110)
    sub(m.year+' 年，'+entries.length+' 位好友的公开海斗记录。',255,1200)
    portrait(h,1440,45,402,223,{skin:0})
    const rowH=Math.min(625/entries.length,107)
    const top=345
    for(const [i,v] of entries.entries()){
      const y=top+i*rowH
      const k=up(.29+i*.105,1.25)
      const dx=942*v.pub.length/entries[0].pub.length
      ph(.18+i*.085,()=>{
        icon(assets['c'+v.publicFav.id],111,y+27,26)
        words(v.name,155,y+42,39,ink,710,327)
        words(v.pub.length+' 局',1668,y+42,42,ink,880,190,'right')
        words(pct(wins(v.pub),v.pub.length),1840,y+42,39,accent,770,139,'right')
      })
      rect(516,y+7,dx*k,40,i<2?ink:accent,8)
    }
  }
  if(key==='medalTotal'){
    const info=m.medals
    portrait(h,1002,0,918,1080,{slant:148,skin:h===412?1:0,x:h===412 ? .52 : .55,y:.45})
    mixed(['队内最佳，',[info.personal>1?'又是你。':'是你。']],72,177,119,985,.01)
    ph(.18,()=>{
      const value=String(Math.round(info.personal*up(.17,1.15)))
      type(442,900,-.056)
      const width=Math.min(c.measureText(value).width,756)
      words(value,56,594,442,accent,900,756,'left',-.056)
      words('次',82+width,590,116,accent,900,146)
    },60)
    medalDots(73,686,895,5,32,10.7)
    ph(.96,()=>{
      circle(93,927,15,accent)
      circle(514,927,15,'#CAB3FF')
      words(info.personalWins+' 次 MVP',126,947,60,ink,780,338)
      words(info.personalLosses+' 次 SVP',547,947,60,ink,780,360)
      if(m.aggregate&&info.checked<m.played.length)words(info.source+' 已核对 '+info.checked+' / '+m.played.length+' 局',82,1027,30,ink,650,880)
    },27)
  }
  if(key==='teamStats'||key==='nuisance'){
    const small=key==='nuisance',rows=small?m.niche:m.medalRows
    const noMedals=small&&!rows.some(row=>row.checked)
    const xs=noMedals?[515,659,803,947,1092,1253,1415,1588,1764]:
      small?[482,599,716,833,947,1073,1198,1318,1441,1599,1765]:[543,693,835,996,1160,1351,1544,1757]
    const fields=small?['小火龙','寒冰','卡莎','提莫','合计','选用率','胜场','胜率','KDA','胜方 MVP','败方 SVP']:
      ['同队','胜场','负场','胜率','KDA','胜方 MVP','败方 SVP','合计']
    const emph=small?(max(rows,'n')):max(rows,'crowned')
    if(small){
      lead(['谁最爱玩',[ '「瘤子英雄」'],'？'],138,1748,101)
      sub(rows[0].person.name+' 占比最高，'+rows[0].percentage+'。'+emph.person.name+' 选得最多，'+emph.n+' 局。',220,1708,.18)
    } else {
      const awards=m.medals
      if(awards.total){
        lead([rows.length+' 人同队，共拿下 ',[awards.total+' 次'],' MVP / SVP。'],137,1754,104)
        sub(awards.personal?'你拿下 '+awards.personalWins+' 次 MVP、'+awards.personalLosses+' 次 SVP，合计 '+awards.personal+' 次，其中 '+awards.own+' 次与好友同队。':
          '胜方 MVP '+awards.win+' 次，败方 SVP '+awards.loss+' 次。',225,1747,.16)
      }else{
        lead(['同队战绩，',['一张表看完。']],137,1730,108)
        sub('和'+m.friends.length+' 位'+tagged+'同队的 '+m.shared.length+' 局，你们一起赢了 '+wins(m.shared)+' 局。',226,1706,.16)
      }
    }
    const baseline=small?364:331
    words('成员',85,baseline,36,ink,740,327)
    fields.slice(0,xs.length).forEach((field,i)=>{
      if(small&&i<4)icon(assets['c'+m.nuisance[i]],xs[i],baseline-72,30)
      words(field,xs[i],baseline,32,ink,690,small?(i>8?155:110):i>4?159:129,'center')
    })
    const biggest=small?m.nuisance.map((_,i)=>Math.max(...rows.map(v=>v.counts[i]))):[]
    const ht=Math.min(125,(931-baseline-18)/rows.length)
    rows.forEach((v,i)=>{
      const y=baseline+20+i*ht
      const cols=small?[...v.counts,v.n,v.percentage,v.n&&v.w!=null?v.w:'—',v.winRate,v.kda,v.mobileGood,v.mobileBad]:[v.n,v.w,v.loss,v.winRate,v.kda,v.mobileGood,v.mobileBad,v.totalLabel]
      ph(.28+i*.09,()=>{
       if(v===rows[0])rect(66,y,1785,ht,small?'#FFDABD':'#55349D',10)
       else line(80,y,1840,y,ink+'37',1.5)
       words(v.person.name,85,y+ht*.688,37,ink,720,small?335:365)
       cols.slice(0,xs.length).forEach((number,k)=>{
         const focus=String(number).includes('≥')||(small?(k<4&&number>0&&biggest[k]===number||k===5||k===4&&v===emph):k===7)
         words(number,xs[k],y+ht*.70,small?36:39,focus?accent:v.n?ink:ink+'a1',focus?900:690,small?108:131,'center')
       })
      },20)
    })
    const note=noMedals?'按选用率排序。胜场、胜率和 KDA 只统计这四位英雄。':m.table.some(v=>v.checked)?
      m.aggregate?m.medals.source+' · 仅统计本组的这四位英雄。≥ 表示已确认的最低次数。':m.medals.source+' 已核对 '+m.medals.checked+' / '+m.played.length+' 局。'+(small?'勋章只计这四位英雄。':'表内只统计同队局。')+' ≥ 表示已确认的最低次数。':'尚未核实 MVP 和 SVP。'
    words(note,83,1007,32,ink,650,1714)
  }
  if(key==='heroSea'){
    const top=m.sea[0]
    lead(['谁的',[ '英雄海' ],'最深？'],155,970,114)
    sub((m.aggregate?'本组中，':'同队时，')+m.seaLeader+'用过 '+top.total+' 位英雄。',249,947,.18)
    const ht=Math.min(145,650/m.sea.length)
    const tableOffset=Math.max(0,Math.min(124,(650-m.sea.length*ht)/2))
    const xs=[82,515,686,836]
    ;[m.circle?'成员':'同队成员','用过','赢过','最常选'].forEach((label,k)=>{
      words(label,xs[k],343+tableOffset,35,ink,690,k===0?354:153,k?'center':'left')
    })
    m.sea.forEach((entry,i)=>{
      const sy=364+tableOffset+i*ht
      const fav=entry.person.fav
      ph(.24+i*.084,()=>{
        if(i===0)rect(65,sy,920,ht,shade,11)
        else line(80,sy,968,sy,ink+'35',1.6)
        const y=sy+ht*.695
        words(entry.person.name,83,y,39,ink,710,344)
        words(entry.total,515,y,43,i===0?accent:ink,900,114,'center')
        words(entry.won,686,y,43,entry.won===m.mostWins.won?'#FFDC7E':ink,900,122,'center')
        icon(assets['c'+fav.id],782,sy+ht*.49,Math.min(26,ht*.38))
        words(title(fav.id),825,y,34,ink,680,142)
      },18)
    })
    const left=1044,w=795
    ph(.14,()=>{
      tally(top.total,left-4,381,362,accent,596,.16,1.22)
      words('位英雄',1834,378,61,accent,880,189,'right')
    })
    mosaic(top.person.mains,left,456,w,386)
    ph(.77,()=>words(m.seaWinText,left,952,47,'#FFDC7E',780,w),22)
  }
  if(key==='picks'){
    const rows=state.rows
    const head=rows[0], best=rows.reduce((a,b)=>a.fav.n>=b.fav.n?a:b)
    if(!state.page){
      lead(['你的本命是',[title(head.fav.id)],'，他们呢？'],151,1762,116)
      sub(m.circle?'这一年，大家最常选的英雄。':'和好友同队时，每个人最常选的英雄。',237,1700,.27)
    }else{
      lead([[best.name],' 最常选',[title(best.fav.id)+'。']],151,1770,107)
      sub(m.circle?'这些英雄，谁用得最顺手？':m.aggregate?'在这组开黑记录里，他们用这些英雄赢了多少局？':'和你同队时，他们用这些英雄赢了多少局？',237,1697,.27)
    }
    rows.forEach((p,i)=>{
      const columns=rows.length===4?2:3
      const dy=i<columns?0:352, run=rows.length<=columns?rows.length:i<columns?columns:rows.length-columns
      const dx=1776/run
      const x=82+i%columns*dx,y=296+dy,wide=dx-20
      const cardHeight=rows.length<=columns?606:328
      portrait(p.fav.id,x,y,wide,cardHeight,{x:.55,skin:i%2,r:18,shadow:true})
      c.save()
      const veil=c.createLinearGradient(0,y,0,y+cardHeight)
      veil.addColorStop(0,'#0B0923aa');veil.addColorStop(.33,'#0B092300');veil.addColorStop(.56,'#0B09232b');veil.addColorStop(1,'#0B0923b7')
      rect(x,y,wide,cardHeight,veil,18)
      const color='#fffdf7'
      ph(.32+i*.135,()=>{
        words(p.name,x+25,y+53,37,color,680,wide-55)
        words(title(p.fav.id),x+24,y+cardHeight-89,55,color,900,wide-50)
        words(p.fav.w==null?'出场 '+p.fav.n+' 局':p.fav.n+' 局   '+p.fav.w+' 胜',x+25,y+cardHeight-30,36,color,700,wide*.57)
        words(pct(p.fav.w,p.fav.n),x+wide-22,y+cardHeight-29,49,'#FFF48B',900,wide*.36,'right')
      },21)
      c.restore()
    })
  }
  if(key==='run'){
    const run=m.run
    const sameDay=day(run[0])===day(run.at(-1))
    const note=sameDay?cnDay(run[0])+'，从 '+clock(run[0])+' 到 '+clock(run.at(-1))+'。':cnDay(run[0])+' 到 '+cnDay(run.at(-1))+'。'
    lead([sameDay?'一天打出 ':'最长一波 ',[run.length+' 连胜。']],165,1190,116)
    sub(note,265,1270)
    const joining=m.runSeats.find(q=>!q.cells[0]&&q.cells.at(-1))
    if(joining)sub(joining.player.name+' 从第 '+(joining.cells.indexOf(true)+1)+' 局加入。',343,1204,.92)
    else if(m.runSeats.length)sub('这波连胜里，'+m.runSeats[0].player.name+' 陪你打了 '+m.runSeats[0].cells.filter(Boolean).length+' 局。',343,1220,.9)
    portrait(h,1322,50,521,298,{skin:0})
    const lanes=[{player:m.owner,cells:run.map(()=>true)},...m.runSeats.slice(0,4)]
    const x0=490,w=1340/run.length
    for(const [i,q] of lanes.entries()){
      const y=474+i*91
      words(q.player.name,82,y+42,40,ink,700,379)
      for(const [j,ok]of q.cells.entries()){
        const x=x0+j*w
        rect(x,y,Math.max(w-5,2),60,shade,9)
        if(ok) {
          const mvp=m.medals.checked?m.medalAt(run[j],q.player)==='win':run[j].honors?.get(q.player.id)?.mvp
          const f=up(.43+j*(3.8/run.length)+.047*i,.52)
          rect(x,y,Math.max(w-5,2)*f,60,mvp?'#F5FE62':i===0?'#fff9df':accent,9)
          if(i===0&&w>=88&&f>.9)words(j+1,x+w/2-2,y+43,35,bg,900,w-12,'center')
        }
      }
    }
    if(run.some(g=>g.honors)){
      rect(490,409,30,24,'#F5FE62',4)
      words(m.medals.checked?m.medals.source+' 胜方 MVP':'手记评分队内第一',535,431,30,ink,700,352)
    }
    for(const [i,g] of run.entries()) {
      if(w>72||i===0||i===run.length-1)words(sameDay?clock(g):day(g).slice(5),x0+(i+.5)*w,963,29,ink,690,Math.max(68,w-9),'center')
    }
  }

  if(key==='augments'){
    const best=m.augments[0],others=m.augments.slice(0,5)
    lead([m.augments.length+' 种海克斯，最常选的是'],151,1760,102)
    lead([[m.augName(best.id)+'。']],279,1690,116,.18)
    sub('拿到它的 '+best.n+' 局里，你赢了 '+best.w+' 局。',375)
    const w=1747/others.length
    for(const [i,v]of others.entries()){
      const x=84+i*w,imax=Math.ceil(11*v.n/best.n),step=22
      for(let j=0;j<imax;j++){
        const k=spring(.47+i*.13+j*.068,.61)
        const y=834-j*step
        if(k<=0)continue
        rect(x,y+18*(1-k),w-28,k*18,i===0?accent:'#408772',6)
      }
      const top=814-step*(imax-1)
      ph(.85+i*.15,()=>{
        words(v.n+' 次',x+(w-28)/2,top,55,i===0?accent:ink,900,w-44,'center')
        const image=assets['a'+v.id]
        if(image) {
          const side=Math.min(96,w*.33)
          c.save();c.beginPath();c.roundRect(x+(w-28-side)/2,top-170,side,side,side*.2);c.clip()
          rect(x+(w-28-side)/2,top-170,side,side,'#101527')
          crop(image,x+(w-28-side)/2,top-170,side,side)
          c.restore()
        }
      },20)
      words(m.augName(v.id),x+(w-28)/2,918,35,ink,710,w-32,'center')
    }
  }
  if(key==='pair'){
    const q=m.peakPair, total=sum(q.rows,'sec')
    lead([cnDay(q.a.items[0])+' 和 '+Number(q.b.id.slice(-2))+' 日，'],158,940,92)
    lead(['两天 ',[q.n+' 局。']],320,914,128,.19)
    sub('你用过 '+new Set(q.rows.map(g=>g.h)).size+' 位英雄，赢了 '+wins(q.rows)+' 局。',418,875)
    portrait(h,80,493,818,422,{skin:0,x:.56})
    const cx=1398,cy=533
    const radii=[312,412]
    for(const [i,d]of [q.a,q.b].entries()){
      const r=radii[i],sumTime=sum(d.items,'sec')
      let angle=-Math.PI/2
      const speed=slow(.36+i*.25,2.1)
      for(const g of d.items){
        const step=2*Math.PI*g.sec/sumTime
        const stop=Math.min(angle+step-.004,speed*2*Math.PI-Math.PI/2)
        if(stop>angle) {
          c.beginPath();c.arc(cx,cy,r,angle,stop);c.lineWidth=95
          c.strokeStyle=i?g.w?accent:'#EB6FAA':g.w?ink:'#90416B';c.stroke()
        }
        angle+=step
      }
    }
    ph(.5,()=>{
      words(Math.floor(total/3600)+' 小时',cx,cy-23,80,ink,900,449,'center')
      words(Math.floor(total%3600/60)+' 分钟',cx,cy+74,80,ink,900,449,'center')
    })
    words(Number(q.a.id.slice(-2))+' 日   '+q.a.n+' 局       '+Number(q.b.id.slice(-2))+' 日   '+q.b.n+' 局',cx,cy+151,30,ink,680,466,'center')
  }
  if(key==='pentas'){
    const hot=m.fireworks
    const shots=hot.items.slice(0,4)
    lead([cnDay(hot.items[0])+'，一天 ',[sum(hot.items,'penta')+' 次五杀。']],154,1742,118)
    const players=new Set(hot.items.map(g=>g.player.id))
    sub(players.size===shots.length&&shots.length>1?('来自 '+players.size+' 个人，'+new Set(shots.map(g=>g.h)).size+' 位英雄。'):('这些五杀，来自 '+shots.map(g=>title(g.h)).join('、')+'。'),251)
    const w=1768/shots.length
    for(const [i,g] of shots.entries()) {
      const x=83+i*w
      portrait(g.h,x,329,w-21,487,{skin:i%2,x:.53,shadow:true})
      ph(.48+i*.6,()=>{
        words(clock(g),x+30,704,84,'#fff',900,w-80)
        words(title(g.h),x+31,774,42,'#fff',730,w-76)
        words(g.player.name,x,897,46,ink,800,w-22)
        words(g.k+' / '+g.d+' / '+g.a,x,956,38,accent,740,w-22)
      })
    }
  }
  if(key==='peak'){
    const rec=max(m.played,'dmg')
    const ally=max(rec.team.filter(x=>x.i>0&&m.byId(x.i)),'a')
    const target=Math.ceil(rec.dmg/10000)*10000
    const diff=target-rec.dmg
    if(diff>0&&diff<2000){
      lead(['只差 ',[digits(diff)+' 点，']],170,1040,125)
      lead(['就到 ',[target/10000+' 万。']],328,1030,131,.16)
    } else {
      lead([title(h)+'，'],166,1050,130)
      lead([['伤害拉满。']],326,1050,126,.18)
    }
    portrait(h,1016,0,904,1080,{slant:165,skin:1,x:.55})
    ph(.46,()=>words(cnDay(rec)+'   /   '+title(h),84,468,50,ink,700,866))
    tally(rec.dmg,66,717,218,ink,947,.52,1.85)
    words('单局对英雄伤害',86,805,51,ink,710,840)
    if(ally)ph(1.1,()=>words('同一局，'+m.byId(ally.i).name+'的'+title(ally.h)+'拿了 '+ally.a+' 次助攻。',85,938,38,ink,680,940))
  }
  if(key==='party'){
    const n=m.awards.length
    const gap=Math.min(151,1652/n)
    const x0=(W-(n-1)*gap)/2
    mixed(['现在，'],85,258,155,1700,0)
    mixed([['轮到你们领奖了。']],85,474,176,1740,.18)
    for(const [i,a]of m.awards.entries()){
      const r=gap*.423*spring(.52+i*.087,.79)
      if(r>0)icon(assets['c'+a.h],x0+i*gap,735,r)
    }
  }
  if(key==='award'){
    const a=state.award
    const color=accent
    portrait(a.h,955,0,965,H,{slant:174,skin:state.idx%2,x:.545})
    ph(.02,()=>words(a.p.name,76,198,81,ink,760,962))
    mixed([[a.title]],70,408,167,955,.14)
    ph(.39,()=>words(a.quote,81,538,45,ink,690,927))
    const k=up(.22,1.26)
    words(Math.round(a.points*k),64,891,353,ink,900,718)
    type(353,900)
    const sw=c.measureText(String(Math.round(a.points*k))).width
    words('分',Math.min(817,sw+98),883,88,ink,850)
    const slots=20
    for(let i=0;i<slots;i++) {
      rect(83+i*40,949,34,20,shade,4)
      rect(83+i*40,949,34*cut((a.points*k/5)-i),20,color,4)
    }
  }
  if(key==='results'){
    lead(['今夜的',[ '全员结算。' ]],161,1752,116)
    const cutAt=Math.ceil(m.awards.length/2)
    const lines=Math.min(155,740/cutAt)
    m.awards.forEach((a,j)=>{
      const row=j%cutAt, x=j<cutAt?81:1004, y=291+row*lines
      ph(.18+row*.135+(j>=cutAt ? .27 : 0),()=>{
        line(x,y-45,x+831,y-45,'#ffffff42',2)
        icon(assets['c'+a.h],x+43,y+12,39)
        words(a.p.name,x+104,y+24,38,ink,690,317)
        words(a.title,x+449,y+27,44,'#E0F96E',900,250)
        words(a.points,x+826,y+32,59,ink,900,119,'right')
      },31)
    })
    if(m.awards.length%2)ph(1.32,()=>{
      const x=1004,y=291+(cutAt-1)*lines
      line(x,y-45,x+831,y-45,'#ffffff42',2)
      words('这一局，谁都不能少。',x+825,y+37,55,accent,900,824,'right')
    })
  }
  if(key==='finale'){
    const top=m.ownPrize||m.awards[0]
    const topHero=m.popular[0]
    const count=shown.length
    const others=m.friends.length
    const doc='海斗手记'
    lead([m.friends.length?'下次，还在桥上见。':'下一局，桥上见。'],113,1709,85,.02)
    const x=78,y=160,w=1764
    rect(x,y,w,789,'#F6F2EA',26)
    words(doc,112,233,50,'#121318',900)
    words(m.owner.name+'   /   '+m.year,1800,230,35,'#29273D',680,1170,'right')
    const tile=(x,y,w,h,color)=>rect(x,y,w,h,color,19)
    tile(104,264,820,653,'#11131C')
    portrait(topHero.id,104,264,820,475,{r:19,shadow:true,x:.55})
    rect(104,720,820,31,'#11131C')
    words(top?.title||'雪桥常客',135,677,85,'#f6f3ed',900,738)
    words('本命英雄    '+title(topHero.id)+'    /    '+topHero.n+' 局    '+pct(topHero.w,topHero.n),140,786,35,'#FCFAFF',690,746)
    const gap=748/Math.min(m.calendar.length,110)
    const series=m.calendar.length<=110?m.calendar:Array.from({length:110},(_,i)=>({n:sum(m.calendar.slice(Math.floor(i*m.calendar.length/110),Math.floor((i+1)*m.calendar.length/110)),'n')}))
    const maxValue=Math.max(...series.map(d=>d.n),1)
    series.forEach((v,i)=>{
      const value=Math.max(3,v.n/maxValue*78)
      rect(142+i*gap,889-value,gap*.72,value,v.n?'#FF986A':'#686270',1)
    })
    tile(938,264,452,192,'#153CC6');tile(1403,264,413,192,'#FFB8DA')
    words(m.played.length,968,376,104,'#fff',900,360)
    words('海斗局数',970,423,34,'#fff',680)
    words(wins(m.played),1430,376,104,'#310E23',900,335)
    words('胜利',1434,423,34,'#310E23',680)
    tile(938,469,878,183,'#DDFB4B')
    words(pad(m.peakHour)+':00',968,571,100,'#1D1A10',900,344)
    words('最常开局的时间',970,620,31,'#1D1A10',690)
    m.hourly.forEach((v,i)=>{
      const h=4+120*v.length/m.hourly[m.peakHour].length
      rect(1336+18.6*i,625-h,14,h,'#252008',3)
    })
    tile(938,665,390,125,'#B81D0C');tile(1342,665,474,125,'#CDF4E4')
    words(m.owner.scored?m.owner.mains.length:others?count:m.days.length,965,754,73,'#fff',900,175)
    words(m.owner.scored?'同队英雄':others?'局同队':'个活跃日',1145,748,34,'#fff',720,166)
    words(m.run.length,1367,755,75,'#0C3327',900,210)
    words('最长连胜',1601,749,37,'#0C3327',710,201)
    tile(938,803,878,114,'#F9E3C7')
    words(spanText,966,875,33,'#39271A',690,517)
    words(others?others+' 位'+tagged:m.popular.length+' 位英雄',1785,877,41,'#39271A',900,272,'right')
  }
}
if(typeof module!=='undefined')module.exports=drawRecap
