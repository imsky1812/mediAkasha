package app.akasha;

import android.app.Activity;
import android.content.*;
import android.graphics.Color;
import android.graphics.Insets;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.speech.tts.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;
import java.util.*;

/** A window around the web app in assets/www, plus the four things a page cannot do: speak, keep playing, dial, go back. */
public class MainActivity extends Activity {
  private static final String VERSION = "1.6.0";
  private static final String HOST = "appassets.androidplatform.net";
  private Web web;
  private TextToSpeech tts;
  private boolean ttsReady, holding, noisyOn;
  private String waiting;
  private int top, bottom;
  private AudioManager audio;
  private AudioFocusRequest focus;
  private final Handler clock = new Handler(Looper.getMainLooper());
  private final StringBuilder trouble = new StringBuilder();
  private boolean ready;
  private int restarts;
  private FrameLayout screen;
  private View report;
  private static MainActivity live;
  private int wanted = -1;
  private String copy;

  /** Pause, play or stop, pressed on the lock screen, in the notification or on headphones. */
  static void tell(String what) { MainActivity a = live; if (a != null) a.js("window.onMedia&&onMedia('" + what + "')"); }

  /** Android tells a hidden WebView to slow down. While sound is playing it must not. */
  private class Web extends WebView {
    Web(Context c) { super(c); }
    @Override protected void onWindowVisibilityChanged(int v) { super.onWindowVisibilityChanged(holding ? View.VISIBLE : v); }
  }

