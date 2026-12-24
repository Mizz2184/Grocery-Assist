# ProGuard / R8 Rules for Shop Assist (Capacitor 8)
-keepattributes SourceFile,LineNumberTable
-keep class com.paynecomputervision.shopassist.** { *; }
-keep public class * extends com.getcapacitor.Plugin
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * extends android.webkit.WebViewClient {
    public *;
}
-keepclassmembers class * extends android.webkit.WebChromeClient {
    public *;
}
