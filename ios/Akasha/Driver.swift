#if DEBUG
import UIKit
import UserNotifications
import WebKit

/// Only in test builds: lets tests/ios/run.mjs run lines of JavaScript in the app on a simulated iPhone. The real app does not contain it.
enum Driver {
  static let dir = ProcessInfo.processInfo.environment["AKASHA_DRIVE"].map { URL(fileURLWithPath: $0) }
  static var before: String? { dir.flatMap { try? String(contentsOf: $0.appendingPathComponent("before.js"), encoding: .utf8) } }
  static weak var away: Away?
  static var log: [String] = [], born = ProcessInfo.processInfo.systemUptime
  static func note(_ m: String) { log.append(String(format: "%.2f ", ProcessInfo.processInfo.systemUptime - born) + m) }
  private static var n = 0, timer: Timer?
  static func start(_ web: @escaping () -> WKWebView?) {
    guard let dir else { return }; _ = born
    timer = Timer.scheduledTimer(withTimeInterval: 0.05, repeats: true) { _ in
      let f = dir.appendingPathComponent("ask-\(n).js"); guard let code = try? String(contentsOf: f, encoding: .utf8) else { return }; let id = n; n += 1
      func answer(_ x: [String: Any]) { if let d = try? JSONSerialization.data(withJSONObject: x) { try? d.write(to: dir.appendingPathComponent("answer-\(id).json"), options: .atomic) } }
      if code.hasPrefix("native:") {
        switch code.dropFirst(7) {
        case "state": UNUserNotificationCenter.current().getPendingNotificationRequests { r in DispatchQueue.main.async { answer(["value": ["reminders": r.count, "awake": UIApplication.shared.isIdleTimerDisabled, "app": UIApplication.shared.applicationState.rawValue, "copy": Copy.read().count]]) } }
        case "times": let now = Date(); answer(["value": [Reminder.times(minute: 1439, done: nil, now: now).count, Reminder.times(minute: 1439, done: now, now: now).count, Reminder.times(minute: 0, done: nil, now: now).count, Reminder.times(minute: -1, done: nil, now: now).count]])
        case "start": let v = web(); answer(["value": ["app": UIApplication.shared.applicationState.rawValue, "up": ProcessInfo.processInfo.systemUptime - born, "loading": v?.isLoading ?? false, "progress": v?.estimatedProgress ?? -1, "url": v?.url?.absoluteString ?? "", "served": Files.served, "log": log]])
        case "away": answer(["value": away?.report() ?? [:]])
        case "listen": away?.listen(); answer(["value": true])
        case "pause": away?.pause(); answer(["value": true])
        case "resume": away?.resume(); answer(["value": true])
        default: answer(["error": "unknown"])
        }
        return
      }
      guard let w = web() else { return answer(["error": "no page"]) }
      // The plain call, not Swift's own version of it: that one needs a file that older iPhones do not have, and the app would not open.
      w.__callAsyncJavaScript(code, arguments: [:], inFrame: nil, in: .page) { v, e in if let e { answer(["error": "\((e as NSError).userInfo)"]) } else { answer(["value": v ?? NSNull()]) } }
    }
  }
}
#endif
