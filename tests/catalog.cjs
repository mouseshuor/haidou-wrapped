// Only for exercising the legacy aggregate reader. The app never imports this file.
const H=require('../web/records.js')
const {fictionalSeason}=require('../examples/season.cjs')
const people=fictionalSeason()
const db=new H.Records()
const roster=people.map((_,i)=>'样例角色'+i+'#'+String(100+i))
for(const [i,person] of people.entries()){
  for(const game of person.games)db.put(roster[i],game,game)
}
const catalog=H.buildCatalog(db,roster,2026,true)
module.exports={db,catalog}
