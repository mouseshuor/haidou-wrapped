import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import examples from '../examples/season.cjs'

// Use the production renderer. The two public examples share their fonts,
// music and champion artwork. No account input or provider code is included.
export function writeExamples(root, output, atlas, index, start) {
  const source=path.join(root,'source')
  execFileSync(process.execPath,['annual/build.mjs'],{cwd:source,stdio:'inherit'})
  const names={heroes:JSON.parse(fs.readFileSync(path.join(source,'names.json'),'utf8')).heroes}
  const fonts={YearBold:'Grotesk900',YearSemi:'Grotesk770',YearBody:'Grotesk600',
    YearCN:'Hanzi900',YearCnSemi:'Hanzi680',YearCnBody:'Hanzi500'}
  for(const name of Object.values(fonts)){
    fs.copyFileSync(path.join(source,'annual/fonts',name+'.woff2'),path.join(output,name+'.woff2'))
  }
  fs.copyFileSync(path.join(source,'annual/sound.mp3'),path.join(output,'sound.mp3'))
  const template=fs.readFileSync(path.join(source,'annual.bundle'),'utf8')
    .replace(/font-family:(\w+);src:url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/g,
      (_,face)=>'font-family:'+face+';src:url(../'+fonts[face]+'.woff2)')
    .replace(/src="data:audio\/mpeg;base64,[A-Za-z0-9+/=]+"/,'src="../sound.mp3"')
    .replace("font-src data:","font-src 'self' data:")
    .replace("img-src data:","img-src 'self' data:")
    .replace("media-src data:","media-src 'self' data:")
    .replaceAll('100dvh - 76px','100dvh - 118px')
    .replaceAll('100dvh - 62px','100dvh - 104px')
    .replace('</style>',`
      #year{height:calc(100vh - 42px);height:calc(100dvh - 42px)}
      #previewNav{height:42px;padding:0 clamp(12px,3.5vw,56px);display:flex;gap:6px;align-items:center;
        justify-content:space-between;background:#20123a;color:white;font:14px YearCnSemi,sans-serif}
      #previewNav span{color:#dfd3ff}
      #previewNav a{color:inherit;text-decoration:none}
      #previewNav a:hover{text-decoration:underline}
      #previewNav a:last-child{color:#e8ff92}
      @media(max-width:490px){#previewNav{font-size:12px}}
    </style>`)
  if(template.includes('base64,SUQz')||template.includes('../undefined.woff2'))throw Error('Bad sample assets')
  for(const [type,record] of Object.entries(examples.buildExamples())){
    const squad=type==='squad'
    const target=path.join(output,type)
    fs.mkdirSync(target,{recursive:true})
    const art={}
    const portraits=new Set(record.players.map(p=>p.main.id))
    for(const id of [record.monthHero,record.winHero,record.signature.id,record.damageDay.h])portraits.add(id)
    for(const hero of record.favorites)portraits.add(hero.id)
    const icons=new Set([...record.players.flatMap(p=>p.pool),17,22,145,901])
    const readArt=key=>{
      const item=index[key]
      return atlas.subarray(start+item.offset,start+item.offset+item.length)
    }
    for(const id of icons){
      const key='c'+id
      if(index[key])art[key]=['','data:image/webp;base64,'+readArt(key).toString('base64')]
    }
    for(const id of portraits){
      for(const n of [0,1]){
        const key='s'+id+'-'+n
        if(!index[key])continue
        art[key]=[index[key].title,'../illustrations/'+key+'.webp']
        fs.writeFileSync(path.join(output,'illustrations',key+'.webp'),readArt(key))
      }
    }
    const chunks={RECORD:record,NAMES:names,ART:art,TOOLS:{}}
    const title=squad?'六人开黑':'单人回顾'
    const nav='<nav id="previewNav" aria-label="示例导航"><a href="../">‹ 项目主页</a><span>'+
      title+' · 模拟战绩</span><a href="../'+(squad?'solo':'squad')+'/">'+
      (squad?'看单人示例':'看六人示例')+' ↗</a></nav>'
    const page=template.replace('<body>','<body>'+nav)
      .replace('<title>海斗手记 · 年度回顾</title>','<title>'+title+'示例 · 海斗年度回顾</title>')
      .replace(/%%(RECORD|ART|NAMES|TOOLS)%%/g,(_,key)=>JSON.stringify(chunks[key]).replaceAll('<','\\u003c'))
    fs.writeFileSync(path.join(target,'index.html'),page)
    console.log('Fictional example:',type,record.players.length,'players',record.pairs.length,'pairs')
  }
}
