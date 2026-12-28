// Offline year view. The input is JSON from the diary. Never execute imported markup.
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Web.Script.Serialization;
using Obj=System.Collections.Generic.Dictionary<string,object>;

partial class ReportReader {
    static string SafeJson(object value) {
        var json=Json();
        json.MaxJsonLength=140000000;
        return json.Serialize(value).Replace("<","\\u003c").Replace(">","\\u003e").Replace("&","\\u0026");
    }
    static string PackedResource(string name) {
        byte[] bytes=Encoding.UTF8.GetBytes(Resource(name));
        using(var target=new MemoryStream()) {
            using(var zip=new GZipStream(target,CompressionMode.Compress,true))
                zip.Write(bytes,0,bytes.Length);
            return Convert.ToBase64String(target.ToArray());
        }
    }
    static string FirstPlayer(Obj data) {
        if(data==null)return "";
        if(Str(data,"kind")!="squad")return Str(data,"player");
        var names=Val(data,"roster") as System.Collections.IEnumerable;
        return names==null?"":names.OfType<string>().FirstOrDefault()??"";
    }
    static Obj ReadBlock(string path) {
        var info=new FileInfo(path);
        if(!info.Exists || info.Length>160000000)throw new InvalidDataException("未找到报告或文件过大。");
        string html=File.ReadAllText(path,Encoding.UTF8);
        const string header="<script type=\"application/json\" id=\"data\">";
        int a=html.IndexOf(header,StringComparison.Ordinal);
        if(a<0)throw new InvalidDataException("请选择海斗手记导出的个人或多人报告。");
        int start=a+header.Length;
        int end=html.IndexOf("</script>",start,StringComparison.Ordinal);
        if(end<start || end-start>16000000)throw new InvalidDataException("没有读到完整战绩。");
        var data=Json().Deserialize<Obj>(html.Substring(start,end-start));
        var games=ListOf(Val(data,"games"));
        if(games.Length<1||games.Length>1000||FirstPlayer(data)==""||games.Any(g=>Num(g,"t")<=0 || !(Val(g,"w") is bool)))
            throw new InvalidDataException("未找到可识别的对局。");
        return data;
    }
    static object[] PublicFiles(string folder,string owner) {
        if(String.IsNullOrWhiteSpace(folder)||!Directory.Exists(folder))return new object[0];
        var index=Path.Combine(folder,"roster.json");
        if(!File.Exists(index)||!File.Exists(Path.Combine(folder,"done.json")))return new object[0];
        var roster=Json().Deserialize<Obj>(File.ReadAllText(index,Encoding.UTF8));
        if(!String.Equals(owner,Str(roster,"player"),StringComparison.OrdinalIgnoreCase))return new object[0];
        var list=new List<Obj>();
        foreach(var member in ListOf(Val(roster,"members"))){
            long number=Num(member,"number");
            if(number<1||number>5000)continue;
            var file=Path.Combine(folder,"friend-"+number.ToString("000")+".json");
            if(!File.Exists(file)||new FileInfo(file).Length>4000000)continue;
            var person=Json().Deserialize<Obj>(File.ReadAllText(file,Encoding.UTF8));
            if(number!=Num(person,"number")||Str(person,"name")=="")continue;
            var status=Str(person,"status");
            list.Add(new Obj{{"name",Str(person,"name")},{"status",status},{"games",status=="ok"?ListOf(Val(person,"games")):new Obj[0]}});
        }
        return list.ToArray();
    }
    public static string RelatedExports(string programDir,Obj source) {
        string root=Path.Combine(programDir,"好友战绩");
        if(!Directory.Exists(root)||source==null||Str(source,"demo")=="True")return "";
        foreach(var dir in Directory.EnumerateDirectories(root).OrderByDescending(x=>x)){
            string file=Path.Combine(dir,"roster.json");
            if(!File.Exists(file)||!File.Exists(Path.Combine(dir,"done.json")))continue;
            try {
                if(new FileInfo(file).Length>2000000)continue;
                var index=Json().Deserialize<Obj>(File.ReadAllText(file,Encoding.UTF8));
                if(FirstPlayer(source)==Str(index,"player"))return dir;
            }catch(InvalidOperationException){} catch(ArgumentException){} catch(IOException){}
        }
        return "";
    }
    public static string AnnualImport(string[] files,string directory) {
        Obj profile=null,team=null;
        foreach(string path in files) {
            var data=ReadBlock(path);
            if(Str(data,"kind")=="squad"){
                if(team!=null)throw new InvalidDataException("一次只能选择一份多人报告。");
                team=data;
            } else {
                if(profile!=null)throw new InvalidDataException("一次只能选择一份个人报告。");
                profile=data;
            }
        }
        if(directory=="@local")directory=RelatedExports(AppDomain.CurrentDomain.BaseDirectory,profile??team);
        return Annual(profile,team,directory);
    }
    public static string Annual(Obj profile,Obj party,string directory="") {
        var main=profile??party;
        if(main==null)throw new InvalidDataException("请选择一份战绩。");
        if(profile!=null && party!=null) {
            if(FirstPlayer(profile)!=FirstPlayer(party)||Str(profile,"demo")!=Str(party,"demo"))
                throw new InvalidDataException("两份报告的账号不一致，请选择同一账号的记录。");
            var keys=new Dictionary<long,string>();
            foreach(var g in ListOf(Val(profile,"games")))keys[Num(g,"t")]=Str(g,"h")+"-"+Str(g,"w");
            int common=0;
            foreach(var g in ListOf(Val(party,"games"))) {
                string key;
                if(!keys.TryGetValue(Num(g,"t"),out key))continue;
                var me=ListOf(Val(g,"team")).FirstOrDefault(p=>Num(p,"i")==0);
                if(key!=Str(me,"h")+"-"+Str(g,"w"))
                    throw new InvalidDataException("两份报告的同一场战绩不一致，请重新生成。");
                common++;
            }
            if(common==0)throw new InvalidDataException("两份报告的时间没有重合。");
        }
        var info=new Obj{{"profile",profile},{"party",party},{"publicData",PublicFiles(directory,FirstPlayer(main))}};
        var template=Resource("annual");
        var inserts=new Obj();
        if(profile!=null)inserts.Add("profile",PackedResource("report"));
        if(party!=null)inserts.Add("party",PackedResource("squad"));
        return template.Replace("%%TOOLS%%",SafeJson(inserts))
             .Replace("%%NAMES%%",Resource("names"))
             .Replace("%%ART%%",Artwork(party??profile,true))
             .Replace("%%RECORD%%",SafeJson(info));
    }
}
