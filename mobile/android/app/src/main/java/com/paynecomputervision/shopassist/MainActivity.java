package com.paynecomputervision.shopassist;

import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /**
     * Called for app links (e.g. https://shop-assist.vercel.app/auth/callback?code=...)
     * both when the app is already open and on a cold start (BridgeActivity calls this
     * with the launch intent). Loads the link inside the app so Google sign-in,
     * password resets and family invitations finish in the app, not in Chrome.
     */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openAppLinkInWebView(intent);
    }

    private void openAppLinkInWebView(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) {
            return;
        }
        Uri link = intent.getData();
        Bridge bridge = getBridge();
        if (link == null || bridge == null || bridge.getWebView() == null) {
            return;
        }

        // Only handle links to our own verified production domains
        Uri appUri = Uri.parse(bridge.getAppUrl());
        String linkHost = link.getHost();
        boolean isAllowedHost = linkHost != null && (
                linkHost.equalsIgnoreCase(appUri.getHost())
                        || "shop-assist.vercel.app".equalsIgnoreCase(linkHost)
                        || "shopassist.paynecomputervision.com".equalsIgnoreCase(linkHost)
        );
        boolean sameSite = "https".equalsIgnoreCase(link.getScheme()) && isAllowedHost;
        if (!sameSite) {
            return;
        }

        final WebView webView = bridge.getWebView();
        final String url = link.toString();
        webView.post(() -> webView.loadUrl(url));

        // Don't reload the same link again if the activity is recreated
        intent.setData(null);
    }
}
