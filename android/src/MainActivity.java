package io.github.mouseshuor.haidouwrapped;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST="appassets.androidplatform.net";
    private static final String ORIGIN="https://"+HOST;
    private static final String HOME=ORIGIN+"/index.html";
    private static final int SAVE=202;
    private static final int MAX_EXPORT=96*1024*1024;
    private WebView view;
    private AnnualSource reports;
    private final HandlerThread writerThread=new HandlerThread("ReportSave");
    private Handler writer;
    private volatile WebMessagePort port;
    private volatile boolean saving;
    private OutputStream output;
    private int written, expected;
    private String format;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        writerThread.start();
        writer=new Handler(writerThread.getLooper());
        FrameLayout root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(215,200,255));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()
                        |WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }else{
            root.setFitsSystemWindows(true);
        }
        view=new WebView(this);
        view.setBackgroundColor(Color.rgb(215,200,255));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings=view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        view.setWebViewClient(new LocalContent());
        view.setWebChromeClient(new WebChromeClient());
        reports=new AnnualSource(this,this::reply);
        root.addView(view,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if(Build.VERSION.SDK_INT>=33){
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::goBack);
        }
        view.loadUrl(HOME);
    }

    private static WebResourceResponse missing(){
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private final class LocalContent extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView sender, WebResourceRequest request){
            Uri uri=request.getUrl();
            if(!"https".equals(uri.getScheme())||!HOST.equals(uri.getAuthority())||!"GET".equals(request.getMethod()))return missing();
            String location=uri.getPath();
            if(location==null||!location.matches("/(index\\.html|recap\\.txt|[A-Za-z0-9_-]+\\.woff2|s[0-9]+-[01]\\.txt)"))return missing();
            String type=location.endsWith(".woff2")?"font/woff2":location.endsWith(".html")?"text/html":"text/plain";
            try{
                InputStream input=getAssets().open(location.substring(1));
                return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,input);
            }catch(IOException e){return missing();}
        }
        @Override public boolean shouldOverrideUrlLoading(WebView sender, WebResourceRequest request){
            Uri uri=request.getUrl();
            if(!request.isForMainFrame())return !"blob".equals(uri.getScheme())&&!"about".equals(uri.getScheme());
            if(HOME.equals(uri.toString()))return false;
            if(request.hasGesture()&&"https".equals(uri.getScheme())&&("github.com".equals(uri.getHost())||"www.haidoulab.cn".equals(uri.getHost()))){
                try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}
                catch(ActivityNotFoundException e){notice("未找到可打开链接的浏览器。");}
            }
            return true;
        }
        @Override public void onPageFinished(WebView sender,String url){
            if(!HOME.equals(url)||!HOME.equals(sender.getUrl())||isFinishing())return;
            if(port!=null)port.close();
            WebMessagePort[] pair=sender.createWebMessageChannel();
            port=pair[0];
            port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
                @Override public void onMessage(WebMessagePort receiver,WebMessage msg){
                    if(receiver!=port||msg.getData()==null)return;
                    String content=msg.getData();
                    if(content.startsWith("{")&&content.length()<=25000){
                        runOnUiThread(()->{
                            if(!isFinishing()&&!isDestroyed()&&HOME.equals(view.getUrl()))reports.accept(content);
                        });
                    }else handleExport(content);
                }
            },writer);
            sender.postWebMessage(new WebMessage("haidou-live",new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
        }
    }

    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==SAVE&&saving){
            Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            writer.post(()->{
                if(uri==null||!"content".equals(uri.getScheme())){stopExport("cancel");return;}
                try{
                    output=getContentResolver().openOutputStream(uri,"w");
                    if(output==null)throw new IOException("No target");
                    reply("file:next");
                }catch(Exception e){stopExport("error");}
            });
        }
    }
    // Only a user-selected document may be written. The page never sends a path or URI.
    private void handleExport(String text){
        try{
            if(text.startsWith("begin:")&&!saving){
                JSONObject args=new JSONObject(text.substring(6));
                format=args.getString("format");
                if(!"png".equals(format)&&!"html".equals(format))throw new IOException("Unexpected format");
                expected=args.getInt("length");
                if(expected<1||expected>MAX_EXPORT)throw new IOException("Invalid size");
                String basename=args.optString("name","海斗年度回顾").replaceAll("[^a-zA-Z0-9\\u4e00-\\u9fff _-]","").trim();
                if(basename.isEmpty())basename="海斗年度回顾";
                final String name=basename.substring(0,Math.min(65,basename.length()))+"."+format;
                final String mime="png".equals(format)?"image/png":"text/html";
                saving=true;
                written=0;
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed())return;
                    try{
                        Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(mime).putExtra(Intent.EXTRA_TITLE,name);
                        startActivityForResult(intent,SAVE);
                    }catch(ActivityNotFoundException e){writer.post(()->stopExport("error"));}
                });
            }else if(text.startsWith("chunk:")&&output!=null&&text.length()<=180000){
                byte[] bytes=Base64.decode(text.substring(6),Base64.NO_WRAP);
                if(bytes.length==0||written+bytes.length>expected)throw new IOException("Invalid chunk");
                output.write(bytes);
                written+=bytes.length;
                if(written==expected){
                    output.flush();output.close();output=null;
                    stopExport("done");
                }else reply("file:next");
            }else stopExport("error");
        }catch(Exception e){stopExport("error");}
    }
    private void stopExport(String state){
        if(output!=null)try{output.close();}catch(IOException ignored){}
        output=null;
        saving=false;
        reply("file:"+state);
        if("done".equals(state))notice("已保存到你选择的位置。");
        if("error".equals(state))notice("无法保存，请检查剩余空间或换个位置。");
    }
    private void reply(String state){
        WebMessagePort p=port;
        if(p!=null)try{p.postMessage(new WebMessage(state));}catch(IllegalStateException ignored){}
    }
    private void notice(String msg){
        runOnUiThread(()->{if(!isDestroyed())Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();});
    }
    private void goBack(){
        if(saving){notice("正在保存，请稍候。");return;}
        view.evaluateJavascript("window.haidouBack && window.haidouBack()",value->{
            if(!"true".equals(value))finish();
        });
    }
    @Override public void onBackPressed(){goBack();}
    @Override protected void onPause(){if(reports!=null)reports.pause();if(view!=null)view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(reports!=null)reports.resume();if(view!=null)view.onResume();}
    @Override protected void onDestroy(){
        if(reports!=null)reports.dispose();
        if(port!=null){port.close();port=null;}
        writer.post(()->stopExport("cancel"));
        writerThread.quitSafely();
        if(view!=null){((FrameLayout)view.getParent()).removeView(view);view.destroy();view=null;}
        super.onDestroy();
    }
}
