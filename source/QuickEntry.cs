using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Obj=System.Collections.Generic.Dictionary<string,object>;

sealed class QuickEntry : Form {
    static readonly Color Ink=Color.FromArgb(32,17,54);
    static readonly Color Violet=Color.FromArgb(68,33,166);
    static readonly Color Lilac=Color.FromArgb(234,228,255);
    static readonly Color Paper=Color.FromArgb(251,249,255);
    readonly ComboBox main;
    readonly ComboBox[] slots=new ComboBox[4];
    readonly Label status;
    readonly CheckBox fresh;
    readonly Button start,advanced,openFolder,clear;
    readonly PictureBox image;
    readonly ProgressBar progress;
    CancellationTokenSource cancellation;
    string destination=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"我的报告");

    Label LabelAt(string text,int y,int size,bool bold=false){
        var label=new Label{Text=text,Location=new Point(397,y),Size=new Size(496,39),UseMnemonic=false,
            Font=new Font("Microsoft YaHei UI",size,bold?FontStyle.Bold:FontStyle.Regular),
            ForeColor=bold?Ink:Color.FromArgb(87,70,115)};
        Controls.Add(label);
        return label;
    }
    Button ButtonAt(string text,int x,int y,int width,int height,bool primary=false){
        var button=new Button{Text=text,Location=new Point(x,y),Size=new Size(width,height),FlatStyle=FlatStyle.Flat,
            ForeColor=primary?Color.White:Violet,BackColor=primary?Violet:Lilac,UseVisualStyleBackColor=false,
            Font=new Font("Microsoft YaHei UI",primary?12:10,FontStyle.Bold),Cursor=Cursors.Hand};
        button.FlatAppearance.BorderSize=0;
        Controls.Add(button);
        return button;
    }
    ComboBox Field(int x,int y,int width,string description){
        var box=new ComboBox{DropDownStyle=ComboBoxStyle.DropDown,AutoCompleteSource=AutoCompleteSource.ListItems,
            AutoCompleteMode=AutoCompleteMode.Suggest,Font=new Font("Microsoft YaHei UI",11),
            ForeColor=Ink,BackColor=Color.White,Location=new Point(x,y),Width=width,DropDownWidth=Math.Max(310,width),
            MaxLength=81,AccessibleName=description};
        box.Items.AddRange(ReportReader.PresetIds());
        Controls.Add(box);
        return box;
    }
    internal QuickEntry(string[] args){
        SuspendLayout();
        AutoScaleDimensions=new SizeF(96,96);AutoScaleMode=AutoScaleMode.Dpi;
        Font=new Font("Microsoft YaHei UI",10);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Text="海斗手记 · 年度回顾";
        ClientSize=new Size(926,566);
        StartPosition=FormStartPosition.CenterScreen;
        FormBorderStyle=FormBorderStyle.FixedSingle;
        MaximizeBox=false;BackColor=Paper;ForeColor=Ink;
        image=new PictureBox{Location=Point.Empty,Size=new Size(360,566),TabStop=false,
            Image=Journal.Illustration("soloArt"),SizeMode=PictureBoxSizeMode.StretchImage};
        Controls.Add(image);
        var heading=LabelAt("和谁一起上桥？",23,22,true);heading.Height=48;
        LabelAt("输入完整游戏 ID，或从下拉列表中选择预设成员。",77,10);
        LabelAt("主账号 · 昵称#编号",118,11,true);
        main=Field(400,148,484,"主账号游戏 ID");
        LabelAt("好友 ID · 选填，最多 4 人",201,11,true);
        clear=ButtonAt("清空好友",775,194,110,30);
        for(int i=0;i<4;i++)slots[i]=Field(400+247*(i%2),237+46*(i/2),237,"好友 "+(i+1)+" 的游戏 ID");
        fresh=new CheckBox{Text="从已登录的国服游戏大厅读取新战绩",Location=new Point(398,329),Size=new Size(488,30),ForeColor=Ink};
        Controls.Add(fresh);
        start=ButtonAt("生成年度回顾  →",400,376,484,48,true);
        advanced=ButtonAt("导入和高级工具",400,438,237,37);
        openFolder=ButtonAt("我的报告",647,438,237,37);
        progress=new ProgressBar{Location=new Point(400,485),Size=new Size(484,4),Style=ProgressBarStyle.Marquee,Visible=false};
        Controls.Add(progress);
        status=LabelAt("",503,10);status.Height=59;
        main.TextChanged+=(s,e)=>RefreshHint();
        foreach(var box in slots)box.TextChanged+=(s,e)=>RefreshHint();
        fresh.CheckedChanged+=(s,e)=>RefreshHint();
        clear.Click+=(s,e)=>{foreach(var box in slots)box.Text="";RefreshHint();};
        start.Click+=Generate;
        advanced.Click+=(s,e)=>{using(var journal=new Journal())journal.ShowDialog(this);};
        openFolder.Click+=(s,e)=>{try{Directory.CreateDirectory(destination);Open(destination);}catch(Exception ex){status.Text=ex.Message;}};
        AcceptButton=start;
        FormClosing+=(s,e)=>{if(cancellation!=null)cancellation.Cancel();};
        Shown+=(s,e)=>main.Focus();
        RefreshHint();
        ResumeLayout();
    }
    protected override void Dispose(bool disposing){
        if(disposing&&image!=null&&image.Image!=null){image.Image.Dispose();image.Image=null;}
        base.Dispose(disposing);
    }
    static void Open(string path){Process.Start(new ProcessStartInfo{FileName=path,UseShellExecute=true});}
    string[] Friends(){return slots.Select(b=>b.Text.Trim()).Where(s=>s.Length>0).Select(ReportReader.CanonicalId).ToArray();}
    void RefreshHint(){
        if(status==null||cancellation!=null)return;
        if(fresh.Checked){status.Text="留空主账号可查本人。仅匹配当前大区、对你可见的战绩。";return;}
        if(main.Text.Trim().Length==0){status.Text="预设组合可离线生成。自定义 ID 需打开游戏大厅。";return;}
        try{
            var ids=ReportReader.PartyIds(main.Text,Friends());
            var built=ReportReader.PresetFor(ids);
            if(built==null){status.Text="这个 ID 不在内置档案。生成时将从本机已登录的国服大厅查询。";return;}
            var list=(object[])built["players"];
            status.Text=(ids.Length>1?ids.Length+" 人全部同队":"与预设好友同队")+"共 "+((Obj)list[0])["games"]+" 局。无需联网。";
        }catch(Exception ex){status.Text=ex.Message;}
    }
    void Busy(bool active){
        main.Enabled=advanced.Enabled=fresh.Enabled=clear.Enabled=openFolder.Enabled=!active;
        foreach(var box in slots)box.Enabled=!active;
        start.Text=active?"停止生成":"生成年度回顾  →";progress.Visible=active;
    }
    string Save(string html){
        string leaf="海斗年度回顾-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".html";
        try{Directory.CreateDirectory(destination);}
        catch(UnauthorizedAccessException){destination=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),"海斗手记");Directory.CreateDirectory(destination);}
        string file=Path.Combine(destination,leaf);
        using(var stream=new FileStream(file,FileMode.CreateNew,FileAccess.Write))
        using(var writer=new StreamWriter(stream,new UTF8Encoding(false)))writer.Write(html);
        return file;
    }
    async void Generate(object sender,EventArgs e){
        if(cancellation!=null){cancellation.Cancel();return;}
        string primary=main.Text.Trim();
        if(primary==""&&!fresh.Checked){status.Text="请选择主账号，或勾选从游戏大厅读取本人战绩。";main.Focus();return;}
        var cancel=new CancellationTokenSource();
        cancellation=cancel;
        Busy(true);
        try{
            var buddies=Friends();
            if(primary!="")primary=ReportReader.CanonicalId(primary);
            var ids=primary==""?null:ReportReader.PartyIds(primary,buddies);
            var saved=fresh.Checked||ids==null?null:ReportReader.PresetFor(ids);
            IProgress<string> update=new Progress<string>(s=>{if(cancellation==cancel)status.Text=s;});
            status.Text=saved==null?"正在读取游戏大厅…":"正在生成离线回顾…";
            var token=cancel.Token;
            var file=await Task.Run(()=>{
                string html;
                if(saved!=null)html=ReportReader.PresetHtml(saved);
                else{
                    var get=ReportReader.AutoConnect(update.Report);
                    var result=ReportReader.Read(get,1000,update.Report,token,true,true,primary,false,false,buddies.Length>0,buddies);
                    Obj party=result.ContainsKey("companion")?result["companion"] as Obj:null;
                    result.Remove("companion");
                    token.ThrowIfCancellationRequested();
                    html=ReportReader.Annual(result,party);
                }
                token.ThrowIfCancellationRequested();
                return Save(html);
            },token);
            if(!IsDisposed){
                status.Text="已生成，保存在「我的报告」。";
                try{Open(file);}catch{status.Text="已保存到 "+file;}
            }
        }catch(OperationCanceledException){status.Text="已停止。";}
        catch(ReportReader.PermissionNeeded){status.Text="游戏大厅拒绝普通权限访问。请检查客户端权限，或选择离线导入。";}
        catch(Exception ex){if(!IsDisposed)status.Text=ex.Message;}
        finally{
            cancel.Dispose();cancellation=null;
            if(!IsDisposed)Busy(false);
        }
    }
}
