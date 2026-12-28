// Portrait layouts are composed at their actual aspect ratio, including saved cards.
// A single column replaces the desktop chart grid. Art is cropped around the action.
function drawPortrait(c,m,assets,index,t,H,kit){
 const {rect,line,circle,words,mixed,type,ph,up,spring,slow,cut,reflected,portrait,crop,icon,startPic,mosaic,medalDots,
  bg,ink,accent,shade,h,key,state,spanText,most,focus,tagged,shown,digits,pad}=kit
 const {cnDay,day,clock,wins,max,sum,pct,heroes}=m
 const f=H/1920, small=Math.min(1,f)
 const W=1080, L=55,R=1025
 const y=v=>v*f
 const head=(parts,at,sz=122,wait=.02,width=971)=>mixed(parts,49,y(at),sz*small,width,wait)
 const txt=(s,x,at,size=46,fill=ink,weight=700,width=966,align='left')=>words(s,x,y(at),size*small,fill,weight,width,align)
 const sub=(s,at,sz=47,wait=.5)=>ph(wait,()=>txt(s,L,at,sz,ink,640),26)
 const rule=(at,x=L,x2=R)=>line(x,y(at),x2,y(at),ink+'36',2)
 const picture=(id,x,at,w,ht,skin=0,fx=.54,fy=.43,r=21,shadow=false)=>portrait(id,x,y(at),w,y(ht),{skin,x:fx,y:fy,r,shadow})
 const avatar=(id,x,at,r=46)=>icon(assets['c'+id],x,y(at),r*small)
 const rowW=970
 function edgePicture(id,top,bottom,angle,skin,fx=.5,fy=.45,dark=false) {
   const raised=angle>0
   const span=Math.abs(angle)
   const im=startPic(id,skin)
   c.save()
   c.beginPath()
   c.moveTo(0,y(top+(raised?span:0)));c.lineTo(W,y(top+(raised?0:span)))
   c.lineTo(W,y(bottom-(raised?span:0)));c.lineTo(0,y(bottom-(raised?0:span)));c.closePath();c.clip()
   crop(im,0,y(top),W,y(bottom-top),fx,fy)
   if(dark){
     const alpha=c.createLinearGradient(0,y(bottom-425),0,y(bottom))
     alpha.addColorStop(0,'#0c091d00');alpha.addColorStop(.7,'#0c091dcf');alpha.addColorStop(1,'#0c091df2')
     rect(0,y(bottom-425),W,y(432),alpha)
   }
   c.restore()
 }
 rect(0,0,W,H,bg)
 if(key==='cover'){
   head([m.mixedModes?(m.friends.length?'我们的对局':'你的对局'):m.friends.length?'我们的海斗':'你的海斗'],216,177,-.24)
   head(['年度回顾。'],414,179,-.13)
   sub(m.owner.name+(m.aggregate&&m.friends.length===1?' 和 '+m.friends[0].name:m.friends.length?' 和 '+m.friends.length+' 位'+tagged:''),532,53,.15)
   edgePicture(h,604,1250,71,0,.54,.4)
   rect(0,y(1610),1080,H-y(1610),shade)
   rect(0,y(1606),1080,5,accent)
   reflected(String(m.year),51,y(1606),978,y(330))
   ph(.72,()=>{
     txt(spanText,R,1752,42,ink,700,963,'right')
     txt(m.played.length+(m.mixedModes?' 局比赛，':' 局海斗，')+wins(m.played)+' 场胜利。',R,1850,64,ink,900,955,'right')
   })
 }
 if(key==='dates'){
   const g=m.gap
   if(g&&g.days>=7){
     head([cnDay(g.before.items[0])+'，'],192,126,-.08)
     head(['打完 ',[g.before.n+' 局。']],355,143,.12)
     head(['下一局，隔了 ',[g.days+' 天。']],508,112,.23)
     sub(cnDay(g.after.items[0])+'，你用'+heroes(g.after.items[0].h)+'回到雪桥。',608,44)
   }else{
     head(['你的第一局，'],238,139)
     head(['选了',[heroes(h)+'。']],419,137,.16)
     sub(cnDay(m.first)+'，'+m.first.k+' / '+m.first.d+' / '+m.first.a+'。',567)
   }
   picture(h,L,685,rowW,521,0,.57)
   const dx=W/m.calendar.length,base=y(1754)
   for(const [i,d]of m.calendar.entries()) {
     const k=spring(.46+i/m.calendar.length*1.73,.77)
     const ht=y(431*d.n/m.peakDay.n)*k
     rect(i*dx,base-ht,Math.max(1,dx*.73),ht,d===m.peakDay?accent:ink)
   }
   line(0,base,W,base,ink,4)
   ph(1.31,()=>txt('最多 '+m.peakDay.n+' 局',R,1294,39,accent,900,620,'right'))
   txt(cnDay(m.first),L,1841,38,ink,690)
   txt(cnDay(m.last),R,1841,38,ink,690,501,'right')
 }
 if(key==='months'){
   const counts=m.months.map(v=>v.items.filter(g=>g.ids.length===4).length)
   const peak=Math.max(...counts),month=peak?m.months[counts.indexOf(peak)]:max(m.months,'n')
   head([Number(month.id.slice(-2))+' 月，'],182,137)
   head(peak?[[peak+' 次'],'五人到齐。']:[[month.n+' 局，'],'最忙。'],351,133,.16)
   sub('这个月打了 '+month.n+' 局，拿下 '+month.w+' 胜。',472)
   picture(h,L,567,rowW,386,0,.54,.40)
   const colors=m.shared.length?['#73748D','#4C86F1','#F2EDE1','#B096FD','#F38B59']:['#729CFF','#FF8D54']
   const tags=m.shared.length?['未同队','两人','三人','四人','五人']:['负','胜']
   tags.forEach((s,i)=>{rect(L+i*193,y(1042),31,31,colors[i],6);txt(s,L+i*193+43,1073,35,ink,680,141)})
   const dx=980/m.months.length,maximum=max(m.months,'n').n
   m.months.forEach((v,i)=>{
     let baseline=y(1763)
     for(const [k,col]of colors.entries()){
       const n=v.items.filter(g=>(m.shared.length?g.ids.length:+g.w)===k).length
       const ht=y(556*n/maximum)*up(.55+i*.14+.055*k,1.12)
       if(!n)continue
       baseline-=ht;rect(L+dx*i,baseline,dx-10,Math.max(0,ht-5),col,9)
       if(ht>55)words(n,L+dx*(i+.5)-5,baseline+ht*.5+10,34,'#100D23',900,dx-17,'center')
     }
     ph(.7+i*.12,()=>words(v.n,L+dx*(i+.5)-5,baseline-20,43,ink,900,dx-17,'center'))
     txt(Number(v.id.slice(-2))+' 月',L+dx*(i+.5)-5,1847,37,ink,700,dx-13,'center')
   })
 }
 if(key==='dots'){
   head([m.played.length+' 局海斗，'],202,133)
   head([[shown.length+' 局'],'都有熟人。'],367,142,.19)
   sub('和'+tagged+'一起赢下 '+wins(shown)+' 场。',490,52)
   const hero=m.friends[2]?.fav?.id||h
   picture(hero,L,561,rowW,337,0,.55,.42)
   const cols=Math.max(1,Math.ceil(Math.sqrt(m.dots.length)))
   const rows=Math.ceil(m.dots.length/cols)
   const dx=Math.min(974/cols,86),dy=Math.min(y(780)/rows,91)
   for(const [i,g]of m.dots.entries()) {
     const k=spring(.43+i/m.dots.length*1.7,.51)
     const r=.39*Math.min(dx,dy)*k
     const x=(W-dx*cols)/2+(i%cols+.5)*dx,cy=y(981)+(Math.floor(i/cols)+.5)*dy
     circle(x,cy,r,g.buddy?accent:'#fff694')
     if(!g.buddy)circle(x,cy,r*.6,bg)
   }
   circle(77,y(1830),16,accent)
   txt(tagged+'同队',113,1843,37)
   circle(456,y(1830),16,'#fff694');circle(456,y(1830),10,bg)
   txt('其他对局',490,1843,37)
 }
 if(key==='heroPick'){
   const p=m.popular[0]
   head([m.played.length+' 局，你用过'],216,143)
   head([[m.popular.length+' 位英雄。']],402,165,.17)
   sub('最常选'+heroes(p.id)+'，'+p.n+' 局 '+p.w+' 胜。',533,55)
   const cols=Math.max(3,Math.ceil(Math.sqrt(m.popular.length*.76)))
   const rows=Math.ceil(m.popular.length/cols)
   const dx=Math.min(984/cols,166),dy=Math.min(y(1225)/rows,181)
   const radius=Math.min(dx,dy)*.432
   m.popular.forEach((v,i)=>{
     const x=(W-dx*cols)/2+(i%cols+.5)*dx
     const cy=y(615)+(Math.floor(i/cols)+.5)*dy
     const r=radius*spring(.22+i/m.popular.length*2.16,.57)
     if(i===0&&r>0)circle(x,cy,r+5,accent)
     icon(assets['c'+v.id],x,cy,r)
   })
 }
 if(key==='hours'){
   const hour=m.peakHour,prev=(hour+23)%24
   const n=m.hourly[hour].length+m.hourly[prev].length
   head([[pad(prev)+':00'],' 到 ',[pad((hour+1)%24)+':00，']],190,121)
   head([(m.friends.length?'你们':'你')+'开了 ',[n+' 局。']],347,134,.15)
   sub(hour+' 点最热闹，'+m.hourly[hour].length+' 局 '+wins(m.hourly[hour])+' 胜。',469,50)
   edgePicture((m.hourly[hour].find(g=>g.h===67)||m.hourly[hour][0]).h,545,1122,-72,0,.54,.45)
   const bottom=y(1746),dx=45
   const gradient=c.createLinearGradient(0,0,W,0)
   ;['#542198','#9944B0','#D9136A','#F23827','#FF9206','#EC4317','#B9045A','#742195'].forEach((z,i,a)=>gradient.addColorStop(i/(a.length-1),z))
   const level=i=>m.hourly[(i+24)%24].length/m.hourly[hour].length
   const height=y(475)*up(.28,1.4)
   c.save();c.beginPath();c.rect(0,y(1120),W*up(.26,1.8),y(656));c.clip()
   c.beginPath();c.moveTo(0,bottom);c.lineTo(0,bottom-level(0)*height)
   for(let i=0;i<24;i++) {
     const y1=bottom-height*level(i),y2=bottom-height*level(i+1)
     c.bezierCurveTo((i+.36)*dx,Math.min(bottom,y1-height*(level(i+1)-level(i-1))/6),(i+.64)*dx,Math.min(bottom,y2+height*(level(i+2)-level(i))/6),(i+1)*dx,y2)
   }
   c.lineTo(W,bottom);c.closePath();c.fillStyle=gradient;c.fill();c.restore()
   line(0,bottom,W,bottom,ink,3)
   for(let i=2;i<=22;i+=4)txt(pad(i),dx*i,1836,39,ink,690,126,'center')
   ph(1.27,()=>{line(hour*dx,y(1230),hour*dx,bottom,ink,4);txt(pad(hour)+':00',cut(hour*dx,130,951),1199,48,ink,900,210,'center')})
 }
 if(key==='bonds'){
   if(m.anchor&&m.anchor.c>1){
     head([Number(m.anchor.m.id.slice(5))+' 月的 ',[m.anchor.c+' 局，']],182,131)
     head([[most.name],' 全在。'],328,112,.18)
   }else{
     head([[most.name]+'，'],190,117)
     head(['同队 ',[most.n+' 局。']],352,142,.19)
   }
   sub('从 '+cnDay(most.all[0])+' 起，你们一起赢了 '+most.w+' 局。',461,43)
   picture(h,L,540,rowW,426,1,.48,.42)
   const dx=970/m.played.length,colors=['#153CC6','#BD451D','#078054','#7538B5','#C31062']
   for(const [i,p]of m.friends.slice(0,5).entries()){
    const y0=1044+i*155
    txt(p.name,L,y0,39,ink,700,735)
    txt(p.n+' 局',R,y0,41,colors[i],800,222,'right')
    rect(L,y(y0+23),970,y(58),shade,7)
    for(const [j,g]of m.played.entries())if(g.ids.includes(p.id)&&j<=m.played.length*up(.48+i*.13,1.5))
      rect(L+j*dx,y(y0+23),dx+.5,y(58),colors[i])
   }
   txt(cnDay(m.first),L,1837,37)
   txt(cnDay(m.last),R,1837,37,ink,680,435,'right')
 }
 if(key==='together'){
   head(['你们三个，'],199,143)
   head(['一起打了 ',[m.crossover.length+' 局。']],355,135,.16)
   sub('其中 '+wins(m.crossover)+' 局，你们赢了。',481,53)
   const order=[most,m.owner,focus]
   for(const [i,v]of order.entries()){
     const at=572+i*424
     const heroId=v.fav?.id||h
     const left=58+(i===1?60:0)
     picture(heroId,left,at,903,394,i===0?1:0,.53,.4,22,true)
     ph(.26+.22*i,()=>{
       txt(v.name,left+34,at+342,57,'#fff',900,677)
       avatar(heroId,left+813,at+305,55)
     })
   }
 }
 if(key==='switch'){
   const one=focus.publicFav,two=focus.fav
   head([[focus.name]],189,114)
   head(['和你一起时，'],345,132,.12)
   head([one.id===two.id?'还是爱玩':'最常用',[heroes(two.id)+'。']],499,128,.23)
   for(const [i,hero] of [one,two].entries()){
    const at=581+i*650
    picture(hero.id,L,at,970,516,i,.5,.39,21,true)
    ph(.4+.33*i,()=>{
      txt(heroes(hero.id),L+30,at+452,80,'#fff',900,629)
      txt(hero.n+' 局',R-31,at+450,66,'#fff',900,255,'right')
      txt(i?'与你同队的 '+focus.n+' 局':m.year+' 年公开的 '+focus.pub.length+' 局',L,at+594,43,ink,690)
    })
   }
 }

 if(key==='public'){
   const people=m.publicRows.slice(0,8),diff=people.length>1?people[0].pub.length-people[1].pub.length:0
   head([people.length>1?'打得最多的两位，':'个人公开战绩'],174,111)
   head([people.length>1?(diff?'只差 ':'正好打了 '):'一共 ',[diff?diff+' 局。':people[0].pub.length+' 局。']],341,145,.16)
   sub(m.year+' 年，'+people.length+' 位好友公开的海斗。',453,48)
   const delta=Math.min(223,1325/people.length)
   for(const [i,v]of people.entries()){
    const top=584+i*delta
    ph(.16+i*.098,()=>{
      avatar(v.publicFav.id,107,top+22,50)
      txt(v.name,189,top+6,44,ink,700,459)
      txt(v.pub.length+' 局',827,top+6,44,ink,880,196,'right')
      txt(pct(wins(v.pub),v.pub.length),R,top+6,42,accent,770,175,'right')
      rect(189,y(top+43),836,y(33),shade,7)
      rect(189,y(top+43),836*up(.32+i*.12,1.3)*v.pub.length/people[0].pub.length,y(33),i<2?ink:accent,7)
    },29)
   }
 }
 if(key==='medalTotal'){
   const info=m.medals
   head(['队内最佳，'],196,156)
   head([[info.personal>1?'又是你。':'是你。']],380,165,.14)
   edgePicture(h,446,1062,62,h===412?1:0,.55,.44)
   ph(.15,()=>{
     const value=String(Math.round(info.personal*up(.17,1.16)))
     type(435*small,900,-.056)
     const width=Math.min(c.measureText(value).width,761)
     words(value,31,y(1432),435*small,accent,900,761,'left',-.056)
     txt('次',65+width,1424,124,accent,900,167)
   },60)
   medalDots(43,y(1502),988,5,32,12*small,f)
   ph(.89,()=>{
     circle(77,y(1780),17*small,accent)
     circle(572,y(1780),17*small,'#CAB3FF')
     txt(info.personalWins+' 次 MVP',113,1806,64,ink,800,370)
     txt(info.personalLosses+' 次 SVP',609,1806,64,ink,800,368)
     if(m.aggregate&&info.checked<m.played.length)txt(info.source+' 已核对 '+info.checked+' / '+m.played.length+' 局',L,1883,31,ink,660)
   },31)
 }
 if(key==='teamStats'||key==='nuisance'){
    const narrow=key==='nuisance'
    const rows=narrow?m.niche:m.medalRows
    if(narrow){
      head(['谁最爱玩'],154,117)
      head([['「瘤子英雄」？']],294,116,.1)
      sub(rows[0].person.name+' 占比最高，'+rows[0].percentage+'。',391,43,.15)
    }else if(m.medals.total){
      head([rows.length+' 人同队，共 ',[m.medals.total+' 次']],157,114)
      head([['MVP / SVP。']],299,123,.1)
      sub(m.medals.personal?'你共 '+m.medals.personal+' 次，其中 '+m.medals.own+' 次和好友同队。':
          '胜方 MVP '+m.medals.win+' 次，败方 SVP '+m.medals.loss+' 次。',397,48,.15)
    }else{
      head(['同队战绩，'],154,117)
      head([['一眼看完。']],294,116,.1)
      sub('一起打了 '+m.shared.length+' 局，赢了 '+wins(m.shared)+' 局。',391,43,.15)
    }
    function grid(list,keys,xs,top,ht,values,active,second){
      txt('成员',L,top,34,ink,700)
      keys.forEach((field,i)=>{
        if(narrow&&!second&&i<4)avatar(m.nuisance[i],xs[i],top-75,34)
        txt(field,xs[i],top,34,ink,690,second?137:99,'center')
      })
      list.forEach((v,i)=>{
        const y0=top+21+ht*i, data=values(v)
        rule(y0)
        ph(.22+i*.064,()=>{
          txt(v.person.name,L,y0+ht*.7,38,ink,700,322)
          data.forEach((n,k)=>txt(n,xs[k],y0+ht*.71,39,k===active?accent:ink,k===active?900:700,112,'center'))
        },14)
      })
    }
    if(narrow){
      grid(rows,['小火龙','寒冰','卡莎','提莫','合计','占比'],[451,546,641,736,831,969],550,65,v=>[...v.counts,v.n,v.percentage],5,false)
      const active=rows.filter(v=>v.n)
      const top=Math.max(1223,610+65*rows.length)
      txt('这四位英雄的表现',L,top,45,accent,800)
      const height=Math.min(85,(1778-top-94)/active.length)
      if(active.some(v=>v.checked)){
        grid(active,['胜场','胜率','KDA','胜方 MVP','败方 SVP'],[422,547,680,815,968],top+92,height,v=>[v.w??'—',v.winRate,v.kda,v.mobileGood,v.mobileBad],1,true)
      }else{
        grid(active,['胜场','胜率','KDA'],[496,723,951],top+92,height,v=>[v.w??'—',v.winRate,v.kda],1,true)
      }
    }else{
      const ht=Math.min(178,1213/rows.length)
      ;['成员','胜场','胜率','KDA','胜方 MVP','败方 SVP'].forEach((s,i)=>txt(s,[L,432,562,708,831,972][i],538,35,ink,720,i>3?124:116,i?'center':'left'))
      rows.forEach((v,i)=>{
        const at=573+i*ht
        rule(at)
        ph(.23+i*.078,()=>{
         txt(v.person.name,L,at+ht*.54,40,ink,750,339)
         txt(v.n+' 局',L,at+ht*.87,30,accent,680)
         ;[v.w,v.winRate,v.kda,v.mobileGood,v.mobileBad].forEach((item,j)=>txt(item,[432,562,708,831,972][j],at+ht*.64,42,j>2?accent:ink,800,117,'center'))
        },17)
      })
    }
    const note=narrow?'胜场、胜率和 KDA 只统计这四位英雄。':'按同队记录统计。'
    txt(m.table.some(v=>v.checked)?m.aggregate?m.medals.source+' · 仅统计本组的这四位英雄。':m.medals.source+' 已核对 '+m.medals.checked+' / '+m.played.length+' 局，≥ 表示已确认的最低次数。':note,L,1867,35,ink,670,970)
 }
 if(key==='heroSea'){
    const top=m.sea[0]
    head([m.aggregate?'这组里，谁的':'同队时，谁的',['英雄海'],'最深？'],177,116)
    head([m.seaLeader+'，',[top.total+' 位。']],310,88,.15)
    mosaic(top.person.mains,L,y(363),970,y(468))
    sub(m.seaWinText,918,47,.47)
    const columns=[L,540,701,905]
    ;['同队成员','用过','赢过','最常选'].forEach((v,i)=>txt(v,columns[i],1031,37,ink,720,223,i?'center':'left'))
    const ht=Math.min(207,819/m.sea.length)
    m.sea.forEach((entry,i)=>{
      const at=1051+i*ht,base=at+ht*.69
      const fav=entry.person.fav
      ph(.25+i*.09,()=>{
        if(!i)rect(39,y(at),1006,y(ht),shade,11)
        else rule(at)
        txt(entry.person.name,L,base,43,ink,720,374)
        txt(entry.total,540,base,49,i===0?accent:ink,900,127,'center')
        txt(entry.won,701,base,49,entry.won===m.mostWins.won?'#FFDC7E':ink,900,127,'center')
        avatar(fav.id,815,at+ht*.49,28)
        txt(heroes(fav.id),861,base,39,ink,710,166)
      },19)
    })
 }
 if(key==='picks'){
   const rows=state.rows
   head([m.circle?'这一年的':'同队时的',[state.page?'常用英雄。':'本命英雄。']],184,106)
   sub('出场、胜场和胜率',285,47,.22)
   const count=Math.ceil(rows.length/2)
   const dh=Math.min(675,1518/count)
   for(const [i,p]of rows.entries()){
      const last=rows.length%2&&i===rows.length-1
      const x=L+i%2*494,top=361+Math.floor(i/2)*dh
      const w=last?970:476,ht=dh-22
      picture(p.fav.id,x,top,w,ht,i%2,.52,.47,19,true)
      const gradient=c.createLinearGradient(x,y(top),x,y(top+ht*.58))
      gradient.addColorStop(0,'#0E0B24ce');gradient.addColorStop(1,'#0E0B2400')
      rect(x,y(top),w,y(ht*.6),gradient,18)
      ph(.19+i*.14,()=>{
        txt(p.name,x+23,top+65,43,'#fff',800,w-46)
        txt(heroes(p.fav.id),x+23,top+ht-114,63,'#fff',900,w-45)
        txt(p.fav.w==null?'出场 '+p.fav.n+' 局':p.fav.n+' 局 '+p.fav.w+' 胜',x+23,top+ht-40,40,'#faf8ff',700,w*.49)
        txt(pct(p.fav.w,p.fav.n),x+w-22,top+ht-38,52,'#ffef77',900,w*.4,'right')
      },26)
   }
 }
 if(key==='run'){
   const run=m.run
   const same=day(run[0])===day(run.at(-1))
   head([same?cnDay(run[0])+'，':'这一次，'],179,115)
   head(['一口气 ',[run.length+' 连胜。']],355,143,.17)
   const joining=m.runSeats.find(s=>!s.cells[0]&&s.cells.at(-1))
   if(joining)sub(joining.player.name+' 从第 '+(joining.cells.indexOf(true)+1)+' 局加入。',466,43,.41)
   else sub('从 '+clock(run[0])+' 到 '+clock(run.at(-1))+'。',466)
   picture(h,L,540,rowW,412,0,.52,.4)
   const lanes=[{player:m.owner,cells:run.map(()=>true)},...m.runSeats.slice(0,4)]
   const dh=Math.min(155,722/lanes.length)
   const dx=rowW/run.length
   for(const [i,lane]of lanes.entries()){
     const top=1030+i*dh
     txt(lane.player.name,L,top,41,ink,750,869)
     for(const [j,yes]of lane.cells.entries()){
       const x=L+dx*j
       rect(x,y(top+21),Math.max(1,dx-7),y(63),shade,9)
       const k=up(.41+j*(3.53/run.length)+.05*i,.58)
       if(!yes||!k)continue
       const win=m.medals.checked?m.medalAt(run[j],lane.player)==='win':run[j].honors?.get(lane.player.id)?.mvp
       rect(x,y(top+21),Math.max(1,dx-7)*k,y(63),win?'#F1FF60':i===0?'#fff8df':accent,8)
       if(i===0&&dx>=60&&k>.83)txt(j+1,x+(dx-7)/2,top+66,38,bg,850,dx-13,'center')
     }
   }
   if(run.some(g=>g.honors)) {
     rect(L,y(1792),41,y(36),'#F1FF60',5)
     txt(m.medals.checked?m.medals.source+' 胜方 MVP':'手记评分队内第一',115,1827,40)
   }
   txt(clock(run[0])+'  —  '+clock(run.at(-1)),R,1827,43,ink,700,467,'right')
 }
 if(key==='augments'){
   const fav=m.augments[0]
   head([[m.augments.length+' 种海克斯，']],189,128)
   head(['最常选的是'],347,136,.12)
   head([[m.augName(fav.id)+'。']],504,134,.21)
   sub('拿到它的 '+fav.n+' 局里，你赢了 '+fav.w+' 局。',625)
   const rows=m.augments.slice(0,5)
   rows.forEach((v,i)=>{
     const top=756+i*221
     const iconImg=assets['a'+v.id]
     rect(L,y(top),152,y(152),'#0A1126',23)
     if(iconImg?.width)crop(iconImg,L+7,y(top+7),138,y(138))
     ph(.26+.12*i,()=>{
       txt(m.augName(v.id),245,top+65,52,ink,820,583)
       txt(v.n+' 次',R,top+65,53,accent,900,182,'right')
     })
     const steps=22
     for(let k=0;k<steps;k++){
       const x=245+35*k
       rect(x,y(top+103),29,y(46),shade,5)
       const visible=steps*v.n/fav.n*up(.47+i*.15,1.08)
       rect(x,y(top+103),29*cut(visible-k),y(46),accent,5)
     }
   })
 }
 if(key==='pair'){
   const z=m.peakPair
   const secs=sum(z.rows,'sec')
   head([cnDay(z.a.items[0])+' 和 '+Number(z.b.id.slice(-2))+' 日，'],181,112)
   head(['两天 ',[z.n+' 局。']],364,155,.16)
   sub('你用过 '+new Set(z.rows.map(g=>g.h)).size+' 位英雄，赢了 '+wins(z.rows)+' 局。',478)
   const cx=540,cy=y(1125),d=Math.min(1,f)
   for(const [i,group]of [z.a,z.b].entries()){
     let a=-Math.PI/2
     for(const g of group.items){
       const da=2*Math.PI*g.sec/sum(group.items,'sec')
       const end=Math.min(a+da-.005,-Math.PI/2+2*Math.PI*slow(.44+i*.24,1.64))
       if(end>a){
         c.beginPath();c.arc(cx,cy,(i?416:316)*d,a,end);c.lineWidth=94*d
         c.strokeStyle=i?(g.w?accent:'#ED71AD'):(g.w?ink:'#944167');c.stroke()
       }
       a+=da
     }
   }
   icon(startPic(h),cx,cy-113*d,73*d)
   words(Math.floor(secs/3600)+' 小时',cx,cy+46*d,83*d,ink,900,445,'center')
   words(Math.floor(secs%3600/60)+' 分钟',cx,cy+138*d,82*d,ink,900,445,'center')
   txt(Number(z.a.id.slice(-2))+' 日   '+z.a.n+' 局',L,1782,55,ink,850,470)
   txt(Number(z.b.id.slice(-2))+' 日   '+z.b.n+' 局',R,1782,55,accent,850,470,'right')
 }
 if(key==='pentas'){
    const q=m.fireworks,items=q.items.slice(0,4)
    head([cnDay(q.items[0])+'，'],180,124)
    head(['一天 ',[sum(q.items,'penta')+' 次五杀。']],353,141,.12)
    const gap=Math.min(731,1476/items.length)
    items.forEach((v,i)=>{
      const at=433+gap*i,ht=gap-25
      picture(v.h,L,at,rowW,ht,i%2,.5,.39,19,true)
      ph(.32+.45*i,()=>{
        txt(clock(v),L+37,at+ht-131,84,'#fff',890,416)
        txt(v.player.name,L+38,at+ht-49,53,'#fff',810,540)
        txt(heroes(v.h),R-36,at+ht-126,59,'#fff',850,395,'right')
        txt(v.k+' / '+v.d+' / '+v.a,R-35,at+ht-50,47,'#fff',680,360,'right')
      },20)
    })
 }
 if(key==='peak'){
   const g=max(m.played,'dmg')
   const diff=Math.ceil(g.dmg/10000)*10000-g.dmg
   const ally=max(g.team.filter(p=>p.i>0&&m.byId(p.i)),'a')
   edgePicture(g.h,0,936,101,1,.55,.45,true)
   txt(cnDay(g)+'   /   '+heroes(g.h),L,776,54,'#fff',750,947)
   if(diff>0&&diff<2000)head(['只差 ',[digits(diff)+' 点'],' 就到 '+Math.ceil(g.dmg/10000)+' 万。'],1109,109)
   else head(['火力全开。'],1095,128)
   txt(digits(g.dmg*up(.36,1.63)),42,1426,263,ink,900,992)
   txt('单局对英雄伤害',L,1544,68,ink,740)
   rule(1639)
   if(ally){
     sub('同一局，'+m.byId(ally.i).name+'的'+heroes(ally.h),1735,47,.83)
     sub('一共拿了 '+ally.a+' 次助攻。',1810,47,.91)
   } else sub('击杀、死亡、助攻    '+g.k+' / '+g.d+' / '+g.a,1775,53)
 }

 if(key==='party'){
   head(['现在，'],303,160)
   head([['轮到你们']],510,187,.14)
   head([['领奖了。']],721,188,.25)
   const perRow=m.awards.length===9?3:4,step=perRow===3?286:244
   const n=m.awards.length
   m.awards.forEach((v,i)=>{
     const row=Math.floor(i/perRow)
     const count=Math.min(n-perRow*row,perRow)
     const y0=1006+row*272
     const cx=(W-count*step)/2+(i%perRow+.5)*step
     const r=108*spring(.42+i*.104,.68)*small
     if(r>0){
       circle(cx,y(y0),r+5,i%2?ink:accent)
       icon(assets['c'+v.h],cx,y(y0),r)
     }
   })
 }
 if(key==='award'){
   const a=state.award
   const focusX={516:.59,234:.52,799:.50,41:.44,55:.62,120:.55,876:.51,360:.58,33:.55,36:.50,114:.54}
   const im=startPic(a.h,state.idx%2)
   const y1=935
   const sy=y(y1)
   c.save()
   c.beginPath();c.moveTo(0,0);c.lineTo(1080,0);c.lineTo(1080,y(827));c.lineTo(0,sy);c.closePath();c.clip()
   crop(im,0,0,1080,sy,focusX[a.h]??.52,.42)
   const grad=c.createLinearGradient(0,y(410),0,y(947))
   grad.addColorStop(0,'#07071F00');grad.addColorStop(.56,'#07081960');grad.addColorStop(1,'#090918ed')
   rect(0,y(410),W,y(541),grad)
   ph(.04,()=>txt(a.p.name,L,792,75,'#fff',820,965),28)
   c.restore()
   head([[a.title]],1173,175,.08)
   sub(a.quote,1318,56,.39)
   const value=Math.round(a.points*up(.2,1.18))
   txt(value,36,1733,406,ink,900,756)
   type(406*small,900)
   const width=Math.min(748,c.measureText(String(value)).width)
   txt('分',Math.min(871,72+width),1723,109,ink,850,157)
   for(let i=0;i<20;i++){
     const x=L+48.75*i
     rect(x,y(1812),39,y(30),shade,5)
     rect(x,y(1812),39*cut((a.points*up(.2,1.18)/5)-i),y(30),accent,5)
   }
 }
 if(key==='results'){
   head(['全员',[ '结算。' ]],206,143)
   const ht=Math.min(208,1525/m.awards.length)
   m.awards.forEach((a,i)=>{
     const top=321+ht*i
     rule(top)
     ph(.18+i*.085,()=>{
       avatar(a.h,L+49,top+ht*.5,48)
       txt(a.p.name,184,top+ht*.63,44,ink,680,399)
       txt(a.title,602,top+ht*.63,48,'#E0F96E',900,262)
       txt(a.points,1022,top+ht*.69,65,ink,900,131,'right')
     },27)
   })
 }
 if(key==='finale'){
   const fav=m.popular[0],award=m.ownPrize||m.awards[0]
   const r=(x,top,w,ht,color,corner=25)=>rect(x,y(top),w,y(ht),color,corner)
   head(['下次，还在桥上见。'],160,100)
   r(42,230,996,1612,'#F6F2EA',42)
   txt('海斗手记',85,334,64,'#151324',900)
   txt(m.owner.name+'   /   '+m.year,996,329,38,'#252337',680,590,'right')
   r(73,385,934,605,'#121321')
   picture(fav.id,73,385,934,488,0,.51,.4,21,true)
   r(73,839,934,51,'#121321',0)
   txt(award?.title||'雪桥常客',106,795,104,'#fff',900,860)
   txt('本命英雄    '+heroes(fav.id),108,935,47,'#fff',700,490)
   txt(fav.n+' 局    '+pct(fav.w,fav.n),968,935,44,'#fff',700,334,'right')
   r(73,1007,538,208,'#143CC5')
   r(629,1007,378,208,'#FFB8DA')
   txt(m.played.length,104,1141,132,'#fff',900,460)
   txt('海斗局数',109,1196,38,'#fff',700)
   txt(wins(m.played),662,1141,128,'#2A0C23',900,317)
   txt('胜利',667,1196,38,'#2A0C23',700)
   r(73,1232,934,206,'#DDFB4B')
   txt(pad(m.peakHour)+':00',104,1352,118,'#241B09',900,420)
   txt('最常开局的时间',108,1413,39,'#241B09',700)
   m.hourly.forEach((v,i)=>{
     const ht=5+149*v.length/m.hourly[m.peakHour].length
     rect(555+17.5*i,y(1411-ht),13,y(ht),'#281E0A',3)
   })
   r(73,1456,437,195,'#B81D0C')
   r(527,1456,480,195,'#C9F1DD')
   txt(m.owner.scored?m.owner.mains.length:m.days.length,106,1571,111,'#fff',900,368)
   txt(m.owner.scored?'同队用过的英雄':'活跃天数',108,1625,39,'#fff',700)
   txt(m.run.length,561,1571,111,'#042921',900,392)
   txt('最长连胜',565,1625,39,'#042921',700)
   r(73,1669,934,141,'#F7E1C5')
   txt(spanText,106,1756,43,'#2B1912',720,550)
   txt(m.friends.length?m.friends.length+' 位'+tagged:m.popular.length+' 位英雄',973,1756,47,'#2B1912',880,300,'right')
 }
}
if(typeof module!=='undefined')module.exports=drawPortrait
