#if DEBUG
import UIKit
import UserNotifications
import WebKit

/// Only in test builds: lets tests/ios/run.mjs run lines of JavaScript in the app on a simulated iPhone. The real app does not contain it.
enum Driver {
  static let dir = ProcessInfo.processInfo.environment["AKASHA_DRIVE"].map { URL(fileURLWithPath: $0) }
  static var before: String? { dir.flatMap { try? String(contentsOf: $0.appendingPathComponent("before.js"), encoding: .utf8) } }
  static weak var away: Away?
  private static var n = 0, timer: Timer?
  static func start(_ web: @escaping () -> WKWebView?) {
    guard let dir else { return }
    timer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
      let f = dir.appendingPathComponent("ask-\(n).js"); guard let code = try? String(contentsOf: f, encoding: .utf8) else { return }; let id = n; n += 1
      func answer(_ x: [String: Any]) { if let d = try? JSONSerialization.data(withJSONObject: x) { try? d.write(to: dir.appendingPathComponent("answer-\(id).json"), options: .atomic) } }
      if code.hasPrefix("native:") {
        switch code.dropFirst(7) {
        case "state": UNUserNotificationCenter.current().getPendingNotificationRequests { r in DispatchQueue.main.async { answer(["value": ["reminders": r.count, "awake": UIApplication.shared.isIdleTimerDisabled, "app": UIApplication.shared.applicationState.rawValue, "copy": Copy.read().count]]) } }
        case "times": let now = Date(); answer(["value": [Reminder.times(minute: 1439, done: nil, now: now).count, Reminder.times(minute: 1439, done: now, now: now).count, Reminder.times(minute: 0, done: nil, now: now).count, Reminder.times(minute: -1, done: nil, now: now).count]])
        case "away": answer(["value": away?.report() ?? [:]])
        case "listen": away?.listen(); answer(["value": true])
        case "pause": away?.pause(); answer(["value": true])
        case "resume": away?.resume(); answer(["value": true])
        default: answer(["error": "unknown"])
        }
        return
      }
      guard let w = web() else { return answer(["error": "no page"]) }
      w.callAsyncJavaScript(code, arguments: [:], in: nil, in: .page) { r in switch r { case .success(let v): answer(["value": v is NSNull ? NSNull() : v]); case .failure(let e): answer(["error": "\((e as NSError).userInfo)"]) } }
    }
  }
}
#endif
