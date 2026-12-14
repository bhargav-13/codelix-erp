package com.codelix.attendance;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.util.ArrayList;
import java.util.List;

/**
 * The attendance app for a device at the gate: one full-screen page (the ERP's attendance-only
 * screen), with the camera for the face scan and the location for the optional unit check. The
 * sign-in is kept by the page itself, so the app opens straight on the scan after the first set-up.
 */
public class MainActivity extends Activity {
    private static final int ASK_CAMERA = 1;
    private static final int ASK_LOCATION = 2;
    private static final int ASK_START = 3;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Uri home = Uri.parse(BuildConfig.APP_URL);
    private WebView web;
    private PermissionRequest waitingCamera;
    private String waitingGeoOrigin;
    private GeolocationPermissions.Callback waitingGeo;
    private boolean failed;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // a gate device stays awake

        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);              // the page keeps the device's sign-in here
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // the camera preview starts by itself
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri to = request.getUrl();
                if (ours(to)) return false;
                // Anything else (a map link, the company site) opens in the device's browser.
                try { startActivity(new Intent(Intent.ACTION_VIEW, to)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (!"about:blank".equals(url) && !url.startsWith("data:")) failed = false;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                failed = true;
                view.loadDataWithBaseURL(null, OFFLINE_PAGE, "text/html", "utf-8", null);
                handler.removeCallbacksAndMessages(null);
                handler.postDelayed(() -> { if (failed) web.loadUrl(home.toString()); }, 10_000);
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean camera = false;
                    for (String r : request.getResources()) camera |= PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r);
                    if (!camera || !ours(request.getOrigin())) { request.deny(); return; }
                    if (has(Manifest.permission.CAMERA)) { grantCamera(request); return; }
                    waitingCamera = request;
                    requestPermissions(new String[] { Manifest.permission.CAMERA }, ASK_CAMERA);
                });
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!ours(Uri.parse(origin))) { callback.invoke(origin, false, false); return; }
                if (has(Manifest.permission.ACCESS_FINE_LOCATION) || has(Manifest.permission.ACCESS_COARSE_LOCATION)) {
                    callback.invoke(origin, true, false);
                    return;
                }
                waitingGeoOrigin = origin;
                waitingGeo = callback;
                requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, ASK_LOCATION);
            }
        });

        if (state != null) web.restoreState(state);
        else web.loadUrl(home.toString());

        // Ask for the camera once at the first start, so the scan is ready when the page opens.
        // The location is asked only if a unit actually checks it.
        if (state == null && !has(Manifest.permission.CAMERA)) {
            requestPermissions(new String[] { Manifest.permission.CAMERA }, ASK_START);
        }
    }

    private boolean ours(Uri u) {
        return u != null && "https".equals(u.getScheme()) && home.getHost() != null && home.getHost().equals(u.getHost());
    }

    private boolean has(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void grantCamera(PermissionRequest request) {
        request.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        boolean granted = false;
        for (int r : results) granted |= r == PackageManager.PERMISSION_GRANTED;
        if (code == ASK_CAMERA && waitingCamera != null) {
            if (granted) grantCamera(waitingCamera); else waitingCamera.deny();
            waitingCamera = null;
        } else if (code == ASK_LOCATION && waitingGeo != null) {
            waitingGeo.invoke(waitingGeoOrigin, granted, false);
            waitingGeo = null;
        } else if (code == ASK_START && granted) {
            web.reload(); // the page may already have been told "no camera"
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        if (failed) web.loadUrl(home.toString());
    }

    @Override
    protected void onPause() {
        web.onPause(); // releases the camera while the app is in the background
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack() && !failed) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }

    private static final String OFFLINE_PAGE =
        "<html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
        + "<body style='margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;"
        + "background:#0b1220;color:#fff;font-family:sans-serif;text-align:center;padding:24px;box-sizing:border-box'>"
        + "<div style='font-size:22px;font-weight:600'>No connection</div>"
        + "<div style='opacity:.75;margin-top:8px;font-size:15px'>Attendance needs the internet. Check the Wi-Fi or mobile data."
        + " The app tries again by itself every 10 seconds.</div></body></html>";
}
