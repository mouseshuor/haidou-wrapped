using System;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

[assembly: AssemblyFileVersion("2.1.0.0")]
[assembly: AssemblyInformationalVersion("2.1.0")]
[assembly: AssemblyProduct("海斗年度回顾")]

namespace Haidou.Live
{
    static class Program
    {
        internal static string DataRoot=Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Haidou","Online");
        static string diagnostics;
        internal static bool Check, Diagnosing;
        internal static void Trace(string text){
            if(diagnostics!=null)try{File.AppendAllText(diagnostics,DateTime.Now.ToString("HH:mm:ss")+" "+text+Environment.NewLine);}catch{}
        }
        [STAThread]
        static int Main(string[] args)
        {
            Check=Array.IndexOf(args,"--check-ui")>=0;
            Diagnosing=Array.IndexOf(args,"--diagnose")>=0;
            if(Check||Diagnosing){
                diagnostics=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"startup.log");
                Trace("Start "+(Check?"user interface test":"app"));
            }
            AppDomain.CurrentDomain.AssemblyResolve += ReadAssembly;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                string native=Prepare();
                Start(Path.GetDirectoryName(native));
                return 0;
            }catch(Exception e){
                Trace(e.ToString());
                if(diagnostics!=null)return 1;
                MessageBox.Show("无法打开在线查询。请确认已安装 Microsoft Edge WebView2 运行时。\n"+e.GetType().Name,
                    "海斗年度回顾",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                return 1;
            }
        }
        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        static void Start(string loaderDirectory)
        {
            Microsoft.Web.WebView2.Core.CoreWebView2Environment.SetLoaderDllFolderPath(loaderDirectory);
            Application.Run(new LiveForm());
        }
        static Assembly ReadAssembly(object sender,ResolveEventArgs args)
        {
            string name=new AssemblyName(args.Name).Name;
            if(name!="Microsoft.Web.WebView2.Core"&&name!="Microsoft.Web.WebView2.WinForms")return null;
            return Assembly.Load(ReadResource(name+".dll"));
        }
        internal static Stream Open(string name)
        {
            Stream stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
            if(stream==null)throw new FileNotFoundException("Missing application resource");
            return stream;
        }
        internal static byte[] ReadResource(string name)
        {
            using(Stream source=Open(name))
            using(var bytes=new MemoryStream()){
                source.CopyTo(bytes);
                return bytes.ToArray();
            }
        }
        static string Prepare()
        {
            string[] locations={DataRoot,Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"Haidou-Data"),
                                Path.Combine(Path.GetTempPath(),"Haidou-Online-"+Environment.UserName)};
            foreach(string folder in locations){
                try{
                    DataRoot=folder;
                    string path=Extract("WebView2Loader.dll");
                    Extract("LICENSE-WebView2.txt");
                    Extract("NOTICE-WebView2.txt");
                    return path;
                }catch(UnauthorizedAccessException){ Trace("No write access to primary data location"); }
                 catch(IOException){ Trace("Could not initialize data location"); }
            }
            throw new IOException("No writable WebView2 directory");
        }
        static string Extract(string name)
        {
            Trace("Preparing "+name);
            byte[] data=ReadResource(name);
            using(var hash=SHA256.Create()){
                string digest=BitConverter.ToString(hash.ComputeHash(data)).Replace("-","");
                string folder=Path.Combine(DataRoot,"WebView2",digest);
                Directory.CreateDirectory(folder);
                string output=Path.Combine(folder,name);
                if(!File.Exists(output)){
                    using(var stream=new FileStream(output,FileMode.CreateNew,FileAccess.Write,FileShare.None))
                        stream.Write(data,0,data.Length);
                }
                using(Stream stored=File.OpenRead(output)){
                    if(BitConverter.ToString(hash.ComputeHash(stored)).Replace("-","")!=digest)
                        throw new InvalidDataException("Resource verification failed");
                }
                return output;
            }
        }
    }
}
