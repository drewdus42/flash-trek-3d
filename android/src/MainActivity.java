package net.drewdus.meridian;

import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.ArrayList;
import java.util.Collections;

public final class MainActivity extends Activity {
	private static final String HOST="appassets.androidplatform.net";
	private WebView game;
	private ValueCallback<Uri[]> audio;
	private static final int PICK_AUDIO=17;

	private static String mime(String name) {
		if(name.endsWith(".html"))return "text/html";
		if(name.endsWith(".js"))return "text/javascript";
		if(name.endsWith(".css"))return "text/css";
		if(name.endsWith(".woff2"))return "font/woff2";
		if(name.endsWith(".glb"))return "model/gltf-binary";
		return "text/plain";
	}
	private static boolean own(Uri uri){
		return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority());
	}
	private void immersive(){
		getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
			View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
			View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
			View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
	}
	@Override protected void onCreate(Bundle state){
		super.onCreate(state);
		getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
		immersive();
		game=new WebView(this);
		game.setBackgroundColor(0xff050d19);
		game.setOverScrollMode(View.OVER_SCROLL_NEVER);
		WebSettings settings=game.getSettings();
		settings.setJavaScriptEnabled(true);
		settings.setDomStorageEnabled(true);
		settings.setAllowFileAccess(false);
		settings.setAllowContentAccess(false);
		settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
		settings.setSupportZoom(false);
		settings.setMediaPlaybackRequiresUserGesture(true);
		game.setWebViewClient(new WebViewClient(){
			@Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
				Uri uri=request.getUrl();
				String path=uri.getPath();
				if(own(uri)&&path!=null&&path.startsWith("/")&&!path.contains("..")){
					try{
						InputStream stream=getAssets().open("game"+path,AssetManager.ACCESS_STREAMING);
						String type=mime(path);
						return new WebResourceResponse(type,type.startsWith("text/")?"UTF-8":null,200,"OK",
							Collections.singletonMap("Cache-Control","no-store"),stream);
					}catch(IOException ignored){}
				}
				return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,new ByteArrayInputStream(new byte[0]));
			}
			@Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
				return !own(request.getUrl());
			}
		});
		game.setWebChromeClient(new WebChromeClient(){
			@Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> result,FileChooserParams params){
				if(audio!=null)audio.onReceiveValue(null);
				audio=result;
				Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
					.setType("audio/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
				try{startActivityForResult(intent,PICK_AUDIO);}
				catch(android.content.ActivityNotFoundException ex){audio.onReceiveValue(null);audio=null;}
				return true;
			}
		});
		setContentView(game);
		game.loadUrl("https://"+HOST+"/index.html");
	}
	@Override protected void onActivityResult(int request,int result,Intent data){
		super.onActivityResult(request,result,data);
		if(request!=PICK_AUDIO||audio==null)return;
		ArrayList<Uri> uris=new ArrayList<>();
		if(result==RESULT_OK&&data!=null){
			if(data.getClipData()!=null){
				for(int i=0;i<data.getClipData().getItemCount();i++){
					Uri uri=data.getClipData().getItemAt(i).getUri();
					if(uri!=null&&"content".equals(uri.getScheme()))uris.add(uri);
				}
			}else if(data.getData()!=null&&"content".equals(data.getData().getScheme()))uris.add(data.getData());
		}
		audio.onReceiveValue(uris.isEmpty()?null:uris.toArray(new Uri[0]));
		audio=null;
	}
	@Override public void onBackPressed(){
		game.evaluateJavascript("typeof window.meridianBack==='function' && window.meridianBack()",value->{
			if(!"true".equals(value))moveTaskToBack(true);
		});
	}
	@Override protected void onPause(){
		game.evaluateJavascript("window.meridianSuspend && window.meridianSuspend()",null);
		game.onPause();super.onPause();
	}
	@Override protected void onResume(){super.onResume();game.onResume();immersive();}
	@Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)immersive();}
	@Override protected void onDestroy(){
		if(audio!=null)audio.onReceiveValue(null);
		game.destroy();super.onDestroy();
	}
}
