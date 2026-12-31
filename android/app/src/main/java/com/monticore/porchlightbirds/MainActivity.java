package com.monticore.porchlightbirds;

import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup.MarginLayoutParams;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.Locale;

public class MainActivity extends BridgeActivity {

    /** Height of the system bars over the page, in CSS pixels. */
    private float barTop = 0, barBottom = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(SaveFilePlugin.class);   // before the page loads, so the game can see it
        registerPlugin(AlertsPlugin.class);     // phone alerts (1.32.0)
        super.onCreate(savedInstanceState);
        keepClearOfSystemBars();
        // Back asks the game first (js/main.js, porchlightBack): it closes an open card or returns to the porch.
        // Only when the game has nothing to close does the app go to the background.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    moveTaskToBack(true);
                    return;
                }
                getBridge().getWebView().evaluateJavascript(
                    "!!(window.porchlightBack && window.porchlightBack())",
                    handled -> {
                        if (!"true".equals(handled)) moveTaskToBack(true);
                    }
                );
            }
        });
    }

    /** While the game is on screen it tells its news itself, so a booked phone alert that falls due stays quiet. */
    @Override
    public void onResume() {
        super.onResume();
        AlertReceiver.inFront = true;
    }

    @Override
    public void onPause() {
        AlertReceiver.inFront = false;
        super.onPause();
    }

    /**
     * Android 15 and up draw the app behind the status bar, the navigation bar and the keyboard, and the page is only
     * told about a camera cutout. So tell it how tall the bars are (styles/base.css, --safe-t and --safe-b), and end
     * the page where the keyboard starts. Older versions already keep the app inside those edges.
     */
    private void keepClearOfSystemBars() {
        if (Build.VERSION.SDK_INT < 35 || getBridge() == null) return;
        WebView web = getBridge().getWebView();
        ViewCompat.setOnApplyWindowInsetsListener(web, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            MarginLayoutParams box = (MarginLayoutParams) view.getLayoutParams();
            if (box.bottomMargin != keyboard) {
                box.bottomMargin = keyboard;
                view.setLayoutParams(box);
            }
            float density = getResources().getDisplayMetrics().density;
            barTop = bars.top / density;
            barBottom = keyboard > 0 ? 0 : bars.bottom / density;
            tellPage(web);
            return ViewCompat.onApplyWindowInsets(view, insets);
        });
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                tellPage(webView);
            }
        });
        ViewCompat.requestApplyInsets(web);
    }

    private void tellPage(WebView web) {
        web.evaluateJavascript(String.format(Locale.US,
            "document.documentElement.style.setProperty('--bar-t','%.2fpx');document.documentElement.style.setProperty('--bar-b','%.2fpx')",
            barTop, barBottom), null);
    }
}