  private final BroadcastReceiver noisy = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { js("window.onAudioLost&&onAudioLost()"); } };

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved); live = this;
    audio = getSystemService(AudioManager.class);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    AudioAttributes media = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(media).setWillPauseWhenDucked(false)
        .setOnAudioFocusChangeListener(f -> { if (f == AudioManager.AUDIOFOCUS_LOSS || f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) js("window.onAudioLost&&onAudioLost()"); }).build();
    buildWeb();
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
  }

  private void buildWeb() {
    FrameLayout root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK);
    web = new Web(this); web.setBackgroundColor(Color.BLACK); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
    web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
    web.addJavascriptInterface(new Bridge(), "Android");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return asset(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if (HOST.equals(u.getHost())) return false;
        String scheme = String.valueOf(u.getScheme());
        try { if (scheme.equals("tel")) startActivity(new Intent(Intent.ACTION_DIAL, u)); else if (scheme.equals("https") || scheme.equals("http")) startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* no dialler or browser on this device */ }
        return true;
      }
      @Override public void onPageFinished(WebView v, String url) { sendInsets(); }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { note(e.getDescription() + ": " + r.getUrl()); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { hold(false, "", false); ready = false; v.destroy(); if (++restarts <= 2) { buildWeb(); note("The page stopped and was restarted."); } else { web = null; note("The page keeps stopping."); } return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onConsoleMessage(ConsoleMessage m) { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR && !String.valueOf(m.sourceId()).isEmpty()) note(m.message() + " (" + m.sourceId().replaceAll(".*/", "") + ":" + m.lineNumber() + ")"); return false; }
    });
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    root.setOnApplyWindowInsetsListener((view, in) -> {
      if (Build.VERSION.SDK_INT >= 30) {
        Insets b = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = in.getInsets(WindowInsets.Type.ime());
        top = b.top; bottom = k.bottom > 0 ? 0 : b.bottom; view.setPadding(b.left, 0, b.right, k.bottom); sendInsets();
        return WindowInsets.CONSUMED;
      }
      return in;
    });
    if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
    screen = root; report = null; setContentView(root);
    clock.postDelayed(late, 12000);
    web.loadUrl("https://" + HOST + "/index.html");
  }

  private void sendInsets() { float d = getResources().getDisplayMetrics().density; js("document.documentElement.style.setProperty('--st','" + Math.round(top / d) + "px');document.documentElement.style.setProperty('--sb','" + Math.round(bottom / d) + "px')"); }

  private WebResourceResponse asset(Uri u) {
    String p = u.getPath() == null ? "" : u.getPath(); int dot = p.lastIndexOf('.');
    if (HOST.equals(u.getHost()) && !p.contains("..")) try {
      String type; switch (dot < 0 ? "" : p.substring(dot + 1)) { case "html": type = "text/html"; break; case "js": type = "text/javascript"; break; case "css": type = "text/css"; break; case "webp": type = "image/webp"; break; case "woff2": type = "font/woff2"; break; case "ogg": type = "audio/ogg"; break; default: type = "text/plain"; }
      boolean text = type.startsWith("text/");
      return new WebResourceResponse(type, text ? "utf-8" : null, getAssets().open("www" + p));
    } catch (IOException e) { if (!p.endsWith("favicon.ico")) runOnUiThread(() -> note("Missing from the app: " + p)); }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
  }

  /** If the page has not come up, say why on the screen instead of staying black. */
  private void note(String m) { if (ready || trouble.length() > 1500) return; trouble.append(m).append("\n"); clock.removeCallbacks(late); clock.postDelayed(late, 2500); }
  private final Runnable late = this::showReport;
  private void showReport() {
    if (ready || screen == null) return;
    if (report != null) screen.removeView(report);
    android.content.pm.PackageInfo v = WebView.getCurrentWebViewPackage();
    TextView t = new TextView(this);
    t.setText("Akasha could not start.\n\nPlease send a screenshot of this page. If Android System WebView or Chrome has an update in the Play Store, install it and open Akasha again.\n\n" + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + "\nWebView: " + (v == null ? "none" : v.packageName + " " + v.versionName) + "\nAkasha " + VERSION + "\n\n" + (trouble.length() == 0 ? "The page gave no answer." : trouble));
    t.setTextColor(0xFFF3EBDD); t.setBackgroundColor(Color.BLACK); t.setTextSize(16); t.setTextIsSelectable(true); int p = Math.round(28 * getResources().getDisplayMetrics().density); t.setPadding(p, 3 * p, p, p);
    report = t; screen.addView(t, new FrameLayout.LayoutParams(-1, -1));
  }

  private void js(String code) { runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); }); }

  private void startVoice() {
    tts = new TextToSpeech(this, ok -> runOnUiThread(() -> {
      if (ok != TextToSpeech.SUCCESS || tts == null) return;
      if (tts.setLanguage(new Locale(Reminder.say(this, "en", "hi"), "IN")) < TextToSpeech.LANG_AVAILABLE && tts.setLanguage(Locale.US) < TextToSpeech.LANG_AVAILABLE) return;
      tts.setSpeechRate(0.78f); tts.setPitch(0.92f);
      tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
      tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
        @Override public void onStart(String id) { js("window.onSpeech&&onSpeech(true)"); }
        @Override public void onDone(String id) { js("window.onSpeech&&onSpeech(false)"); }
        @Override public void onError(String id) { js("window.onSpeech&&onSpeech(false)"); }
        @Override public void onStop(String id, boolean cut) { js("window.onSpeech&&onSpeech(false)"); }
      });
      ttsReady = true; if (waiting != null) { say(waiting); waiting = null; }
    }));
  }
  private void say(String t) { if (tts == null) startVoice(); if (ttsReady) tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "cue"); else waiting = t; }

  private void hold(boolean on, String title, boolean screen) {
    if (web != null) web.setKeepScreenOn(on && screen);
    Intent i = new Intent(this, SoundService.class).putExtra("title", title);
    if (on) {
      audio.requestAudioFocus(focus);
      try { startForegroundService(i); holding = true; } catch (RuntimeException e) { holding = false; }   // Android may refuse if the app is no longer in front; the sound then stops with the screen
      if (!noisyOn) { registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY)); noisyOn = true; }
    } else if (holding || noisyOn) {
      holding = false;
      // Queued behind any start still on its way: Android kills an app that stops a foreground service before it has shown itself.
      try { startService(i.setAction("stop")); } catch (RuntimeException e) { stopService(i); }
      audio.abandonAudioFocusRequest(focus);
      if (noisyOn) { unregisterReceiver(noisy); noisyOn = false; }
    }
  }

  /** Paused: the controls stay for a while, but the phone may sleep and other apps may play. */
  private void rest(String title) {
    if (web != null) web.setKeepScreenOn(false);
    audio.abandonAudioFocusRequest(focus);
    if (holding) try { startService(new Intent(this, SoundService.class).putExtra("title", title).setAction("rest")); } catch (RuntimeException e) { hold(false, "", false); }
  }

  /** Lying with closed eyes: the lamp of the screen goes almost out, but the page keeps running. */
  private void dim(boolean on) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.screenBrightness = on ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE; getWindow().setAttributes(p); }

  /** A copy of the journal goes to a file the person chooses, and comes back from one. */
  private void backup(String text) {
    copy = text; String day = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, "akasha-" + day + ".json"), 8); } catch (ActivityNotFoundException e) { js("window.onBackup&&onBackup(false)"); }
  }
  private void restore() {
    try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), 9); } catch (ActivityNotFoundException e) { js("window.onRestore&&onRestore(null)"); }
  }
  @Override protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    Uri u = result == RESULT_OK && data != null ? data.getData() : null; if (u == null) { copy = null; return; }
    String text = copy; copy = null;
    new Thread(() -> {
      if (code == 8) {
        boolean ok = false; try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) { if (o != null && text != null) { o.write(text.getBytes("UTF-8")); ok = true; } } catch (IOException | RuntimeException e) { /* told below */ }
        js("window.onBackup&&onBackup(" + ok + ")");
      } else if (code == 9) {
        String got = null; try (InputStream in = getContentResolver().openInputStream(u)) { ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] part = new byte[16384]; int n; while (in != null && (n = in.read(part)) > 0 && b.size() < 8_000_000) b.write(part, 0, n); got = b.toString("UTF-8"); } catch (IOException | RuntimeException e) { /* told below */ }
        js("window.onRestore&&onRestore(" + (got == null ? "null" : org.json.JSONObject.quote(got)) + ")");
      }
    }).start();
  }

  private void remind(int minute) {
    wanted = minute;
    if (minute >= 0 && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] { android.Manifest.permission.POST_NOTIFICATIONS }, 7); return; }
    boolean can = minute < 0 || getSystemService(android.app.NotificationManager.class).areNotificationsEnabled();
    Reminder.set(this, can ? minute : -1); if (!can) js("window.onReminder&&onReminder(false)");
  }
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
    if (code != 7) return;
    if (got.length > 0 && got[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) remind(wanted); else { Reminder.set(this, -1); js("window.onReminder&&onReminder(false)"); }
  }

  /** Called from the page. Every method hops to the main thread. */
  private class Bridge {
    @JavascriptInterface public void speak(String t) { runOnUiThread(() -> say(t)); }
    @JavascriptInterface public void language(String l) { runOnUiThread(() -> { Reminder.language(MainActivity.this, l); if (ttsReady) tts.setLanguage(new Locale(l, "IN")); }); }
    @JavascriptInterface public void ready() { runOnUiThread(() -> { ready = true; clock.removeCallbacks(late); if (report != null) { screen.removeView(report); report = null; } }); }
    @JavascriptInterface public void problem(String m) { runOnUiThread(() -> note(m)); }
    @JavascriptInterface public void hush() { runOnUiThread(() -> { waiting = null; if (ttsReady) tts.stop(); }); }
    @JavascriptInterface public void rest(String title) { runOnUiThread(() -> MainActivity.this.rest(title)); }
    @JavascriptInterface public void remind(int minute) { runOnUiThread(() -> MainActivity.this.remind(minute)); }
    @JavascriptInterface public void dim(boolean on) { runOnUiThread(() -> MainActivity.this.dim(on)); }
    @JavascriptInterface public void backup(String text) { runOnUiThread(() -> MainActivity.this.backup(text)); }
    @JavascriptInterface public void restore() { runOnUiThread(() -> MainActivity.this.restore()); }
    @JavascriptInterface public void practised() { runOnUiThread(() -> Reminder.practised(MainActivity.this)); }
    @JavascriptInterface public void hold(boolean on, String title, boolean screen) { runOnUiThread(() -> MainActivity.this.hold(on, title, screen)); }
  }

  private void back() { if (web == null || !ready) { moveTaskToBack(true); return; } web.evaluateJavascript("window.onAppBack?onAppBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @Override public void onBackPressed() { back(); }
  @Override protected void onDestroy() { if (live == this) live = null; clock.removeCallbacks(late); hold(false, "", false); if (tts != null) { tts.shutdown(); tts = null; ttsReady = false; } if (web != null) { web.destroy(); web = null; } super.onDestroy(); }
}
