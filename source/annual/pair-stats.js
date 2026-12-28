const PairStats=(()=>{
  const rate=p=>p.games&&p.wins!=null?p.wins/p.games:null
  const percent=p=>rate(p)==null?'—':(100*rate(p)).toFixed(1)+'%'
  const byRate=(x,y)=>(rate(y)??-1)-(rate(x)??-1)||y.games-x.games||x.a-y.a||x.b-y.b
  const byGames=(x,y)=>y.games-x.games||byRate(x,y)
  const byWins=(x,y)=>(y.wins??-1)-(x.wins??-1)||byRate(x,y)
  function overview(pairs){
    const available=pairs.filter(p=>rate(p)!=null)
    const steady=available.filter(p=>p.games>=10)
    const favorites=steady.length?steady:available
    return {
      best:favorites.slice().sort(byRate)[0],
      frequent:available.slice().sort(byGames)[0],
      victories:available.slice().sort(byWins)[0],
      ranked:available.slice().sort(byRate),played:pairs.filter(p=>p.games>0).length
    }
  }
  return {rate,percent,byRate,byGames,byWins,overview}
})()
if(typeof module!=='undefined')module.exports=PairStats
