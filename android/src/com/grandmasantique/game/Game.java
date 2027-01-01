package com.grandmasantique.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Full-screen window that runs the game page stored inside the app. */
public class Game extends Activity {
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) try { // draw next to the camera cutout too
            WindowManager.LayoutParams p = getWindow().getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            getWindow().setAttributes(p);
        } catch (Exception e) { /* only cosmetic */ }
        web = new WebView(this);
        web.setBackgroundColor(0xff050505);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // saved progress and settings
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; } // never leave the game
            @Override public void onPageFinished(WebView v, String url) { checkEngine(); }
        });
        setContentView(web);
        hideBars();
        web.loadUrl("file:///android_asset/www/index.html");
    }

    /** Old phones can have a web engine that is too old for the game: say so instead of loading forever. */
    private void checkEngine() {
        web.evaluateJavascript("(function(){try{if(typeof Main==='undefined')return 0;var g=document.createElement('canvas').getContext('webgl2'),l=g&&g.getExtension('WEBGL_lose_context');if(l)l.loseContext();return g?1:0}catch(e){return 0}})()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) {
                if ("1".equals(r) || isFinishing()) return;
                new AlertDialog.Builder(Game.this).setTitle("Update needed")
                    .setMessage("This phone's web engine is too old to run the game. Update \"Android System WebView\" and \"Chrome\" in the Play Store, then open the game again.\n\nIf they are already up to date, this phone is too old for the game.")
                    .setPositiveButton("Open Play Store", new DialogInterface.OnClickListener() {
                        @Override public void onClick(DialogInterface d, int w) {
                            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview"))); } catch (Exception e) { /* no Play Store on this device */ }
                            finish();
                        }
                    })
                    .setNegativeButton("Close", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { finish(); } })
                    .setCancelable(false).show();
            }
        });
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }

    @Override protected void onPause() { web.evaluateJavascript("G.ready&&Main.playing&&!Main.paused&&Main.pause(true)", null); web.onPause(); super.onPause(); }

    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }

    /** Back pauses the game; from the pause screen it resumes, and from the menu it closes the app. */
    @Override public void onBackPressed() {
        web.evaluateJavascript("G.ready&&Main.playing?(Main.pause(!Main.paused),1):0", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"1".equals(r)) finish(); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
