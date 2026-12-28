using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using Obj=System.Collections.Generic.Dictionary<string,object>;

partial class ReportReader {
    public static string CanonicalId(string text) {
        var pieces=(text??"").Trim().Normalize().Replace('＃','#').Split('#');
        if(pieces.Length!=2||pieces.Any(s=>String.IsNullOrWhiteSpace(s)||s.Length>64||
                s.Any(ch=>Char.IsControl(ch)||ch=='<'||ch=='>'))||pieces[1].Trim().Length>16||
                pieces[1].Trim().Any(Char.IsWhiteSpace))
            throw new InvalidDataException("请填写完整的游戏 ID，例如「昵称#编号」。");
        return pieces[0].Trim()+"#"+pieces[1].Trim();
    }
    public static string[] PartyIds(string main,IEnumerable<string> buddies) {
        var ids=new List<string>{CanonicalId(main)};
        ids.AddRange(buddies.Where(s=>!String.IsNullOrWhiteSpace(s)).Select(CanonicalId));
        if(ids.Count>5)throw new InvalidDataException("一队最多 5 人。");
        if(ids.Distinct(StringComparer.OrdinalIgnoreCase).Count()!=ids.Count)
            throw new InvalidDataException("有重复的游戏 ID，请每人只选择一次。");
        return ids.ToArray();
    }
    static string[] NamesOf(Obj obj,string key) {
        return (Val(obj,key) as System.Collections.IEnumerable??new object[0]).OfType<string>().ToArray();
    }
    public static readonly Lazy<Obj> BuiltIn=new Lazy<Obj>(()=>Json().Deserialize<Obj>(Resource("preset")));
    public static string[] PresetIds() { return NamesOf(BuiltIn.Value,"roster"); }

    // Each lookup returns only its requested slice. The public table stores totals,
    // never an individual's unfiltered history or a lookup credential.
    public static Obj PresetFor(string[] ids) {
        var roster=PresetIds();
        int[] indices=ids.Select(id=>Array.FindIndex(roster,s=>String.Equals(id,s,StringComparison.OrdinalIgnoreCase))).ToArray();
        if(indices.Any(i=>i<0))return null;
        var ordered=indices.OrderBy(n=>n).ToArray();
        string selector=String.Join("-",ordered);
        var saved=Val(Val(BuiltIn.Value,"combos") as Obj,selector) as Obj;
        if(saved==null)throw new InvalidDataException("预设中没有这组人全部同队的记录。换个组合，或改从游戏大厅读取。");
        var people=ListOf(Val(saved,"players"));
        if(people.Length!=ids.Length)throw new InvalidDataException("只有一局共同记录，未公开单局数据。可以从游戏大厅读取。");
        return new Obj{{"edition","group"},{"year",Num(BuiltIn.Value,"year")},{"origin","WeGame"},
            {"scope",ids.Length>1?"intersection":"group"},
            {"players",indices.Select(index=>people[Array.IndexOf(ordered,index)]).ToArray()}};
    }
    public static string PresetHtml(Obj summary) {
        var art=new HashSet<string>();
        foreach(var person in ListOf(Val(summary,"players"))){
            art.Add(Str(Val(person,"main") as Obj,"id"));
            art.Add(Str(Val(person,"award") as Obj,"h"));
        }
        return Resource("annual").Replace("%%TOOLS%%","{}").Replace("%%NAMES%%",Resource("names"))
            .Replace("%%ART%%",Artwork(summary,true,art)).Replace("%%RECORD%%",SafeJson(summary));
    }
    // Called before returning any result from the ID-based reader. Opponents and
    // non-selected teammates have no name or ID in the exported report.
    internal static Obj FilterLineup(Obj profile,string[] buddies) {
        if(buddies==null)return profile;
        var owner=Str(profile,"player");
        var ids=PartyIds(owner,buddies);
        var labels=ids.Select(id=>id.Split('#')[0]).ToArray();
        var duplicates=new HashSet<string>(labels.GroupBy(s=>s,StringComparer.OrdinalIgnoreCase)
            .Where(g=>g.Count()>1).Select(g=>g.Key),StringComparer.OrdinalIgnoreCase);
        for(int i=0;i<labels.Length;i++)if(duplicates.Contains(labels[i]))labels[i]+=" · "+(i+1);
        var source=Val(profile,"companion") as Obj;
        var selected=new List<Obj>();
        var matched=new HashSet<long>();
        if(buddies.Length>0) {
            if(source==null)throw new InvalidDataException("缺少同队阵容。请确认本机大厅已就绪，或导入多人战绩。");
            var roster=NamesOf(source,"roster");
            var map=new Dictionary<long,int>();
            for(int i=0;i<ids.Length;i++){
                var slots=Enumerable.Range(0,roster.Length).Where(n=>String.Equals(roster[n].Trim().Normalize(),ids[i],StringComparison.OrdinalIgnoreCase)).ToArray();
                if(slots.Length!=1)throw new InvalidDataException("未能在该账号的队友中确认「"+labels[i]+"」，请核对编号和同队记录。");
                map.Add(slots[0],i);
            }
            foreach(var game in ListOf(Val(source,"games"))){
                var team=ListOf(Val(game,"team")).Where(p=>map.ContainsKey(Num(p,"i"))).ToArray();
                if(team.Select(p=>Num(p,"i")).Distinct().Count()!=ids.Length||team.Length!=ids.Length)continue;
                var members=new List<Obj>();
                foreach(var p in team){
                    var row=new Obj(p);
                    row["i"]=map[Num(p,"i")];
                    members.Add(row);
                }
                long time=Num(game,"t");
                if(!matched.Add(time))throw new InvalidDataException("出现重复时间的对局，无法安全合并。");
                selected.Add(new Obj{{"t",time},{"w",Val(game,"w")},{"sec",Num(game,"sec")},{"team",members},
                  {"max",Val(game,"max")},{"vs",new int[0]}});
            }
            if(selected.Count==0)throw new NoMatches("未找到所有所选成员同时在一队的海斗。可减少好友或更换主账号。");
        }
        var games=new List<Obj>();
        var allowedKeys=new[]{"t","sec","h","w","k","d","a","dmg","taken","penta","quadra","gold","aug","board"};
        foreach(var row in ListOf(Val(profile,"games"))){
            if(buddies.Length>0&&!matched.Contains(Num(row,"t")))continue;
            var clean=new Obj();
            foreach(var key in allowedKeys)if(row.ContainsKey(key))clean[key]=row[key];
            clean["mates"]=labels.Skip(1).ToArray();
            games.Add(clean);
        }
        if(games.Count==0||buddies.Length>0&&games.Count!=selected.Count)
            throw new InvalidDataException("共同对局不完整，未生成报告。");
        var result=new Obj{{"player",labels[0]},{"games",games},{"demo",false},{"source",Str(profile,"source")},
            {"scanned",Num(profile,"scanned")},{"notes",new string[0]}};
        if(selected.Count>0)result["companion"]=new Obj{{"kind","squad"},{"roster",labels},{"games",selected},
            {"scanned",Num(profile,"scanned")},{"demo",false},{"source",Str(profile,"source")},{"notes",new string[0]}};
        return result;
    }
}
