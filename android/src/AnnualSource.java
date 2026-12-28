package io.github.mouseshuor.haidouwrapped;

import android.app.Activity;
import android.app.Dialog;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.view.Gravity;
import android.view.WindowInsets;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.IOException;
import java.util.function.Consumer;

/** An isolated, visible guest form with no native interface attached to the remote site. */
final class AnnualSource {
    private static final String SOURCE="https://www.haidoulab.cn/jicha/report";
    private final Activity activity;
    private final Consumer<String> reply;
    private Dialog dialog;
    private TextView progress;
    private WebView page;
    private String reader;
    private int generation;
    private boolean loaded;
    private boolean submitted;
    private boolean historyOnly, historyCleared;
    private int previous;

    AnnualSource(Activity activity,Consumer<String> reply){
        this.activity=activity;
        this.reply=reply;
    }
    private int dp(int n){return Math.round(n*activity.getResources().getDisplayMetrics().density);}
    private static boolean allowed(String url){
        if(url==null)return false;
        Uri uri=Uri.parse(url);
        return "https".equals(uri.getScheme())&&"www.haidoulab.cn".equals(uri.getHost())&&
          uri.getUserInfo()==null&&(uri.getPort()==-1||uri.getPort()==443)&&
          ("/jicha/report".equals(uri.getPath())||"/jicha/report/".equals(uri.getPath()));
    }
    private void create()throws IOException{
        try(InputStream in=activity.getAssets().open("public-report.js")){
            byte[] buffer=new byte[8192];
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            for(int n;(n=in.read(buffer))>0;)bytes.write(buffer,0,n);
            reader=bytes.toString("UTF-8");
        }
        dialog=new Dialog(activity,android.R.style.Theme_Material_Light_NoActionBar);
        dialog.setCanceledOnTouchOutside(false);
        dialog.setOnCancelListener(d->close());
        LinearLayout stack=new LinearLayout(activity);
        stack.setOrientation(LinearLayout.VERTICAL);
        stack.setBackgroundColor(Color.rgb(239,232,255));
        if(Build.VERSION.SDK_INT>=30){
            dialog.getWindow().setDecorFitsSystemWindows(false);
            stack.setOnApplyWindowInsetsListener((view,insets)->{
                android.graphics.Insets safe=insets.getInsets(WindowInsets.Type.systemBars()
                        |WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                view.setPadding(safe.left,safe.top,safe.right,safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }else stack.setFitsSystemWindows(true);
        LinearLayout bar=new LinearLayout(activity);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        int purple=Color.rgb(58,26,151);
        Button close=new Button(activity);
        close.setText("返回");
        close.setTextSize(14);
        close.setTextColor(purple);
        close.setBackgroundColor(Color.TRANSPARENT);
        close.setOnClickListener(v->close());
        bar.addView(close,new LinearLayout.LayoutParams(dp(68),dp(47)));
        TextView site=new TextView(activity);
        site.setText("海斗实验室  ·  www.haidoulab.cn");
        site.setTypeface(Typeface.DEFAULT_BOLD);
        site.setTextSize(14);
        site.setTextColor(purple);
        bar.addView(site,new LinearLayout.LayoutParams(0,-2,1));
        if(previous>0&&!historyOnly){
            Button saved=new Button(activity);
            saved.setText("先看 "+previous+" 人");
            saved.setTextSize(13);
            saved.setTextColor(purple);
            saved.setBackgroundColor(Color.TRANSPARENT);
            saved.setOnClickListener(v->{dispose();emit("previous");});
            bar.addView(saved,new LinearLayout.LayoutParams(dp(95),dp(47)));
        }
        stack.addView(bar);
        progress=new TextView(activity);
        progress.setTextColor(Color.rgb(45,25,76));
        progress.setPadding(dp(14),0,dp(14),dp(12));
        progress.setTextSize(15);
        stack.addView(progress);
        page=new WebView(activity);
        WebSettings settings=page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setDomStorageEnabled(true);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        page.setWebViewClient(new PublicPage());
        page.setWebChromeClient(new WebChromeClient());
        stack.addView(page,new LinearLayout.LayoutParams(-1,0,1));
        dialog.setContentView(stack);
    }
    private final class PublicPage extends WebViewClient{
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
            if(!req.isForMainFrame())return !"https".equals(req.getUrl().getScheme());
            return !allowed(req.getUrl().toString());
        }
        @Override public void onPageFinished(WebView v,String url){
            if(page==v&&allowed(url)&&allowed(v.getUrl()))loaded=true;
        }
        @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
            if(req.isForMainFrame()&&dialog!=null&&dialog.isShowing()&&page==v)emit("network");
        }
    }
    private void emit(String key){reply.accept("{\"event\":"+JSONObject.quote(key)+"}");}
    private void answer(int request,String result){
        if(result==null||!result.startsWith("{")||result.length()>300000)result="{\"state\":\"loading\"}";
        reply.accept("{\"event\":\"reply\",\"request\":"+request+",\"value\":"+result+"}");
    }
    private void read(int request,JSONObject data)throws JSONException{
        if(!loaded||page==null||dialog==null||!dialog.isShowing()||!allowed(page.getUrl())){
            answer(request,"{\"state\":\"loading\"}");return;
        }
        String op=data.getString("op");
        if(historyOnly!=("history".equals(op)||"clearHistory".equals(op))){
            answer(request,"{\"state\":\"invalid\"}");return;
        }
        if("clearHistory".equals(op)){
            if(historyCleared){answer(request,"{\"state\":\"historyManual\"}");return;}
            historyCleared=true;
        }
        if("submit".equals(op)){
            if(submitted){answer(request,"{\"state\":\"waiting\"}");return;}
            submitted=true;
        }
        final int serial=generation;
        String args=data.toString().replace("\u2028","\\u2028").replace("\u2029","\\u2029");
        if(args.length()>800){answer(request,"{\"state\":\"invalid\"}");return;}
        String code="(function(){'use strict';\n"+reader+"\nreturn readGuestReport("+args+");})()";
        page.evaluateJavascript(code,value->{
            if(serial==generation&&page!=null&&allowed(page.getUrl()))answer(request,value);
        });
    }
    void accept(String text){
        try{
            JSONObject msg=new JSONObject(text);
            switch(msg.getString("cmd")){
                case "open":
                    if(dialog!=null&&dialog.isShowing())return;
                    generation++;
                    loaded=false;
                    submitted=false;
                    historyOnly=msg.optBoolean("history",false);
                    historyCleared=false;
                    previous=Math.min(10,Math.max(0,msg.optInt("previous",0)));
                    create();
                    dialog.show();
                    dialog.getWindow().setLayout(-1,-1);
                    page.loadUrl(SOURCE);
                    break;
                case "read":read(msg.getInt("request"),msg.getJSONObject("params"));break;
                case "progress":if(progress!=null)progress.setText(msg.getString("text"));break;
                case "hide":dispose();break;
                default:break;
            }
        }catch(IOException|JSONException|IllegalStateException ex){emit("network");}
    }
    private void close(){dispose();emit("cancel");}
    void pause(){if(page!=null)page.onPause();}
    void resume(){if(page!=null)page.onResume();}
    void dispose(){
        generation++;
        loaded=false;
        if(dialog!=null){dialog.dismiss();dialog=null;}
        if(page!=null){
            WebView previous=page;
            page=null;
            previous.stopLoading();
            if(previous.getParent()!=null)((LinearLayout)previous.getParent()).removeView(previous);
            previous.destroy();
        }
        progress=null;
    }
}
