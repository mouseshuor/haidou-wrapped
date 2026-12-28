using System;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Drawing;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Haidou.Live
{
    sealed class LiveForm : Form
    {
        const string StartPage="https://haidou.example/index.html";
        const string ReportUrl="https://www.haidoulab.cn/jicha/report";
        readonly JavaScriptSerializer js=new JavaScriptSerializer{MaxJsonLength=600000};
        readonly WebView2 local=new WebView2{Dock=DockStyle.Fill};
        readonly WebView2 remote=new WebView2{Dock=DockStyle.Fill};
        readonly Form portal=new Form();
        readonly Label status=new Label();
        readonly Button cancel=ControlButton("返回");
        readonly Button saved=ControlButton("先看已保存的成员");
        readonly ZipArchive zip;
        readonly string reader;
        bool allowDismiss,ready,loaded,submitted,historyOnly,historyCleared;
        int loadId;
        static readonly Color Accent=Color.FromArgb(61,28,163);

        internal LiveForm()
        {
            Text="海斗年度回顾 · 免登录版";
            Icon=Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            StartPosition=FormStartPosition.CenterScreen;
            var space=Screen.PrimaryScreen.WorkingArea;
            Size=new Size(Math.Min(1300,space.Width-40),Math.Min(905,space.Height-54));
            MinimumSize=new Size(675,510);
            BackColor=Color.FromArgb(215,200,255);
            local.DefaultBackgroundColor=BackColor;
            Controls.Add(local);
            zip=new ZipArchive(Program.Open("portal.zip"),ZipArchiveMode.Read);
            reader=Encoding.UTF8.GetString(Asset("public-report.js"));
            SetupPortal();
            Shown+=async delegate {await Initialize();};
            FormClosed+=delegate {allowDismiss=true;portal.Dispose();zip.Dispose();};
        }
        static Button ControlButton(string label)
        {
            var button=new Button{Text=label,AutoSize=true,AutoSizeMode=AutoSizeMode.GrowAndShrink,
              FlatStyle=FlatStyle.Flat,Margin=new Padding(5,4,2,4),Padding=new Padding(8,5,8,5),
              Font=new Font("Microsoft YaHei UI",10,FontStyle.Bold),BackColor=Color.White,
              ForeColor=Color.FromArgb(51,26,123),Cursor=Cursors.Hand};
            button.FlatAppearance.BorderSize=0;
            return button;
        }
        void SetupPortal()
        {
            portal.Text="海斗实验室 · www.haidoulab.cn";
            portal.Icon=Icon;
            portal.StartPosition=FormStartPosition.CenterParent;
            portal.MinimumSize=new Size(740,545);
            portal.Size=Size;
            portal.BackColor=Color.FromArgb(237,232,255);
            var stack=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,RowCount=3,Padding=new Padding(0)};
            stack.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            stack.RowStyles.Add(new RowStyle(SizeType.Percent,100));
            stack.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            stack.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
            status.AutoSize=true;
            status.Dock=DockStyle.Fill;
            status.ForeColor=Accent;
            status.Font=new Font("Microsoft YaHei UI",10.5f,FontStyle.Bold);
            status.Padding=new Padding(14,10,14,10);
            stack.Controls.Add(status,0,0);
            stack.Controls.Add(remote,0,1);
            remote.Margin=new Padding(0);
            var buttons=new FlowLayoutPanel{AutoSize=true,Dock=DockStyle.Fill,Padding=new Padding(7,3,7,3)};
            buttons.Controls.Add(cancel);
            buttons.Controls.Add(saved);
            saved.Visible=false;
            stack.Controls.Add(buttons,0,2);
            portal.Controls.Add(stack);
            portal.FormClosing+=delegate(object sender,FormClosingEventArgs args){
                if(allowDismiss||args.CloseReason!=CloseReason.UserClosing)return;
                args.Cancel=true;
                Back();
            };
            cancel.Click+=delegate{Back();};
            saved.Click+=delegate{Notify("previous");HidePortal();};
        }
        void Back(){Notify("cancel");HidePortal();}
        async Task Initialize(){
            try{
                Program.Trace("Starting WebView2");
                var localEnv=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.DataRoot,"Report"));
                await local.EnsureCoreWebView2Async(localEnv);
                var core=local.CoreWebView2;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.AreDefaultContextMenusEnabled=false;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.IsWebMessageEnabled=true;
                core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
                core.WebResourceRequested+=Serve;
                core.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs args){
                    if(args.Uri!=StartPage)args.Cancel=true;
                };
                core.NewWindowRequested+=async delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){
                    e.Handled=true;
                    if(e.IsUserInitiated&&(e.Uri==ReportUrl||e.Uri=="https://www.haidoulab.cn/privacy"))
                        await OpenReport(e.Uri);
                };
                core.WebMessageReceived+=OnMessage;
                core.NavigationCompleted+=async delegate(object sender,CoreWebView2NavigationCompletedEventArgs evt){
                    if(ready||!evt.IsSuccess||core.Source!=StartPage)return;
                    Program.Trace("Local page ready");
                    ready=true;
                    if(Program.Check){
                        string check=await core.ExecuteScriptAsync("typeof guestQuery==='function'&&!!document.getElementById('lookup')&&!document.getElementById('login')");
                        Program.Trace("Single ID, no login: "+check);
                        Close();
                    }
                };
                Program.Trace("Local report UI ready");
                core.Navigate(StartPage);
            }catch(Exception e){
                Program.Trace(e.ToString());
                MessageBox.Show(this,"未能启动 WebView2。请安装或更新 Microsoft Edge WebView2 运行时。\n"+e.GetType().Name,Text);
                Close();
            }
        }
        byte[] Asset(string name){
            var entry=zip.GetEntry(name);
            if(entry==null)throw new FileNotFoundException(name);
            using(Stream source=entry.Open())
            using(var bytes=new MemoryStream()){
                source.CopyTo(bytes);
                return bytes.ToArray();
            }
        }
        void Serve(object sender,CoreWebView2WebResourceRequestedEventArgs e){
            Uri url;
            if(!Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out url))return;
            if(url.Scheme=="data"||url.Scheme=="blob"||url.Scheme=="about")return;
            string file=url.AbsolutePath.TrimStart('/');
            var env=local.CoreWebView2.Environment;
            if(url.Scheme!="https"||url.Host!="haidou.example"||!url.IsDefaultPort||
               e.Request.Method!="GET"||file.Contains("/")||file.Contains("..")||zip.GetEntry(file)==null||
               file.EndsWith(".js",StringComparison.OrdinalIgnoreCase)){
                e.Response=env.CreateWebResourceResponse(new MemoryStream(),404,"Not Found","Content-Type: text/plain");
                return;
            }
            string mime=file.EndsWith(".html")?"text/html; charset=utf-8":
              file.EndsWith(".woff2")?"font/woff2":"text/plain; charset=utf-8";
            e.Response=env.CreateWebResourceResponse(new MemoryStream(Asset(file)),200,"OK",
              "Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
        }
        void Reply(object value){
            if(!IsDisposed&&local.CoreWebView2!=null&&local.CoreWebView2.Source==StartPage)
                local.CoreWebView2.PostWebMessageAsString(js.Serialize(value));
        }
        void Notify(string name){Reply(new { @event=name });}
        static bool IsSource(string url){
            Uri uri;
            return Uri.TryCreate(url,UriKind.Absolute,out uri)&&uri.Scheme=="https"&&uri.IsDefaultPort&&
              uri.Host=="www.haidoulab.cn"&&uri.UserInfo==""&&uri.AbsolutePath.TrimEnd('/')=="/jicha/report";
        }
        async Task OpenReport(string pageUrl=ReportUrl,int previous=0,bool history=false){
            if(portal.Visible)return;
            int epoch=++loadId;
            loaded=false;
            submitted=false;
            historyOnly=history;
            historyCleared=false;
            saved.Visible=previous>0&&!history;
            saved.Text="先看 "+previous+" 人回顾";
            status.Text="正在打开海斗实验室的免登录年度总结。";
            portal.Show(this);
            Enabled=false;
            portal.Activate();
            try{
                if(remote.CoreWebView2==null){
                    var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.DataRoot,"AnnualSource"));
                    await remote.EnsureCoreWebView2Async(env);
                    var web=remote.CoreWebView2;
                    web.Settings.IsWebMessageEnabled=false;
                    web.Settings.AreHostObjectsAllowed=false;
                    web.Settings.IsPasswordAutosaveEnabled=false;
                    web.Settings.IsGeneralAutofillEnabled=false;
                    web.NewWindowRequested+=delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;};
                    web.PermissionRequested+=delegate(object sender,CoreWebView2PermissionRequestedEventArgs e){
                        e.State=CoreWebView2PermissionState.Deny;
                    };
                    web.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs e){
                        if(!IsSource(e.Uri)&&e.Uri!="https://www.haidoulab.cn/privacy"&&e.Uri!="about:blank")e.Cancel=true;
                    };
                    web.NavigationCompleted+=delegate(object sender,CoreWebView2NavigationCompletedEventArgs e){
                        if(!portal.Visible||web.Source=="about:blank")return;
                        if(e.IsSuccess&&IsSource(web.Source))loaded=true;
                        else if(!e.IsSuccess&&e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled)Notify("network");
                    };
                }
                if(epoch==loadId&&portal.Visible)remote.CoreWebView2.Navigate(pageUrl);
            }catch(Exception ex){
                Program.Trace("Source initialization error: "+ex.GetType().Name);
                Notify("network");
                HidePortal();
            }
        }
        void HidePortal(){
            ++loadId;
            loaded=false;
            if(remote.CoreWebView2!=null){
                remote.CoreWebView2.Stop();
                remote.CoreWebView2.Navigate("about:blank");
            }
            Enabled=true;
            portal.Hide();
            Activate();
        }
        async Task Read(Dictionary<string,object> args){
            int request=Convert.ToInt32(args["request"]);
            int epoch=loadId;
            object value=new {state="loading"};
            var client=remote.CoreWebView2;
            if(loaded&&client!=null&&portal.Visible&&IsSource(client.Source)){
                var options=(Dictionary<string,object>)args["params"];
                string operation=Convert.ToString(options["op"]);
                if(historyOnly!=(operation=="history"||operation=="clearHistory"))throw new InvalidDataException();
                if(operation=="clearHistory"){
                    if(historyCleared){Reply(new {@event="reply",request=request,value=new {state="historyManual"}});return;}
                    historyCleared=true;
                }
                if(operation=="submit"){
                    if(submitted){Reply(new {@event="reply",request=request,value=new {state="waiting"}});return;}
                    submitted=true;
                }
                string json=js.Serialize(options).Replace("\u2028","\\u2028").Replace("\u2029","\\u2029");
                if(json.Length>800)throw new InvalidDataException();
                string code="(function(){'use strict';\n"+reader+"\nreturn readGuestReport("+json+");})()";
                string result=await client.ExecuteScriptAsync(code);
                if(epoch!=loadId||!portal.Visible||!IsSource(client.Source))return;
                if(!String.IsNullOrEmpty(result)&&result.Length<=300000)value=js.DeserializeObject(result);
            }
            Reply(new {@event="reply",request=request,value=value});
        }
        async void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
            if(e.Source!=StartPage||local.CoreWebView2.Source!=StartPage)return;
            try{
                string content=e.TryGetWebMessageAsString();
                if(String.IsNullOrEmpty(content)||content.Length>4096)return;
                var data=js.Deserialize<Dictionary<string,object>>(content);
                switch((string)data["cmd"]){
                    case "open":
                        int previous=data.ContainsKey("previous")?Convert.ToInt32(data["previous"]):0;
                        bool history=data.ContainsKey("history")&&Convert.ToBoolean(data["history"]);
                        await OpenReport(ReportUrl,Math.Max(0,Math.Min(10,previous)),history);
                        break;
                    case "read":await Read(data);break;
                    case "hide":HidePortal();break;
                    case "progress":if(portal.Visible)status.Text=Convert.ToString(data["text"]);break;
                }
            }catch(Exception ex){
                Program.Trace("Report event error: "+ex.GetType().Name);
                Notify("network");
            }
        }
    }
}
