package app.akasha;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.*;
import android.os.*;

/** Keeps the sound alive while the screen is off, and puts Pause and Stop on the lock screen. The sound itself is made in the WebView. */
public class SoundService extends Service {
  private static final long PAUSED_FOR = 10 * 60 * 1000L;
  private PowerManager.WakeLock lock;
  private MediaSession session;
  private String title = "Akasha";
  private final Handler clock = new Handler(Looper.getMainLooper());
  private final Runnable giveUp = this::stopSelf;

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int flags, int id) {
    String act = i == null || i.getAction() == null ? "" : i.getAction();
    if (act.equals("stop")) { stopSelf(); return START_NOT_STICKY; }
    if (act.startsWith("tell:")) { MainActivity.tell(act.substring(5)); return START_NOT_STICKY; }
    boolean paused = act.equals("rest");
    if (i != null && i.getStringExtra("title") != null) title = i.getStringExtra("title");
    clock.removeCallbacks(giveUp);
    Notification n = card(paused);
    if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(1, n);
    if (paused) { if (lock != null && lock.isHeld()) lock.release(); clock.postDelayed(giveUp, PAUSED_FOR); return START_NOT_STICKY; }
    if (lock == null) { lock = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "akasha:sound"); lock.setReferenceCounted(false); }
    lock.acquire(8 * 60 * 60 * 1000L);
    return START_NOT_STICKY;
  }

  private Notification card(boolean paused) {
    getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("sound", Reminder.say(this, "Playing now", "अभी चल रहा है"), NotificationManager.IMPORTANCE_LOW));
    PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b = new Notification.Builder(this, "sound").setSmallIcon(R.drawable.note).setContentTitle(title).setContentText(paused ? Reminder.say(this, "Paused", "रुका हुआ") : Reminder.say(this, "Akasha", "आकाश")).setContentIntent(open).setOngoing(!paused).setVisibility(Notification.VISIBILITY_PUBLIC);
    try {
      Notification.MediaStyle style = new Notification.MediaStyle().setMediaSession(media(paused).getSessionToken()).setShowActionsInCompactView(0, 1);
      b.addAction(paused ? act(R.drawable.play, Reminder.say(this, "Go on", "आगे बढ़ें"), "play", 1) : act(R.drawable.pause, Reminder.say(this, "Pause", "रोकें"), "pause", 2)).addAction(act(R.drawable.stop, Reminder.say(this, "Stop", "बंद करें"), "stop", 3)).setStyle(style);
    } catch (RuntimeException e) { /* a phone without media controls still plays, with the plain notification */ }
    return b.build();
  }
  private Notification.Action act(int icon, String name, String what, int code) {
    return new Notification.Action.Builder(Icon.createWithResource(this, icon), name, PendingIntent.getService(this, code, new Intent(this, SoundService.class).setAction("tell:" + what), PendingIntent.FLAG_IMMUTABLE)).build();
  }
  private MediaSession media(boolean paused) {
    if (session == null) {
      session = new MediaSession(this, "akasha");
      session.setCallback(new MediaSession.Callback() {
        @Override public void onPlay() { MainActivity.tell("play"); }
        @Override public void onPause() { MainActivity.tell("pause"); }
        @Override public void onStop() { MainActivity.tell("stop"); }
      });
    }
    session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, title).putString(MediaMetadata.METADATA_KEY_ARTIST, "Akasha")
        .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, BitmapFactory.decodeResource(getResources(), R.mipmap.icon_front)).build());
    session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
        .setState(paused ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, paused ? 0f : 1f).build());
    session.setActive(true);
    return session;
  }

  @Override public void onTaskRemoved(Intent i) { stopSelf(); }
  @Override public void onDestroy() { clock.removeCallbacks(giveUp); if (session != null) session.release(); if (lock != null && lock.isHeld()) lock.release(); super.onDestroy(); }
}
