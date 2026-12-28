import Foundation
import UserNotifications

/// One quiet reminder a day, only if the person asked for it, and never on a day they have already practised.
/// iOS cannot check that when the time comes, so the next days are laid out one by one, and again each time the app opens.
enum Reminder {
  private static let d = UserDefaults.standard, days = 60
  private static var minute: Int { get { d.object(forKey: "minute") as? Int ?? -1 } set { d.set(newValue, forKey: "minute") } }
  static var language: String { get { d.string(forKey: "lang") ?? "en" } set { d.set(newValue, forKey: "lang") } }
  /// The words for the language chosen in the app.
  static func say(_ en: String, _ hi: String) -> String { language == "hi" ? hi : en }

  static func set(_ m: Int, refused: @escaping () -> Void) {
    minute = m; if m < 0 { return schedule() }
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { ok, _ in DispatchQueue.main.async { if ok { schedule() } else { minute = -1; schedule(); refused() } } }
  }
  static func practised() { d.set(Date(), forKey: "done"); schedule() }

  static func times(minute m: Int, done: Date?, now: Date, calendar c: Calendar = .current) -> [DateComponents] {
    guard m >= 0 else { return [] }
    return (0..<days).compactMap { n in
      guard let day = c.date(byAdding: .day, value: n, to: c.startOfDay(for: now)), let at = c.date(bySettingHour: m / 60, minute: m % 60, second: 0, of: day), at > now else { return nil }
      if let x = done, c.isDate(x, inSameDayAs: at) { return nil }
      return c.dateComponents([.year, .month, .day, .hour, .minute], from: at)
    }
  }
  static func schedule() {
    let n = UNUserNotificationCenter.current(); n.removeAllPendingNotificationRequests(); n.removeAllDeliveredNotifications()
    let b = UNMutableNotificationContent(); b.title = say("A few quiet minutes?", "कुछ शांत मिनट?"); b.body = say("Today’s session is ready when you are.", "आज का सत्र तैयार है, जब आप चाहें।")
    for (i, t) in times(minute: minute, done: d.object(forKey: "done") as? Date, now: Date()).enumerated() { n.add(UNNotificationRequest(identifier: "day\(i)", content: b, trigger: UNCalendarNotificationTrigger(dateMatching: t, repeats: false))) }
  }
}
