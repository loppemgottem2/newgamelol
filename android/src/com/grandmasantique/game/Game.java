package com.grandmasantique.game;

import android.app.Activity;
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
        });
        setContentView(web);
        hideBars();
        web.loadUrl("file:///android_asset/www/index.html");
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
