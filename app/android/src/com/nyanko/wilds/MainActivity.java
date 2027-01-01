package com.nyanko.wilds;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.Display;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** 全螢幕 WebView 外殼：遊戲檔案全部來自 APK，不需要網路，也沒有申請網路權限 */
public class MainActivity extends Activity {
    /** 固定來源，存檔（localStorage）才會一直留在同一個位置 */
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK = 41;
    /** 匯入存檔時等待使用者選檔的回呼 */
    private ValueCallback<Uri[]> pick;
    private WebView web;
    /** 左、上、右、下的安全區，單位是網頁像素 */
    private volatile String insets = "0,0,0,0";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.BLACK);
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        lp.preferredDisplayModeId = fastestMode();
        getWindow().setAttributes(lp);
        startWeb();
    }

    /** 同解析度下更新率最高的顯示模式；沒有就回傳 0（系統預設） */
    private int fastestMode() {
        Display d = getWindowManager().getDefaultDisplay();
        Display.Mode now = d.getMode(), best = now;
        for (Display.Mode m : d.getSupportedModes())
            if (m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight() && m.getRefreshRate() > best.getRefreshRate() + 1) best = m;
        return best == now ? 0 : best.getModeId();
    }

    private void startWeb() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(245, 241, 236));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true); // 長按是挖掘，不要跳出選字選單
        web.setHapticFeedbackEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setTextZoom(100); // 不受系統字級影響，版面才不會跑掉
        web.addJavascriptInterface(new Bridge(), "NyankoApp");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.i("NYANKO", m.message() + " (" + m.lineNumber() + ")");
                return true;
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pick != null) pick.onReceiveValue(null);
                pick = cb;
                // 各家檔案管理員對 .json 的類型判斷不同，所以不限制類型，內容由遊戲檢查
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, PICK); } catch (RuntimeException e) { pick = null; return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return asset(r.getUrl()); }
            /** 只允許遊戲自己的頁面 */
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            /** 記憶體不足時系統會結束算圖行程：重新載入，存檔不受影響 */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                v.destroy();
                startWeb();
                return true;
            }
        });
        setContentView(web);
        web.setOnApplyWindowInsetsListener((v, i) -> {
            float d = getResources().getDisplayMetrics().density;
            int l = 0, t = 0, r = 0, b = 0;
            if (Build.VERSION.SDK_INT >= 28 && i.getDisplayCutout() != null) {
                android.view.DisplayCutout c = i.getDisplayCutout();
                l = c.getSafeInsetLeft(); t = c.getSafeInsetTop(); r = c.getSafeInsetRight(); b = c.getSafeInsetBottom();
            }
            if (Build.VERSION.SDK_INT >= 31) { // 圓角：按鈕至少離開轉角半徑的三成
                int[] k = {0, 1, 2, 3};
                int m = 0;
                for (int q : k) { android.view.RoundedCorner c = i.getRoundedCorner(q); if (c != null) m = Math.max(m, c.getRadius()); }
                m = Math.round(m * .3f);
                l = Math.max(l, m); r = Math.max(r, m); t = Math.max(t, m / 2); b = Math.max(b, m / 2);
            }
            insets = Math.round(l / d) + "," + Math.round(t / d) + "," + Math.round(r / d) + "," + Math.round(b / d);
            v.post(() -> ((WebView) v).evaluateJavascript("window.nyankoInsets&&nyankoInsets()", null));
            return v.onApplyWindowInsets(i);
        });
        web.loadUrl(HOME);
        immersive();
    }

    private WebResourceResponse asset(Uri u) {
        if (!HOST.equals(u.getHost())) return blocked();
        String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
        if (p.isEmpty()) p = "index.html";
        if (p.contains("..")) return blocked();
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", "no-cache"); // 更新 App 後不會讀到舊程式
        try {
            InputStream in = getAssets().open("www/" + p);
            String m = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            return new WebResourceResponse(m, m.startsWith("text/") ? "utf-8" : null, 200, "OK", h, in);
        } catch (IOException e) { return blocked(); }
    }

    private static WebResourceResponse blocked() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    /** 給遊戲呼叫的功能 */
    private class Bridge {
        @JavascriptInterface public String insets() { return insets; }
        /** 系統版本、WebView 版本與是否支援 Vulkan 1.1 */
        @JavascriptInterface public String gfxInfo() {
            PackageInfo w = WebView.getCurrentWebViewPackage();
            boolean vk = getPackageManager().hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_VERSION, 0x401000);
            String model = (Build.MANUFACTURER + " " + Build.MODEL).replaceAll("[\"\\\\]", "");
            return "{\"model\":\"" + model + "\",\"os\":\"" + Build.VERSION.RELEASE + "\",\"sdk\":" + Build.VERSION.SDK_INT + ",\"vk\":" + vk + ",\"web\":\"" + (w == null ? "" : w.versionName) + "\"}";
        }
        /** Android 15 以上開啟開發人員選項（ANGLE 偏好設定）；較舊的系統開啟 WebView 開發工具。成功回傳空字串 */
        @JavascriptInterface public String openVulkan() {
            Intent dev = new Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS), ui = new Intent("com.android.webview.SHOW_DEV_UI");
            PackageInfo w = WebView.getCurrentWebViewPackage();
            if (w != null) ui.setPackage(w.packageName);
            for (Intent i : Build.VERSION.SDK_INT >= 35 ? new Intent[]{dev, ui} : new Intent[]{ui, dev})
                try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return ""; } catch (RuntimeException e) { /* 換下一種 */ }
            return "無法開啟設定頁，請先在系統設定開啟開發人員選項";
        }
        /** 開啟 WebView 開發工具（Flags 頁）。成功回傳空字串 */
        @JavascriptInterface public String openWebView() {
            Intent ui = new Intent("com.android.webview.SHOW_DEV_UI");
            PackageInfo w = WebView.getCurrentWebViewPackage();
            if (w != null) ui.setPackage(w.packageName);
            try { startActivity(ui.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return ""; } catch (RuntimeException e) { return "這支手機沒有 WebView 開發工具"; }
        }
        /** 繪圖驅動在程式啟動時決定，要整個結束再開才會生效 */
        @JavascriptInterface public void restart() {
            runOnUiThread(() -> {
                Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
                if (i == null) return;
                web.loadUrl("about:blank"); // 先關掉遊戲頁面，讓 WebView 把存檔寫進儲存空間
                web.postDelayed(() -> {
                    startActivity(Intent.makeRestartActivityTask(i.getComponent()));
                    finish();
                    Runtime.getRuntime().exit(0);
                }, 2500);
            });
        }
        /** 匯出存檔到「下載」；成功回傳空字串，失敗回傳要顯示的訊息 */
        @JavascriptInterface public String saveText(String name, String text) {
            byte[] d = text.getBytes(StandardCharsets.UTF_8);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver cr = getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/NYANKO WILDS");
                    Uri u = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (u == null) return "無法建立存檔檔案";
                    try (OutputStream o = cr.openOutputStream(u)) { if (o == null) return "無法寫入存檔"; o.write(d); }
                    return "";
                }
                File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
                try (OutputStream o = new FileOutputStream(f)) { o.write(d); }
                return "存檔已匯出到 " + f.getPath();
            } catch (IOException | RuntimeException e) { return "匯出失敗：" + e.getMessage(); }
        }
        /** 存相片；成功回傳空字串，失敗回傳要顯示的訊息 */
        @JavascriptInterface public String savePng(String b64) {
            byte[] d;
            try { d = Base64.decode(b64, Base64.DEFAULT); } catch (IllegalArgumentException e) { return "照片資料有誤，沒有存檔"; }
            String name = "nyanko-wilds-" + System.currentTimeMillis() + ".png";
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver cr = getContentResolver();
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    v.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/NYANKO WILDS");
                    Uri u = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                    if (u == null) return "無法建立照片檔案";
                    try (OutputStream o = cr.openOutputStream(u)) { if (o == null) return "無法寫入照片"; o.write(d); }
                    return "";
                }
                // 安卓 9 以下：存在 App 自己的圖片資料夾，不必申請儲存權限
                File f = new File(getExternalFilesDir(Environment.DIRECTORY_PICTURES), name);
                try (OutputStream o = new FileOutputStream(f)) { o.write(d); }
                return "照片已存到 " + f.getPath();
            } catch (IOException | RuntimeException e) { return "照片存檔失敗：" + e.getMessage(); }
        }
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override protected void onActivityResult(int q, int r, Intent d) {
        super.onActivityResult(q, r, d);
        if (q != PICK || pick == null) return;
        Uri u = r == RESULT_OK && d != null ? d.getData() : null;
        pick.onReceiveValue(u == null ? null : new Uri[]{u});
        pick = null;
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onPause() { super.onPause(); web.evaluateJavascript("window.nyankoPause&&nyankoPause()", null); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); immersive(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.nyankoBack?nyankoBack():0", r -> { if (!"1".equals(r)) finish(); });
    }
}
