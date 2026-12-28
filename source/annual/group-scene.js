// Summary chapters use totals and pair counts, never reconstruct a timeline.
function groupScene(c,m,assets,index,t,phoneHeight,kit) {
  const {rect,line,circle,words,mixed,ph,up,portrait,icon,mosaic,bg,ink,accent,shade,h,key,digits}=kit
  const tall=phoneHeight>0
  const W=tall?1080:1920,H=phoneHeight||1080
  const y=n=>n*(tall?H/1920:1)
  const scale=tall?Math.min(1,H/1920):1
  const L=tall?54:80,R=W-L
  const p=m.owner
  const head=(parts,top,size,width=R-L,delay=.02)=>mixed(parts,L-5,y(top),size*scale,width,delay)
  const txt=(s,x,top,size,color=ink,weight=720,width=R-L,align='left')=>words(s,x,y(top),size*scale,color,weight,width,align)
  const pic=(hero,x,top,w,height,options={})=>portrait(hero,x,y(top),w,y(height),options)
  const champ=m.heroes(p.fav.id)
  const award=m.ownPrize
  const record=m.table.find(item=>item.person===p)
  rect(0,0,W,H,bg)
  if(key==='groupFavorites'){
    const first=m.favorites[0],star=m.signature
    const champName=m.heroes(star.id)
    head(['选到',[champName],'，'],tall?178:169,tall?128:122,tall?970:1030)
    head([star.n+' 局赢了 ',[star.w+' 局。']],tall?370:338,tall?160:144,tall?973:1000,.15)
    if(tall)pic(star.id,L,449,R-L,505,{r:17,x:.56})
    else pic(star.id,1135,40,700,357,{r:19,x:.53})
    const top=tall?1040:475
    const height=Math.min((tall?794:507)/m.favorites.length,tall?194:150)
    for(const [i,v] of m.favorites.entries()){
      const at=top+i*height,mid=at+height*.52
      line(L,y(at),R,y(at),ink+'40',1.65)
      ph(.28+i*.07,()=>{
        const radius=Math.min(tall?53:39,height*.36)*scale
        icon(assets['c'+v.id],L+radius,y(mid),radius)
        txt(m.heroes(v.id),L+(tall?135:106),mid+(tall?16:15),tall?55:47,ink,840,tall?322:472)
        if(!tall){
          rect(650,y(mid-13),520,26,shade,10)
          rect(650,y(mid-13),520*v.n/first.n*up(.2+i*.08,.9),26,accent,10)
        }
        txt(v.n+' 局 · '+v.w+' 胜',R-(tall?254:300),mid+14,tall?42:44,ink,650,tall?239:328,'right')
        txt(m.pct(v.w,v.n),R,mid+20,tall?68:66,accent,900,tall?225:255,'right')
      })
    }
  }
  if(key==='groupDamage'){
    const d=m.damageDay
    const width=tall?963:939
    head([[d.month+' 月 '+d.day+' 日，']],tall?182:174,tall?131:123,width)
    head([m.heroes(d.h),'打出了'],tall?352:330,tall?127:115,width,.14)
    if(tall)pic(d.h,0,433,W,726,{skin:0,r:0,x:.54})
    else pic(d.h,1060,0,860,1080,{r:0,slant:135,skin:0,x:.53})
    const value=d.damage>=10000?'约 '+Number((d.damage/10000).toFixed(2))+' 万':digits(d.damage)
    ph(.24,()=>txt(value,L-9,tall?1471:663,tall?236:221,accent,900,width))
    txt('这一年最高的单局英雄伤害。',L,tall?1593:788,tall?57:56,ink,800,width)
    txt('击杀 / 死亡 / 助攻',L,tall?1759:929,tall?39:38,ink,680,width)
    txt([d.k,d.d,d.a].join(' / '),L,tall?1867:1033,tall?93:89,ink,850,width)
  }
  if(key==='groupSeason'){
    const {months,hour,hourCount,longest}=m.season
    const peak=Math.max(...months),which=months.indexOf(peak)
    const wide=tall?965:1070
    head([[which+1+' 月'],'，你打了'],tall?181:151,tall?148:113,wide)
    head([[peak+' 局'],m.mixedModes?'比赛。':'海斗。'],tall?386:310,tall?174:143,wide,.13)
    if(tall)pic(h,L,456,R-L,389,{skin:1,r:17,x:.56})
    else pic(h,1180,52,657,300,{skin:1,r:17,x:.56})
    const base=tall?1470:835
    const step=(R-L)/12
    const high=tall?456:364
    for(const [i,n] of months.entries()){
      const x=L+(i+.5)*step
      const ht=Math.max(5,high*n/peak*up(.25+i*.052,1))
      const color=n===peak?accent:n?'#B69AFB':shade
      rect(x-step*.37,y(base-ht),step*.74,y(ht),color,Math.min(12,y(ht)/2))
      txt(i+1+'月',x,base+(tall?69:59),tall?34:33,ink,660,step*.97,'center')
      if(n)ph(.85+.05*i,()=>txt(n,x,base-high*n/peak-23,tall?38:43,color,850,step*.93,'center'),8)
    }
    txt('最常在 '+hour+' 点开局，共 '+hourCount+' 局。',L,tall?1690:1012,tall?54:46,ink,710,tall?966:990)
    const streak=longest>1?'最长连赢 '+longest+' 局。':p.w?'你赢下了 '+p.w+' 局。':'下一局，继续冲。'
    txt(streak,tall?L:R,tall?1825:1012,tall?95:55,accent,900,tall?966:750,tall?'left':'right')
  }
  if(key==='groupBest'){
    const duo=kit.state.pair
    const left=m.players[duo.a],right=m.players[duo.b]
    const tied=m.highlights.ranked.filter(v=>(duo.games<10||v.games>=10)&&v.wins*duo.games===v.games*duo.wins).length>1
    const title=duo.games<10?'这对新搭档，':m.highlights.ranked.length===1?'你们一起打，':'常搭档里，'
    const subtitle=duo.games<10||m.highlights.ranked.length===1?'同队胜率':tied?'胜率并列第一。':'胜率最高。'
    head([title],tall?189:183,tall?132:119,tall?970:885)
    head([[subtitle]],tall?366:338,tall?148:125,tall?970:883,.12)
    const panel=(who,x,top,w,ht,skin)=>{
      pic(who.main.id,x,top,w,ht,{r:18,skin,x:.54,shadow:true})
      const fade=c.createLinearGradient(0,y(top+ht*.42),0,y(top+ht))
      fade.addColorStop(0,'#07141100');fade.addColorStop(1,'#071411e8')
      rect(x,y(top+ht*.42),w,y(ht*.58),fade,18)
      txt(who.name,x+32,top+ht-43,tall?60:57,'#fff',880,w-60)
    }
    if(tall){
      panel(left,L,450,R-L,402,0)
      panel(right,L,875,R-L,402,1)
    }else{
      panel(left,1000,62,835,459,0)
      panel(right,1000,545,835,459,1)
    }
    const symbolY=y(tall?863:533)
    circle(tall?R-105:1725,symbolY,62*scale,accent)
    txt('×',tall?R-105:1725,(tall?863:533)+28,86,bg,900,115,'center')
    ph(.23,()=>txt(m.pct(duo.wins,duo.games),L-16,tall?1604:717,tall?294:280,accent,900,tall?970:862))
    txt(duo.games+' 局，'+duo.wins+' 胜 '+(duo.games-duo.wins)+' 负。',L,tall?1738:854,tall?70:67,ink,830,tall?955:862)
    if(duo.games>=10&&m.highlights.ranked.length>1)txt('常搭档至少一起打过 10 局。',L,tall?1852:989,tall?38:32,ink,650,tall?952:853)
  }
  if(key==='groupFriend'){
    const pair=kit.state.pair
    const main=m.players[pair.a],mate=m.players[pair.b]
    const who=main.own?'你':main.name
    const width=tall?970:1012
    head([who+'和'],tall?172:160,tall?123:103,width)
    head([[mate.name+'，']],tall?344:296,tall?124:108,width,.12)
    const label='一起打了 '+pair.games+' 局。'
    head([label],tall?513:434,tall?115:107,width,.25)
    if(tall)pic(mate.main.id,0,597,W,615,{slant:88,skin:1})
    else pic(mate.main.id,1095,0,825,1080,{slant:140,skin:1})
    const widthBar=tall?R-L:929
    txt(m.pct(pair.games,main.n),L-12,tall?1497:706,tall?254:232,accent,900,widthBar)
    const bar=y(tall?1575:784)
    rect(L,bar,widthBar,y(36),shade,14)
    rect(L,bar,widthBar*pair.games/main.n*up(.19,1.3),y(36),accent,14)
    txt(pair.games*10>=main.n?'每 10 局，约有 '+Math.round(pair.games*10/main.n)+' 局一起打。':'占'+who+'全年对局的比例。',L,tall?1725:915,tall?49:42,ink,710,widthBar)
    txt('一起赢了 '+pair.wins+' 局，胜率 '+m.pct(pair.wins,pair.games)+'。',L,tall?1824:1001,tall?51:42,ink,740,widthBar)
  }
  if(key==='groupPairs'){
    const rows=m.highlights.ranked.slice(0,5)
    head(['谁和谁',[ '最搭？' ]],tall?193:157,tall?146:135,tall?960:1110)
    const note=m.together&&m.together.games?('全员同队 '+m.together.games+' 局'+(m.together.wins==null?'。':'，赢了 '+m.together.wins+' 局。')):'按每两人同队时的胜率排序。'
    txt(note,L,tall?298:258,tall?48:44,ink,650,tall?962:1076)
    if(tall)pic(h,L,365,R-L,318,{r:17,x:.54,skin:1})
    else pic(h,1240,41,590,254,{r:16,skin:1})
    const top=tall?752:348
    const dh=Math.min(tall?202:126,(tall?1015:627)/rows.length)
    for(const [i,duo]of rows.entries()){
      const a=m.players[duo.a],b=m.players[duo.b]
      const at=top+i*dh,base=at+dh*.63
      line(L,y(at),R,y(at),ink+'3d',2)
      ph(.26+i*.09,()=>{
        const dx=tall?86:112
        txt(String(i+1).padStart(2,'0'),L,base,tall?46:44,accent,900,dx-16)
        const one=(person,x,cy)=>{
          icon(assets['c'+person.main.id],x+31,y(cy-14),31*scale)
          txt(person.name,x+81,cy,42,ink,740,tall?481:374)
        }
        one(a,L+dx,base-(tall?58:0))
        one(b,tall?L+dx:L+630,base+(tall?25:0))
        const brief=duo.games+' 局 · '+duo.wins+' 胜'
        txt(brief,tall?R:R-342,tall?base+39:base,tall?37:41,ink,670,tall?294:302,'right')
        txt(m.pct(duo.wins,duo.games),R,tall?base-32:base+5,tall?71:65,accent,900,tall?305:267,'right')
      },21)
    }
    txt('共 '+m.highlights.played+' 对搭档，打开「好友榜」查看全部。',L,tall?1862:1040,tall?38:34,ink,650)
  }
  if(key==='groupMedals'||key==='groupCompare'){
    const honors=key==='groupMedals'
    const rows=honors?m.medalRows:m.table
    head(honors?['谁最常拿',[ '队内最佳？' ]]:['先看看',[ '各自的战绩。' ]],tall?184:161,tall?122:124,tall?971:1254)
    const caption=honors?(m.circle?'个人档案':'全员同队')+' · WeGame 已确认的 MVP 与 SVP':'还没有同队记录，也可以看看各自的胜率。'
    txt(caption,L,tall?280:258,tall?42:43,ink,680,tall?963:1226)
    if(!tall)pic(h,1372,38,461,229,{skin:0,r:16})
    const cols=tall?[568,756,965]:[1020,1379,1721]
    const labels=honors?['MVP','SVP','合计']:['出场','胜场','胜率']
    const top=tall?434:399
    labels.forEach((v,i)=>txt(v,cols[i],top-41,tall?42:37,ink,720,tall?176:260,'center'))
    txt('成员',L,top-41,tall?42:37)
    const delta=Math.min((tall?1315:575)/rows.length,tall?199:126)
    rows.forEach((r,i)=>{
      const at=top+delta*i
      const base=at+delta*.65
      const values=honors?[r.mobileGood,r.mobileBad,r.totalLabel]:[r.n,r.w,r.winRate]
      line(L,y(at),R,y(at),ink+'39',1.8)
      ph(.25+i*.075,()=>{
        const radius=Math.min(tall?39:35,delta*.36)*scale
        icon(assets['c'+r.person.main.id],L+radius,y(at+delta*.5),radius)
        txt(r.person.name,L+(tall?99:104),base,tall?42:Math.min(43,delta*.53),ink,750,tall?321:749)
        values.forEach((v,j)=>txt(v,cols[j],base,tall?55:Math.min(53,delta*.6),j===2?accent:ink,850,tall?177:285,'center'))
      },15)
    })
    if(honors)txt('≥ 为已确认次数，待补或横线表示记录不全。',L,tall?1860:1040,tall?36:34,ink,680)
  }
  if(key==='groupWins'){
    const loss=p.n-p.w
    const text=p.days!=null?p.days+' 天，打了 '+p.n+' 局。':'打了 '+p.n+' 局。'
    head([text],tall?177:149,tall?111:108,tall?970:1062)
    head(['你赢了 ',[p.w+' 局。']],tall?354:320,tall?142:136,tall?970:1050,.14)
    ph(.4,()=>txt('胜率 '+m.pct(p.w,p.n)+(p.minutes?'    /    在桥上度过 '+(p.minutes/60).toFixed(1)+' 小时':''),L,tall?452:421,tall?48:44))
    if(tall)pic(h,L,545,R-L,522,{r:19,skin:1})
    else pic(h,1190,45,650,388,{r:17,skin:1})
    const labels=tall?1186:541
    circle(L+16,y(labels)-12*scale,14*scale,accent)
    txt(p.w+' 胜',L+50,labels,42)
    circle(L+275,y(labels)-12*scale,14*scale,'#A49CB8')
    txt(loss+' 负',L+309,labels,42)
    const amount=p.n
    const cols=Math.max(1,Math.ceil(Math.sqrt(amount*(tall?1.56:4.4))))
    const rows=Math.ceil(amount/cols)
    const dx=(R-L)/cols,dy=y(tall?595:396)/rows
    const rad=Math.min(dx,dy)*.398
    const top=y(tall?1247:589)
    for(let i=0;i<amount;i++){
      const x=L+(i%cols+.5)*dx
      const cy=top+(Math.floor(i/cols)+.5)*dy
      circle(x,cy,rad*up(.35+1.5*i/amount,.47),i<p.w?accent:'#645C79')
    }
  }
  if(key==='groupDuo'){
    const rows=m.contributions
    const top=rows[0]
    const who=top.p.own?'你':top.p.name
    head([[who],' 的助攻，'],tall?175:154,tall?120:112,tall?966:1218)
    head(['一共 ',[digits(top.n)+' 次。']],tall?348:312,tall?137:128,tall?965:1192,.15)
    if(tall)pic(h,L,447,R-L,436,{r:19,x:.51})
    else pic(h,1360,49,480,272,{r:15,skin:0})
    const topY=(tall?945:396)+Math.max(0,((tall?878:594)-rows.length*(tall?214:166))*.33)
    const delta=Math.min((tall?878:594)/rows.length,tall?214:166)
    const radius=Math.min(tall?44:33,delta*.34)*scale
    rows.forEach(({p:mate,n},i)=>{
      const mid=topY+delta*i+delta*.45
      const x=tall?L+120:574
      const wide=tall?R-x:1073
      const color=i===0?accent:'#384C93'
      ph(.23+i*.094,()=>{
        icon(assets['c'+mate.fav.id],L+radius,y(mid),radius)
        txt(mate.name,tall?x:L+87,mid+(tall?-16:13),tall?45:37,ink,740,tall?593:388)
        txt(digits(n),R,mid+(tall?-16:15),tall?48:42,color,880,172,'right')
        const at=y(mid+(tall?24:0))
        const height=Math.min(y(delta*.24),tall?28:46)
        rect(x,at-height/2,wide,height,shade,8)
        rect(x,at-height/2,wide*(n/top.n)*up(.34+i*.09,1),height,color,8)
      },18)
    })
  }
  if(key==='groupHeroes'){
    head(['你用过 ',[p.mains.length+' 位英雄。']],tall?191:157,tall?132:116,tall?965:1230)
    if(tall){
      head(['其中 ',[p.winningHeroes+' 位'],'赢过。'],363,113,964,.17)
      pic(p.fav.id,L,451,971,444,{skin:1,r:18,x:.53})
    }else{
      head(['其中 ',[p.winningHeroes+' 位'],'赢过。'],299,102,1203,.2)
      pic(p.fav.id,1350,40,490,284,{skin:1,r:17,x:.53})
    }
    const story=p.fav.n===1?'每个英雄都只选过一次。':'最常选的是'+champ+'，这一年出场 '+p.fav.n+' 次。'
    ph(.35,()=>txt(story,L,tall?999:401,tall?49:45))
    mosaic(p.mains,L,y(tall?1060:457),R-L,y(tall?785:546))
  }
  if(key==='groupFinal'){
    const ivory='#FFFDF5',night='#15132B'
    const hero=award?.h||p.fav.id
    const title=award?.title||champ
    const top=tall?247:185
    const x0=tall?46:77
    rect(x0,y(top),W-2*x0,y(tall?1556:805),ivory,34)
    head(['下次，还在桥上见。'],tall?159:122,tall?108:99)
    txt('海斗手记',x0+40,top+(tall?93:79),tall?57:48,night,900,325)
    txt(p.name+'    /    '+m.year,R-36,top+(tall?90:74),tall?39:34,night,700,tall?574:815,'right')
    const cardY=tall?400:303
    const cardW=tall?938:816
    const cardH=tall?656:645
    pic(hero,x0+26,cardY,cardW,cardH,{shadow:true,r:21,skin:0,x:.53})
    ph(.28,()=>txt(title,x0+62,cardY+cardH-54,tall?98:89,ivory,900,cardW-68))
    const left=tall?72:940,wide=tall?938:869,dy=tall?1080:303
    const stats=[
      [p.n,m.mixedModes?'对局场数':'海斗局数','#123ACC',ivory],[p.w,'胜利','#FFA8D2',night],
      [record.kda,'KDA','#DEFA4A',night],[p.mains.length,'用过的英雄','#BAF9CE',night]
    ]
    stats.forEach(([value,label,fill,color],i)=>{
      const x=left+(i%2)*(wide+15)/2
      const top=dy+Math.floor(i/2)*222
      const width=(wide-15)/2
      rect(x,y(top),width,y(205),fill,20)
      ph(.36+.075*i,()=>{
        txt(value,x+27,top+116,104,color,900,width-42)
        txt(label,x+31,top+174,38,color,690,width-51)
      },22)
    })
    rect(left,y(dy+444),wide,y(201),'#FCE0BD',21)
    txt('本命英雄',left+31,dy+507,41,night,700,379)
    txt(champ,left+27,dy+606,78,night,900,wide-233)
    icon(assets['c'+p.fav.id],left+wide-110,y(dy+545),75*scale)
  }
}
if(typeof module!=='undefined')module.exports=groupScene
