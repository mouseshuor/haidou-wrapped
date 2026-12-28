// Deterministic, fictional season. No file imports, lookup requests or game tags.
// Build the same single-player and party summaries the clients render after a lookup.
const H = require('../web/records.js')
const GuestSeason = require('../guest/data.js')

const YEAR = 2026
const players = [
  {name:'玩家 A', main:222, kills:9,  assists:9,  damage:33000, pool:37},
  {name:'玩家 B', main:412, kills:2,  assists:26, damage:12000, pool:24},
  {name:'玩家 C', main:17,  kills:6,  assists:15, damage:24500, pool:19},
  {name:'玩家 D', main:157, kills:13, assists:7,  damage:29000, pool:33},
  {name:'玩家 E', main:103, kills:7,  assists:14, damage:27000, pool:56},
  {name:'玩家 F', main:145, kills:8,  assists:12, damage:26000, pool:31}
]
const champions = [
  22, 145, 17, 901, 222, 103, 157, 412, 51, 81, 37, 99, 202, 111, 40, 13, 64, 4, 21,
  48, 55, 98, 86, 105, 6, 75, 32, 1, 267, 238, 7, 25, 43, 89, 62, 15, 161, 26, 41,
  164, 101, 92, 112, 18, 84, 11, 67, 50, 96, 57, 23, 54, 5, 117, 44, 69, 10, 16
]

function fictionalSeason(){
  let seed = 8725
  function random(bound){
    seed = (seed * 16807) % 2147483647
    return Math.floor(seed / 2147483647 * bound)
  }
  const members = players.map(p=>({id:p.name, year:YEAR, games:[]}))
  const lineups = [
    [0,1], [0,1,2], [0,1], [0,3], [0,4], [0,1,3,4], [0,2],
    [0], [1], [2], [3], [4], [0,1,2,3,4], [2,3], [1,4], [2,4], [3,4],
    [0,1,5], [1,3,5], [2,4,5], [5], [0,5]
  ]
  for(let day=0; day<355; day++){
    const date = new Date(Date.UTC(YEAR,0,1+day))
    const summer = date.getUTCMonth()===7
    if(random(100)>(summer ? 85 : 52))continue
    const count = 1 + random(summer ? 6 : 4)
    const hour = [12,16,18,19,20,20,21,21,21][random(9)]
    const start = date.getTime()+((hour-8)*60+random(16))*60000
    const group = lineups[random(lineups.length)]
    for(let i=0; i<count; i++){
      const t = start+i*26*60000
      const sec = 660+random(731)
      const w = random(100)<(group.includes(2)&&group.includes(3) ? 73 : 52)
      const playing = new Set()
      for(const index of group){
        const p = players[index]
        let hero = random(100)<19 ? p.main : champions[random(p.pool)]
        while(playing.has(hero))hero=champions[random(p.pool)]
        playing.add(hero)
        const k = p.kills+random(11)
        const d = 3+random(w ? 9 : 14)
        const a = p.assists+random(15)
        const dmg = Math.round((p.damage+random(24000))*sec/1080/100)*100
        members[index].games.push({t,sec,w,h:hero,k,d,a,dmg})
      }
    }
  }
  return members
}

function buildExamples(){
  const members=fictionalSeason()
  const accounts=new Map(members.map(person=>[H.key(person.id),person]))
  function summarize(selected){
    const {report}=GuestSeason.makeSession(accounts,selected.map(person=>person.id))
    report.example=true
    report.origin='模拟数据'
    return report
  }
  return {solo:summarize(members.slice(0,1)),squad:summarize(members)}
}

module.exports={buildExamples, fictionalSeason}
