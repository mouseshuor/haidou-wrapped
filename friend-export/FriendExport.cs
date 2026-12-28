// Personal, read-only export. AGPL-3.0. Built on Haidou Diary 2.0 by 时雨遥香.
// The existing reader owns the local connection and the region-specific SGP client.
using System;
using System.IO;
using System.Net;
using System.Text;
using System.Windows.Forms;
using System.Drawing;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using Obj=System.Collections.Generic.Dictionary<string,object>;

partial class ReportReader {
    internal class Contact {
        public int number;
        public string name;
        public string display;
        public string uid;
        public long summoner;
        public string status;
        public Obj verified;
        public List<Obj> together=new List<Obj>();
        public Obj Summary() {
            return new Obj {{"number",number},{"name",name},{"display",display},{"status",status}};
        }
    }
    static string Display(Obj person) {
        return Str(person,"gameName","name","displayName","summonerName").Split('#')[0];
    }
    static bool GoodId(string uid) {
        return !String.IsNullOrWhiteSpace(uid) && uid.Length<=100 && uid!="-1" && uid.Trim('0','-')!="";
    }
    static string FullName(Obj person) {
        var basic=Name(person);
        if(basic.Contains("#"))return basic;
        var nick=Display(person);
        var tag=Str(person,"tagLine","gameTag","riotIdTagline");
        if(nick=="" || tag=="")return basic==""?nick:basic;
        return nick+"#"+tag;
    }
    internal static List<Contact> Friends(Obj owner,Obj roster) {
        var unique=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var output=new List<Contact>();
        foreach(var f in ListOf(Val(roster,"friends"))) {
            string uid=Str(f,"puuid"),full=FullName(f);
            long sid=Num(f,"summonerId");
            if(Same(f,owner)||String.Equals(FullName(owner),full,StringComparison.OrdinalIgnoreCase))continue;
            if(Str(f,"isBlocked","blocked").Equals("true",StringComparison.OrdinalIgnoreCase))continue;
            string key=GoodId(uid)?"p"+uid:sid>0?"s"+sid:full.Contains("#")?"n"+full:"x"+output.Count;
            if(!unique.Add(key))continue;
            output.Add(new Contact{number=output.Count+1,name=full,display=Display(f),uid=uid,summoner=sid,status="pending"});
        }
        return output;
    }
    internal static void Resolve(Contact friend,Func<string,Obj> get,Obj owner) {
        Obj player=null;
        try {
            if(GoodId(friend.uid))player=get("/lol-summoner/v2/summoners/puuid/"+Uri.EscapeDataString(friend.uid));
            else if(friend.summoner>0)player=get("/lol-summoner/v1/summoners/"+friend.summoner);
        } catch(WebException ex){if(ex.Response!=null)ex.Response.Close();}
        catch(ArgumentException){}
        if(player==null && friend.name.Contains("#")) {
            try { player=Lookup(get,friend.name,owner); }
            catch { friend.status="unverified";return; }
        }
        if(player==null || Same(owner,player)){friend.status="unverified";return;}
        var id=Str(player,"puuid");
        if(!GoodId(id) || (GoodId(friend.uid) && id!=friend.uid) ||
          (friend.summoner>0 && Num(player,"summonerId")>0 && friend.summoner!=Num(player,"summonerId"))){
            friend.status="unverified";return;
        }
        friend.uid=id;
        var full=FullName(player);
        if(full.Contains("#"))friend.name=full;
        if(Display(player)!="")friend.display=Display(player);
        if(!String.Equals(Str(player,"privacy"),"PUBLIC",StringComparison.OrdinalIgnoreCase)) {
            friend.status=String.Equals(Str(player,"privacy"),"PRIVATE",StringComparison.OrdinalIgnoreCase)?"private":"unverified";
            return;
        }
        friend.verified=player;
        friend.status="public";
    }
    internal static Obj Slim(Obj game) {
        var obj=new Obj();
        foreach(string key in new[]{"t","sec","h","w","k","d","a","dmg","taken","penta","quadra","gold","aug"})
            if(game.ContainsKey(key))obj[key]=game[key];
        return obj;
    }
    // A private friend contributes only a co-play count derived from the owner's own records.
    // Do not look up the history of a private, unknown, or mismatched player.
    internal static void JoinGames(Obj page,Obj owner,List<Contact> contacts,HashSet<long> seen) {
        foreach(var rec in ListOf(Val(page,"games"))) {
            var row=Val(rec,"json") as Obj??rec;
            if(Num(row,"queueId")!=2400 && !new[]{"KIWI","KIWI_JADE"}.Contains(Str(row,"gameMode").ToUpperInvariant()))continue;
            long start=Num(row,"gameCreation");
            if(start<=0)start=Num(row,"gameStartTimestamp");
            if(start>0&&start<10000000000L)start*=1000;
            if(start<=0 || seen.Contains(start))continue;
            var me=Me(row,owner,false);
            if(me==null||Num(me,"teamId")==0)continue;
            var team=ListOf(Val(row,"participants")).Where(p=>Num(p,"teamId")==Num(me,"teamId")).ToArray();
            if(team.Length!=5)continue;
            var length=Num(row,"gameDuration");
            if(length<=0)length=Num(me,"timePlayed");
            if(length>100000)length/=1000;
            if(length<180)continue;
            seen.Add(start);
            foreach(var player in team) {
                if(player==me)continue;
                var id=Identity(row,player);
                string uid=Str(id,"puuid");
                if(!GoodId(uid))uid=Str(player,"puuid");
                var full=FullName(id);
                var c=contacts.FirstOrDefault(f=>GoodId(uid)&&GoodId(f.uid)?f.uid==uid:
                    f.summoner>0&&Num(id,"summonerId")>0?f.summoner==Num(id,"summonerId"):
                    full.Contains("#")&&String.Equals(f.name,full,StringComparison.OrdinalIgnoreCase));
                if(c==null || c.together.Any(g=>Num(g,"t")==start))continue;
                c.together.Add(new Obj{{"t",start}});
            }
        }
    }
    static void Save(string dir,string leaf,object value) {
        string dest=Path.Combine(dir,leaf+".json");
        if(File.Exists(dest))throw new IOException("Output already exists");
        var json=Json();
        json.MaxJsonLength=48000000;
        File.WriteAllText(dest,json.Serialize(value),new UTF8Encoding(false));
    }
    static void WaitBriefly(CancellationToken cancel,int ms) {
        if(cancel.WaitHandle.WaitOne(ms))cancel.ThrowIfCancellationRequested();
    }
    static void CheckOwner(Func<string,Obj> get,Obj owner) {
        if(!Same(owner,get("/lol-summoner/v1/current-summoner")))throw new InvalidOperationException("账号已切换。");
    }
    internal static void Collect(string folder,Action<string> say,CancellationToken cancel) {
        var get=AutoConnect(say);
        var owner=get("/lol-summoner/v1/current-summoner");
        if(!GoodId(Str(owner,"puuid")))throw new InvalidOperationException();
        say("正在读取 LOL 好友名单。");
        var contacts=Friends(owner,get("/lol-chat/v1/friends"));
        if(contacts.Count==0)throw new InvalidDataException();
        CheckOwner(get,owner);
        Save(folder,"roster",new Obj{{"player",FullName(owner)},{"members",contacts.Select(c=>c.Summary()).ToArray()}});
        foreach(var c in contacts) {
            cancel.ThrowIfCancellationRequested();
            say("确认好友战绩可见范围　"+c.number+" / "+contacts.Count);
            try {Resolve(c,get,owner);} catch {c.status="unverified";c.verified=null;}
            WaitBriefly(cancel,200);
        }
        CheckOwner(get,owner);
        Save(folder,"verified",contacts.Select(c=>c.Summary()).ToArray());
        var seen=new HashSet<long>();
        string ownerSync="ok";
        try {
            var byPage=SgpPageReader(get,Str(owner,"puuid"),Str(owner,"puuid"),cancel);
            ReadSgp(owner,1000,(start,count)=>{
                var page=byPage(start,count);
                JoinGames(page,owner,contacts,seen);
                WaitBriefly(cancel,250);
                return page;
            },msg=>say("核对本人的同队场次　"+seen.Count+" 局"),cancel,false,false);
        }catch(OperationCanceledException){throw;}
        catch{ownerSync="partial";}
        CheckOwner(get,owner);
        Save(folder,"shared",new Obj{{"coverage",ownerSync},{"count",seen.Count},
            {"rows",contacts.Select(c=>new Obj{{"number",c.number},{"times",c.together.Select(g=>Num(g,"t")).ToArray()}}).ToArray()}});
        int succeeded=0;
        foreach(var c in contacts) {
            cancel.ThrowIfCancellationRequested();
            var output=c.Summary();
            if(c.status=="public" && c.verified!=null) {
                CheckOwner(get,owner);
                try {
                    var friendPage=SgpPageReader(get,Str(owner,"puuid"),c.uid,cancel);
                    var payload=ReadSgp(c.verified,1000,(start,count)=>{
                        WaitBriefly(cancel,400);
                        return friendPage(start,count);
                    },msg=>say("读取公开战绩　"+c.number+" / "+contacts.Count+"\n"+msg),cancel,false,true);
                    var relevant=ListOf(Val(payload,"games")).Select(Slim).ToArray();
                    output["scanned"]=Num(payload,"scanned");
                    output["games"]=relevant;
                    output["notes"]=Val(payload,"notes");
                    output["status"]="ok";
                    succeeded++;
                }catch(OperationCanceledException){throw;}
                catch(NoMatches){output["status"]="none";}
                catch(Exception ex){output["status"]="unavailable";output["reason"]=SafeReason(ex);}
                CheckOwner(get,owner);
                WaitBriefly(cancel,650);
            }
            Save(folder,"friend-"+c.number.ToString("000"),output);
        }
        Save(folder,"done",new Obj{{"friends",contacts.Count},{"succeeded",succeeded}});
        say("已核对 "+contacts.Count+" 位好友，其中 "+succeeded+" 位有可导出的公开海斗战绩。\n已保存在本机，可以关闭窗口。");
    }
}
class FriendWindow : Form {
    readonly Label status;
    readonly Button cancel;
    readonly CancellationTokenSource stop=new CancellationTokenSource();
    bool busy;
    public FriendWindow(){
        Text="海斗手记 · 好友战绩导出";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ClientSize=new Size(555,283);
        Font=new Font("Microsoft YaHei UI",10);
        StartPosition=FormStartPosition.CenterScreen;
        BackColor=Color.FromArgb(229,220,255);
        ForeColor=Color.FromArgb(32,19,52);
        MaximizeBox=false;
        FormBorderStyle=FormBorderStyle.FixedSingle;
        Controls.Add(new Label{Text="你和好友的海斗。",Location=new Point(24,23),Size=new Size(500,52),Font=new Font(Font.FontFamily,24,FontStyle.Bold)});
        Controls.Add(new Label{Text="仅查询本区公开战绩，不读取聊天内容，不修改好友关系。",Location=new Point(27,90),Size=new Size(505,30)});
        status=new Label{Location=new Point(27,130),Size=new Size(501,74),Text="正在检查大厅……"};
        Controls.Add(status);
        cancel=new Button{Text="停止导出",Location=new Point(350,209),Size=new Size(173,45),FlatStyle=FlatStyle.Flat,ForeColor=Color.White,BackColor=Color.FromArgb(62,32,157)};
        Controls.Add(cancel);
        cancel.Click+=(s,e)=>{if(busy){stop.Cancel();cancel.Enabled=false;}else Close();};
        FormClosing+=(s,e)=>{if(busy){stop.Cancel();e.Cancel=true;}};
        Shown+=Run;
    }
    async void Run(object sender,EventArgs args) {
        busy=true;
        var directory=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"好友战绩",DateTime.Now.ToString("yyyyMMdd-HHmmss-fff"));
        try {
            Directory.CreateDirectory(directory);
            IProgress<string> progress=new Progress<string>(s=>{if(busy)status.Text=s;});
            string last="";
            await Task.Run(()=>ReportReader.Collect(directory,msg=>{last=msg;progress.Report(msg);},stop.Token));
            status.Text=last;
        } catch(OperationCanceledException) {status.Text="已停止，已导出的文件仍在本机。";}
        catch(Exception ex) {
            string hint=ex is ReportReader.PermissionNeeded?"权限不足，请从桌面右键以管理员身份运行。":
                ex is InvalidDataException?"客户端没有返回好友，请等好友列表载入后再试。":
                "无法继续导出，请保持大厅在线，确认账号未切换后重试。";
            status.Text=hint;
            try { File.WriteAllText(Path.Combine(directory,"status.txt"),hint,new UTF8Encoding(false)); }catch{}
        } finally {busy=false;cancel.Enabled=true;cancel.Text="关闭";}
    }
    [STAThread] public static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new FriendWindow());
    }
}
