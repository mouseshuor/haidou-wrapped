using System;
using System.Threading;
using System.Threading.Tasks;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Collections.Generic;
using Obj=System.Collections.Generic.Dictionary<string,object>;

class Journal : Form {
    static readonly Color bg=Color.FromArgb(253,252,255);
    static readonly Color panel=Color.FromArgb(239,234,251);
    static readonly Color accent=Color.FromArgb(32,19,52);
    static readonly Color muted=Color.FromArgb(91,80,116);
    static readonly Color violet=Color.FromArgb(62,32,157);
    Button start,sample,folder,merge;
    Label status,selection;
    CheckBox hide,fullYear;
    ProgressBar busy;
    CancellationTokenSource stop;
    string reports=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"我的报告");
    readonly int[] limits={1000,300,100,20};
    Button[] ranges=new Button[4];
    int limit;
    TextBox query;
    bool squad;
    Button solo,group;
    PictureBox art;
    Image personalArt,partyArt;
    internal static Image Illustration(string name){
        using(var s=typeof(Journal).Assembly.GetManifestResourceStream(name))
        using(var src=Image.FromStream(s))return new Bitmap(src);
    }
    protected override void Dispose(bool disposing){
        if(disposing&&personalArt!=null){personalArt.Dispose();partyArt.Dispose();personalArt=partyArt=null;}
        base.Dispose(disposing);
    }
    class Pebble:Button {
        bool hover,pressed;
        public Pebble(){FlatStyle=FlatStyle.Flat;FlatAppearance.BorderSize=0;SetStyle(ControlStyles.UserPaint|ControlStyles.AllPaintingInWmPaint|ControlStyles.OptimizedDoubleBuffer,true);}
        protected override void OnMouseEnter(EventArgs e){hover=true;Invalidate();base.OnMouseEnter(e);}
        protected override void OnMouseLeave(EventArgs e){hover=pressed=false;Invalidate();base.OnMouseLeave(e);}
        protected override void OnMouseDown(MouseEventArgs e){pressed=true;Invalidate();base.OnMouseDown(e);}
        protected override void OnMouseUp(MouseEventArgs e){pressed=false;Invalidate();base.OnMouseUp(e);}
        protected override void OnPaint(PaintEventArgs e){
            Graphics g=e.Graphics;g.Clear(bg);g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            int d=(int)(Height*.40),w=Width-2,h=Height-3,dy=pressed?2:0;
            using(var shape=new System.Drawing.Drawing2D.GraphicsPath()){
                shape.AddArc(1,dy,d,d,180,90);shape.AddArc(w-d,dy,d,d,270,90);
                shape.AddArc(w-d,h-d+dy,d,d,0,90);shape.AddArc(1,h-d+dy,d,d,90,90);shape.CloseFigure();
                Color fill=!Enabled?panel:(hover?ControlPaint.Light(BackColor,.16f):BackColor);
                using(var b=new SolidBrush(fill))g.FillPath(b,shape);
                if(Focused&&ShowFocusCues)using(var pen=new Pen(Color.FromArgb(154,124,240),2))g.DrawPath(pen,shape);
            }
            TextRenderer.DrawText(g,Text,Font,new Rectangle(0,dy,Width,h),Enabled?ForeColor:muted,TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPrefix|TextFormatFlags.SingleLine);
        }
    }
    Label Caption(string t,int x,int y,int w,int h,float size=10,bool bold=false){
        var l=new Label{Text=t,Location=new Point(x,y),Size=new Size(w,h),ForeColor=bold?accent:muted,Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular),UseMnemonic=false,AutoEllipsis=true};
        Controls.Add(l);return l;
    }
    Button ActionButton(string text,int x,int y,int width,int height=44,bool main=false){
        var b=new Pebble{Text=text,Location=new Point(x,y),Size=new Size(width,height),BackColor=main?violet:panel,ForeColor=main?Color.White:accent,Cursor=Cursors.Hand,Font=new Font("Microsoft YaHei UI",main?12:10,FontStyle.Bold)};
        Controls.Add(b);return b;
    }
    void Choose(int value){
        limit=value;
        for(int i=0;i<limits.Length;i++){
            bool active=limits[i]==value;
            ranges[i].BackColor=active?accent:panel;ranges[i].ForeColor=active?Color.White:accent;
            ranges[i].Text=(active?"✓ ":"")+limits[i]+" 局";
            ranges[i].AccessibleName=(active?"已选 ":"")+"最近 "+limits[i]+" 局";
        }
        selection.Text="最近 "+value+" 局";
    }
    void Mode(bool multi){
        squad=multi;art.Image=multi?partyArt:personalArt;
        solo.BackColor=multi?panel:accent;group.BackColor=multi?accent:panel;
        solo.ForeColor=multi?accent:Color.White;group.ForeColor=multi?Color.White:accent;
        foreach(Control c in Controls){
            if(c.Tag as string=="solo")c.Visible=!multi;
            if(c.Tag as string=="group")c.Visible=multi;
        }
        fullYear.Visible=!multi;
        status.Text=multi?"仅用当前账号的战绩。生成后可在封面选择队友，切换组合。":"查本人可同时生成同队回顾。也可选择已有报告，离线生成年度回顾。";
    }
    internal Journal(int initial=1000,bool privateMode=false,bool once=false,string target="",bool annual=true,bool multi=false){
        SuspendLayout();Font=new Font("Microsoft YaHei UI",10);AutoScaleDimensions=new SizeF(96,96);AutoScaleMode=AutoScaleMode.Dpi;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);Text="海斗手记   ·   年度回顾";ClientSize=new Size(850,566);BackColor=bg;ForeColor=accent;MaximizeBox=false;FormBorderStyle=FormBorderStyle.FixedSingle;StartPosition=FormStartPosition.CenterScreen;
        personalArt=Illustration("soloArt");partyArt=Illustration("partyArt");
        art=new PictureBox{Size=new Size(360,566),Location=Point.Empty,SizeMode=PictureBoxSizeMode.StretchImage,TabStop=false};
        Controls.Add(art);
        Caption("海斗年度回顾",393,27,361,39,16,true);
        Caption("国服",758,37,63,23,9,true).TextAlign=ContentAlignment.TopRight;
        solo=ActionButton("个人报告",396,82,202);group=ActionButton("多人开黑   ·   2–5 人",610,82,206);
        solo.Click+=(s,e)=>Mode(false);group.Click+=(s,e)=>Mode(true);
        Caption("游戏 ID",394,145,84,24,10,true).Tag="solo";
        Caption("留空查自己，查同区公开战绩可填「名字#编号」",474,147,345,24,9).Tag="solo";
        var box=new Panel{Location=new Point(396,175),Size=new Size(420,40),BackColor=panel,Tag="solo"};
        query=new TextBox{Text=target,MaxLength=65,BorderStyle=BorderStyle.None,Font=new Font("Microsoft YaHei UI",11),ForeColor=accent,BackColor=panel,Location=new Point(12,8),Width=395,AccessibleName="完整 Riot ID，留空查当前账号"};
        box.Click+=(s,e)=>query.Focus();box.Controls.Add(query);Controls.Add(box);
        Caption("本人 ＋ 1～4 位队友",394,145,421,26,11,true).Tag="group";
        Caption("从你的海斗记录里选人，只统计所有选中成员在同一队的场次。",394,177,424,48,9.6f).Tag="group";
        Caption("全模式查询范围",394,236,200,25,10,true);
        selection=Caption("",625,236,192,26,10,true);selection.TextAlign=ContentAlignment.TopRight;selection.ForeColor=violet;
        for(int i=0;i<limits.Length;i++){
            var n=limits[i];var item=ActionButton("",396+107*i,268,99,41);
            item.Click+=(s,e)=>Choose(n);ranges[i]=item;
        }
        Choose(initial);
        fullYear=new CheckBox{Text=" 另查今年的相遇记录，不影响上面的统计范围",Location=new Point(398,322),Size=new Size(420,27),Checked=annual,Cursor=Cursors.Hand};Controls.Add(fullYear);
        Caption("可搜索队友，也可以一键选出最常同队的组合。",395,325,421,27,9.5f).Tag="group";
        hide=new CheckBox{Text=" 隐去本人和队友昵称",Location=new Point(398,353),Size=new Size(420,27),Checked=privateMode,Cursor=Cursors.Hand};Controls.Add(hide);
        start=ActionButton("生成年度回顾   →",396,395,420,51,true);
        sample=ActionButton("看示例",396,455,115,40);
        merge=ActionButton("导入已有报告",521,455,166,40);
        folder=ActionButton("我的报告",697,455,119,40);
        busy=new ProgressBar{Location=new Point(396,501),Size=new Size(420,4),Style=ProgressBarStyle.Marquee,Visible=false};Controls.Add(busy);
        status=Caption("",394,513,425,49,9);
        Mode(multi);


    start.Click+=Generate;sample.Click+=(s,e)=>{try{ShowReport(ReportReader.Json().Deserialize<Obj>(ReportReader.Resource(squad?"squadDemo":"demo")),true);}catch(Exception ex){status.Text=ex.Message;}};
        merge.Click+=Import;
        folder.Click+=(s,e)=>{try{Directory.CreateDirectory(reports);Open(reports);}catch(Exception ex){status.Text=ex.Message;}};
        FormClosing+=(s,e)=>{if(stop!=null)stop.Cancel();};AcceptButton=start;ResumeLayout();
        if(once)Shown+=(s,e)=>start.PerformClick();
    }
    void Toggle(bool enabled){
        solo.Enabled=group.Enabled=sample.Enabled=merge.Enabled=hide.Enabled=query.Enabled=fullYear.Enabled=enabled;
        foreach(var b in ranges)b.Enabled=enabled;
    }

    static void Open(string file){Process.Start(new ProcessStartInfo{FileName=file,UseShellExecute=true});}
    async void Import(object sender,EventArgs args) {
        using(var dialog=new OpenFileDialog{Filter="海斗手记原版报告|*.html",Multiselect=true,Title="选择一份个人报告或多人报告，也可同时选择两份"}){
            if(dialog.ShowDialog()!=DialogResult.OK)return;
            string[] sources=dialog.FileNames;
            string dir=AppDomain.CurrentDomain.BaseDirectory;
            var allowFriends=false;
            if(Directory.Exists(Path.Combine(dir,"好友战绩"))){
                allowFriends=MessageBox.Show("合并本机已导出的同账号好友战绩？","好友回顾",MessageBoxButtons.YesNo)==DialogResult.Yes;
            }
            try {
                Toggle(false);start.Enabled=false;busy.Visible=true;status.Text="正在整理已有战绩……";
                string html=await Task.Run(()=>ReportReader.AnnualImport(sources,allowFriends?"@local":""));
                Directory.CreateDirectory(reports);
                string file=Path.Combine(reports,"海斗年度回顾-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".html");
                File.WriteAllText(file,html,new UTF8Encoding(false));
                status.Text="已保存到「我的报告」。";
                Open(file);
            } catch(Exception ex){status.Text="导入失败。"+ex.Message;}
            finally{Toggle(true);start.Enabled=true;busy.Visible=false;}
        }
    }
    void ShowReport(Obj data,bool demo){
        Obj party=squad?data:null;
        if(data.ContainsKey("companion")){ party=data["companion"] as Obj;data.Remove("companion"); }
        string directory=!hide.Checked&&!demo&&query.Text.Trim()==""?
            ReportReader.RelatedExports(AppDomain.CurrentDomain.BaseDirectory,data):"";
        string html=ReportReader.Annual(squad?null:data,party,directory);
        string leaf=(squad?"多人开黑-":"")+(demo?"模拟示例-":"海斗手记-")+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".html";
        string path=Path.Combine(reports,leaf);
        try {Directory.CreateDirectory(reports);File.WriteAllText(path,html,new UTF8Encoding(false));}
        catch(UnauthorizedAccessException){
            using(var dialog=new SaveFileDialog{Title="选择报告保存位置",FileName=leaf,Filter="HTML 报告|*.html"}){
                if(dialog.ShowDialog()!=DialogResult.OK){status.Text="已取消保存。";return;}
                path=dialog.FileName;File.WriteAllText(path,html,new UTF8Encoding(false));reports=Path.GetDirectoryName(path);
            }
        }
        status.Text=(demo?"模拟示例":(data["source"]+" 读取 "+data["scanned"]+" 局，统计 "+((List<Obj>)data["games"]).Count+" 局海斗"))+"。已保存到 "+path;
        try{Open(path);}catch{status.Text="报告已保存，请从报告目录用浏览器打开 "+Path.GetFileName(path);}
    }
    async void Generate(object sender,EventArgs e) {
        if(stop!=null){stop.Cancel();status.Text="正在停止查询……";return;}
        string requested=squad?"":query.Text.Trim();bool annual=!squad&&fullYear.Checked;
        if(requested!="" && requested.Replace('＃','#').Split('#').Length!=2){status.Text="请填写「名字#编号」，或清空输入框查自己。";return;}
        stop=new CancellationTokenSource();var token=stop.Token;
        start.Text="停止查询";Toggle(false);busy.Visible=true;status.Text="正在连接本机客户端……";
        try{
            IProgress<string> progress=new Progress<string>(s=>{if(stop!=null&&!token.IsCancellationRequested)status.Text=s;});
            bool companion=!squad&&!hide.Checked&&requested=="";
            var data=await Task.Run(()=>ReportReader.Read(ReportReader.AutoConnect(progress.Report),limit,progress.Report,token,true,true,requested,annual,squad,companion));
            token.ThrowIfCancellationRequested();
            if(hide.Checked&&squad)ReportReader.HideSquad(data);
            else if(hide.Checked){
                data["player"]="匿名召唤师";
                var map=new Dictionary<string,string>();
                foreach(var row in (List<Obj>)data["games"]){
                    var names=(string[])row["mates"];
                    for(int i=0;i<names.Length;i++){
                        string who=names[i];
                        if(!map.ContainsKey(who))map.Add(who,"搭子 "+(map.Count+1).ToString("00"));
                        names[i]=map[who];
                    }
                }
            }
            ShowReport(data,false);
        }catch(ReportReader.PermissionNeeded ex){
            status.Text=ex.Message;
            if(MessageBox.Show("已找到游戏大厅，但普通权限读不到连接信息。是否授权「海斗手记 · 雪桥回顾」以管理员身份重新打开，并继续本次查询？","连接游戏客户端",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
            try{
                Process.Start(new ProcessStartInfo(Application.ExecutablePath,"--once "+limit+" "+(hide.Checked?"hide":"show")+" "+(annual?"year":"range")+" id"+Convert.ToBase64String(Encoding.UTF8.GetBytes(requested))+(squad?" squad":" solo")){UseShellExecute=true,Verb="runas"});
                BeginInvoke(new Action(Close));
            }catch(System.ComponentModel.Win32Exception){status.Text="未取得授权，未生成报告。";}
        }catch(OperationCanceledException){status.Text="查询已停止，未生成报告。";}
        catch(Exception ex){status.Text="生成失败。"+ex.Message;}
        finally{stop.Dispose();stop=null;start.Text="生成年度回顾   →";Toggle(true);busy.Visible=false;}
    }
    [STAThread] static void Main(string[] args){
        if(args.Length>=4 && args[0]=="--album"){
            try {
                string html=ReportReader.AnnualImport(new List<string>(args).GetRange(3,args.Length-3).ToArray(),args[2]=="-"?"":args[2]);
                using(var file=new FileStream(args[1],FileMode.CreateNew,FileAccess.Write))
                using(var writer=new StreamWriter(file,new UTF8Encoding(false)))writer.Write(html);
            }catch { Environment.ExitCode=2; }
            return;
        }
        int limit=1000;
        bool once=(args.Length==5||args.Length==6) && args[0]=="--once" && Int32.TryParse(args[1],out limit) && Array.IndexOf(new[]{1000,300,100,20},limit)>=0;
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        string id="";if(once){try{id=Encoding.UTF8.GetString(Convert.FromBase64String(args[4].Substring(2)));}catch{return;}}
        if(once)Application.Run(new Journal(limit,args[2]=="hide",true,id,args[3]=="year",args.Length==6&&args[5]=="squad"));
        else if(args.Length>0&&args[0]=="--advanced")Application.Run(new Journal());
        else Application.Run(new QuickEntry(args));
    }
}
