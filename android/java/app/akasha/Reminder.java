package app.akasha;

import android.app.*;
import android.content.*;
import java.util.*;

/** One quiet reminder a day, only if the person asked for it, and never on a day they have already practised. */
public class Reminder extends BroadcastReceiver {
  private static SharedPreferences saved(Context c) { return c.getSharedPreferences("reminder", Context.MODE_PRIVATE); }
  private static String day() { Calendar n = Calendar.getInstance(); return n.get(Calendar.YEAR) + "-" + n.get(Calendar.DAY_OF_YEAR); }

  /** minute of the day, or -1 for none */
  static void set(Context c, int minute) { saved(c).edit().putInt("minute", minute).apply(); schedule(c); }
  static void practised(Context c) { saved(c).edit().putString("done", day()).apply(); c.getSystemService(NotificationManager.class).cancel(2); }

  private static void schedule(Context c) {
    int minute = saved(c).getInt("minute", -1);
    AlarmManager alarms = c.getSystemService(AlarmManager.class);
    PendingIntent ring = PendingIntent.getBroadcast(c, 0, new Intent(c, Reminder.class).setAction("ring"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    alarms.cancel(ring);
    if (minute < 0) return;
    Calendar at = Calendar.getInstance(); at.set(Calendar.HOUR_OF_DAY, minute / 60); at.set(Calendar.MINUTE, minute % 60); at.set(Calendar.SECOND, 0); at.set(Calendar.MILLISECOND, 0);
    if (at.getTimeInMillis() <= System.currentTimeMillis() + 1000) at.add(Calendar.DAY_OF_YEAR, 1);
    alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), ring);     // may come a few minutes late; needs no special permission
  }

  @Override public void onReceive(Context c, Intent i) {
    if ("ring".equals(i.getAction()) && saved(c).getInt("minute", -1) >= 0 && !day().equals(saved(c).getString("done", ""))) {
      NotificationManager nm = c.getSystemService(NotificationManager.class);
      nm.createNotificationChannel(new NotificationChannel("reminder", "Daily reminder", NotificationManager.IMPORTANCE_DEFAULT));
      PendingIntent open = PendingIntent.getActivity(c, 1, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
      nm.notify(2, new Notification.Builder(c, "reminder").setSmallIcon(R.drawable.note).setContentTitle("A few quiet minutes?").setContentText("Today’s session is ready when you are.").setContentIntent(open).setAutoCancel(true).build());
    }
    schedule(c);                                          // the next day, or after a restart, an update or a new time zone
  }
}
