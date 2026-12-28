// A single localStorage write commits the completed profiles and queue together.
// Nothing here connects to the provider. Startup never sends a request.
const GuestLibrary=(()=>{
  const H=typeof module==='undefined'?Haidou:require('../web/records.js')
  const Season=typeof module==='undefined'?GuestSeason:require('./data.js')
  const storageKey='haidou.annual.library.v1'
  const limit=10
  const batchLimit=6
  const unique=ids=>[...new Map(ids.map(id=>[H.key(id),H.fold(id)])).values()]
  function parse(value){
    const ids=unique(value.replaceAll('＃','#').split(/[\n\r,，、;；]+|(?<=#\d{1,12})\s+(?=[^#\n]+#)/u)
      .map(H.fold).filter(Boolean))
    if(!ids.length)throw Error('请至少填入一个游戏 ID。')
    if(ids.some(id=>!Season.validId(id)))throw Error('有 ID 缺少游戏名或数字编号，请按「游戏名#编号」填写。')
    if(ids.length>batchLimit)throw Error('每批最多 6 人，请分批查询。已查到的记录会保留。')
    return ids
  }
  function encode(person){
    return {
      id:person.id,year:person.year,at:person.at,region:person.region,
      stated:person.stated,short:person.short,errors:person.errors,missing:person.missing,
      rows:person.games.map(g=>[g.t,g.sec,+g.w,g.h,g.k,g.d,g.a,g.dmg,g.score??null]),
      frequent:person.frequent.map(p=>[p.name,p.same,p.opponents,p.percent])
    }
  }
  function decode(saved){
    if(!Number.isSafeInteger(saved.short)||saved.short<0||!Number.isSafeInteger(saved.stated)||
       saved.stated>3000||!Number.isSafeInteger(saved.at)||saved.at<=0)throw Error('Invalid local record')
    const person=Season.accept({...saved,state:'result',stated:saved.stated-saved.short},saved.id)
    return {...person,short:saved.short,stated:saved.stated,at:saved.at}
  }
  function create(storage){
    const accounts=new Map(),pending=new Map()
    let selected=[],goals=[],warning=''
    const ids=()=>unique([...accounts.values()].map(p=>p.id).concat([...pending.values()]))
    const matching=(items)=>unique(items).map(id=>accounts.get(H.key(id))).filter(Boolean)
    const sameYear=items=>{
      const people=matching(items)
      return people.filter(person=>person.year===people[0]?.year).map(p=>p.id)
    }
    function save(){
      try{
        if(!pending.size&&!accounts.size)storage.removeItem(storageKey)
        else storage.setItem(storageKey,JSON.stringify({
          version:1,profiles:[...accounts.values()].map(encode),
          pending:[...pending.values()],selected,goals
        }))
        warning=''
        return true
      }catch{
        warning='本机存储不可用，本次更改未保存。请保留应用并下载回顾。'
        return false
      }
    }
    try{
      const raw=storage.getItem(storageKey)
      if(raw){
        const data=JSON.parse(raw)
        if(data.version!==1||!Array.isArray(data.profiles)||data.profiles.length>limit)throw Error()
        for(const item of data.profiles){
          try{
            const person=decode(item)
            accounts.set(H.key(person.id),person)
          }catch{warning='有一条记录损坏，已保留其他可用记录。'}
        }
        for(const id of data.pending||[]){
          if(typeof id==='string'&&Season.validId(id)&&unique([...ids(),id]).length<=limit)pending.set(H.key(id),id)
        }
        const known=new Set(ids().map(H.key))
        goals=unique(data.goals||[]).filter(id=>known.has(H.key(id)))
        selected=sameYear(data.selected||[])
        if(!selected.length)selected=sameYear(ids())
      }
    }catch{warning='暂时无法读取本机记录。请检查存储空间。'}
    function plan(input,{refresh=false,includeSaved=false,keepOrder=false}={}){
      const requested=parse(input.join('\n'))
      if(unique(ids().concat(requested)).length>limit){
        throw Error('本机最多保留 10 人。请先在「查询记录」中删除不再需要的角色。')
      }
      const queue=requested.filter(id=>refresh||!accounts.has(H.key(id)))
      const saved=ids().filter(id=>accounts.has(H.key(id)))
      if(!includeSaved)goals=requested
      else if(keepOrder)goals=unique(selected.concat(saved,requested))
      else goals=unique(requested.concat(saved))
      for(const id of queue)pending.set(H.key(id),id)
      save()
      return {queue,goals:goals.slice()}
    }
    function commit(id,result){
      const person=Season.accept(result,id)
      if(!pending.has(H.key(id)))throw Error('该查询已经取消。')
      person.at=Date.now()
      accounts.set(H.key(id),person)
      pending.delete(H.key(id))
      selected=sameYear(goals)
      save()
      return person
    }
    function select(list){
      selected=sameYear(list)
      save()
      return selected.slice()
    }
    function remove(id){
      if(!id){
        accounts.clear()
        pending.clear()
        selected=[]
        goals=[]
      }else{
        const keep=other=>H.key(other)!==H.key(id)
        accounts.delete(H.key(id))
        pending.delete(H.key(id))
        for(const p of accounts.values()){
          p.frequent=p.frequent.filter(v=>H.key(v.name)!==H.key(H.nick(id)))
        }
        selected=selected.filter(keep)
        goals=goals.filter(keep)
        if(!selected.length)selected=sameYear(ids())
      }
      return save()
    }
    return {accounts,pending,ids,plan,commit,select,remove,sameYear,
      get warning(){return warning},
      get selected(){return selected.slice()},
      get goals(){return goals.slice()}}
  }
  return {create,parse,unique,limit,batchLimit,storageKey}
})()
if(typeof module!=='undefined')module.exports=GuestLibrary
