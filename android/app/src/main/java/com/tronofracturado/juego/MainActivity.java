package com.tronofracturado.juego;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

public final class MainActivity extends Activity {
    private static final String GAME_HOST = "appassets.androidplatform.net";
    private static final String GAME_URL = "https://" + GAME_HOST + "/index.html";
    private WebViewAssetLoader loader;
    private WebView gameView;
    private boolean crashed;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        loader = new WebViewAssetLoader.Builder()
            .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();
        mountGame();
        fullscreen();
    }

    private void mountGame() {
        WebView view = new WebView(this);
        view.setBackgroundColor(Color.rgb(16, 21, 23));
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView web, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest request) {
                return request.isForMainFrame() && !GAME_HOST.equals(request.getUrl().getHost());
            }

            @Override public boolean onRenderProcessGone(WebView web, RenderProcessGoneDetail detail) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && detail.didCrash()) {
                    crashed = true;
                }
                releaseView(web);
                if (!isFinishing() && !isDestroyed()) {
                    mountGame();
                }
                return true;
            }
        });
        gameView = view;
        setContentView(view);
        view.loadUrl(GAME_URL);
        crashed = false;
    }

    private void releaseView(WebView view) {
        if (view == null) return;
        setContentView(new View(this));
        view.stopLoading();
        view.setWebViewClient(new WebViewClient());
        view.destroy();
        if (gameView == view) gameView = null;
    }

    public boolean webViewCrashed() {
        return crashed;
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) fullscreen();
    }

    private void fullscreen() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onBackPressed() {
        WebView view = gameView;
        if (view == null) {
            finish();
            return;
        }
        view.evaluateJavascript(
            "Boolean(document.querySelector('.battle, .option-backdrop, .menu-shell, .campaign-map-screen, .classic-setup'))",
            active -> {
                if ("true".equals(active)) {
                    view.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))", null);
                } else {
                    finish();
                }
            });
    }

    @Override protected void onPause() {
        if (gameView != null) gameView.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (gameView != null) gameView.onResume();
    }

    @Override protected void onDestroy() {
        WebView view = gameView;
        gameView = null;
        releaseView(view);
        super.onDestroy();
    }
}
