import AVFoundation
import UIKit
import UniformTypeIdentifiers
import WebKit

/// A window around the web app in www, plus what a page cannot do: keep playing, speak, remind, dim the screen, and keep a safe copy.
/// The page calls the same functions here as in the Android app, so it does not need to know which phone it is on.
final class MainController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate, UIGestureRecognizerDelegate {
  private static let calls = ["speak", "language", "ready", "problem", "hush", "rest", "remind", "dim", "backup", "restore", "practised", "hold", "keep", "plan", "now", "piece"]
  private var web: WKWebView?
  private var report: UITextView?
  private var trouble = "", ready = false, restarts = 0
  private var late: DispatchWorkItem?
  private var lit: CGFloat?                    // the person's own brightness, while the screen is dimmed
  private var dimmed = false, restoring = false, more = UIBackgroundTaskIdentifier.invalid
  private(set) lazy var away: Away = Away { [weak self] on in self?.sound.playing(on) }
  private lazy var voice: Voice = Voice { [weak self] on in self?.js("window.onSpeech&&onSpeech(\(on))") }
  private lazy var sound: Sound = Sound(lost: { [weak self] in if self?.away.active == true { self?.away.pause() } else { self?.js("window.onAudioLost&&onAudioLost()") } }, told: { [weak self] what in
    guard let self else { return }; if !self.away.active { return self.js("window.onMedia&&onMedia('\(what)')") }
    switch what { case "play": self.away.resume(); case "pause": self.away.pause(); default: self.away.stop() }
  })

  override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
  override var prefersHomeIndicatorAutoHidden: Bool { true }

  override func viewDidLoad() {
    super.viewDidLoad(); view.backgroundColor = .black; build()
    let edge = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(back)); edge.edges = .left; edge.delegate = self; view.addGestureRecognizer(edge)
    NotificationCenter.default.addObserver(self, selector: #selector(textSize), name: UIContentSizeCategory.didChangeNotification, object: nil)
    #if DEBUG
    Driver.away = away; Driver.start { [weak self] in self?.web }
    #endif
  }

  private func build() {
    let c = WKWebViewConfiguration(); c.setURLSchemeHandler(Files(missing: { [weak self] in self?.note("Missing from the app: \($0)") }), forURLScheme: Files.scheme)
    c.mediaTypesRequiringUserActionForPlayback = []; c.allowsInlineMediaPlayback = true
    c.userContentController.add(Weak(self), name: "app")
    c.userContentController.addUserScript(WKUserScript(source: bridge(), injectionTime: .atDocumentStart, forMainFrameOnly: true)); Away.kept = nil
    #if DEBUG
    if let s = Driver.before { c.userContentController.addUserScript(WKUserScript(source: s, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
    #endif
    let w = WKWebView(frame: view.bounds, configuration: c); w.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    w.isOpaque = false; w.backgroundColor = .black; w.scrollView.backgroundColor = .black; w.scrollView.contentInsetAdjustmentBehavior = .never; w.scrollView.bounces = false
    w.navigationDelegate = self; w.allowsLinkPreview = false
    web?.removeFromSuperview(); web = w; view.insertSubview(w, at: 0); expect(12)
    w.load(URLRequest(url: URL(string: "\(Files.scheme)://app/index.html")!))
  }

  /// Gives the page the functions it knows from Android, and puts the journal back if iOS has cleared the page's own storage.
  private func bridge() -> String {
    """
    (function () {
      var post = function (n) { return function () { window.webkit.messageHandlers.app.postMessage([n].concat([].slice.call(arguments))); }; }, phone = {};
      \(quote(Self.calls)).forEach(function (n) { phone[n] = post(n); });
      var keep = phone.keep, kept = \(quote(Copy.read())); delete phone.keep; window.Android = phone; window.iPhone = true;
      try { if (kept && !localStorage.getItem('akasha')) localStorage.setItem('akasha', kept); } catch (e) {}
      var set = Storage.prototype.setItem, drop = Storage.prototype.removeItem;
      Storage.prototype.setItem = function (k, v) { set.call(this, k, v); if (k === 'akasha') keep(String(v)); };
      Storage.prototype.removeItem = function (k) { drop.call(this, k); if (k === 'akasha') keep(''); };
      var away = \(quote(Away.kept ?? [:]));                  // a session that went on with the phone locked, before iOS closed the app
      try { if (away.min) { var s = JSON.parse(localStorage.getItem('akasha')); if (s.live) { s.live.min = away.min; s.live.at = away.at; localStorage.setItem('akasha', JSON.stringify(s)); } } } catch (e) {}
      try { navigator.audioSession.type = 'playback'; } catch (e) {}
    })();
    """
  }
  private func quote(_ x: Any) -> String { (try? JSONSerialization.data(withJSONObject: x, options: .fragmentsAllowed)).flatMap { String(data: $0, encoding: .utf8) } ?? "null" }
  private func js(_ code: String) { DispatchQueue.main.async { self.web?.evaluateJavaScript(code) } }

  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.frameInfo.isMainFrame, let a = m.body as? [Any], let name = a.first as? String else { return }
    #if DEBUG
    if ["ready", "problem"].contains(name) { Driver.note("\(a)") }
    #endif
    let text = a.count > 1 ? a[1] as? String ?? "" : "", on = a.count > 1 ? a[1] as? Bool ?? false : false
    switch name {
    case "speak": voice.say(text)
    case "hush": voice.hush()
    case "language": Reminder.language = text; Reminder.schedule()
    case "ready": ready = true; late?.cancel(); report?.removeFromSuperview(); report = nil; textSize()
    case "problem": note(text)
    case "hold": UIApplication.shared.isIdleTimerDisabled = on && (a.count > 3 ? a[3] as? Bool ?? false : false); sound.hold(on, a.count > 2 ? a[2] as? String ?? "" : "")
    case "rest": UIApplication.shared.isIdleTimerDisabled = false; sound.rest(text)
    case "dim": dim(on)
    case "remind": Reminder.set(a.count > 1 ? a[1] as? Int ?? -1 : -1) { [weak self] in self?.js("window.onReminder&&onReminder(false)") }
    case "practised": Reminder.practised()
    case "keep": Copy.write(text)
    case "plan": away.follow(text, at: number(a, 2))
    case "now": away.now(number(a, 1))
    case "piece": if a.count > 4 { away.piece(text, a[2] as? String ?? "", first: a[3] as? Bool ?? false, last: a[4] as? Bool ?? false) }
    case "backup": backup(text)
    case "restore": restoring = true; pick(UIDocumentPickerViewController(forOpeningContentTypes: [.json, .text, .data]))
    default: break
    }
  }

  private func number(_ a: [Any], _ i: Int) -> Double { a.count > i ? (a[i] as? NSNumber)?.doubleValue ?? 0 : 0 }

  // --- the screen --------------------------------------------------------------------------------------------
  /// Lying with closed eyes: the lamp of the screen goes almost out, but the page keeps running.
  private func dim(_ on: Bool) { dimmed = on; light() }
  private func light(_ front: Bool = true) {
    guard let s = view.window?.screen else { return }
    if dimmed && front { if lit == nil { lit = s.brightness }; s.brightness = 0.01 } else if let l = lit { s.brightness = l; lit = nil }
  }
  /// iOS leaves the brightness as an app set it, so the person's own comes back whenever they leave.
  func inFront(_ yes: Bool) { light(yes) }

  /// Out of sight, the phone's own player takes over from the page; back in sight, the page goes on from the same place.
  func outOfSight() {
    guard away.take() else { return }; js("window.onAway&&onAway()"); sound.playing(true)
    finish(); more = UIApplication.shared.beginBackgroundTask { [weak self] in self?.finish() }      // time for the page to finish making the music
    DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in self?.finish() }
  }
  private func finish() { if more != .invalid { UIApplication.shared.endBackgroundTask(more); more = .invalid } }
  func backInSight() { if let x = away.give() { js("window.onBack&&onBack(\(quote(x)))") } }

  /// Follows the text size chosen in the phone's settings, as far as the screens have room.
  @objc private func textSize() { let p = Int(min(150, max(100, UIFontMetrics(forTextStyle: .body).scaledValue(for: 100)))); js("document.documentElement.style.webkitTextSizeAdjust='\(p)%'") }

  // --- moving about ------------------------------------------------------------------------------------------
  @objc private func back(_ g: UIScreenEdgePanGestureRecognizer) { if g.state == .ended, g.translation(in: view).x > 50 { js("window.onAppBack&&onAppBack()") } }
  func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
  func webView(_ w: WKWebView, decidePolicyFor n: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let u = n.request.url, u.scheme != Files.scheme else { return decisionHandler(.allow) }
    decisionHandler(.cancel); if ["tel", "http", "https"].contains(u.scheme ?? "") { UIApplication.shared.open(u) }
  }

  // --- when something goes wrong: say why, instead of staying black ----------------------------------------------
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
    #if DEBUG
    Driver.note("the page process stopped")
    #endif
    sound.hold(false, ""); UIApplication.shared.isIdleTimerDisabled = false; dim(false); ready = false; restarts += 1
    if restarts <= 2 { build(); note("The page stopped and was restarted.") } else { note("The page keeps stopping.") }
  }
  func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) {
    #if DEBUG
    Driver.note("load failed: \(e)")
    #endif
    note(e.localizedDescription) }
  private func note(_ m: String) { if ready || trouble.count > 1500 { return }; trouble += m + "\n"; expect(2.5) }
  private func expect(_ secs: Double) { late?.cancel(); let w = DispatchWorkItem { [weak self] in self?.showReport() }; late = w; DispatchQueue.main.asyncAfter(deadline: .now() + secs, execute: w) }
  private func showReport() {
    if ready { return }; report?.removeFromSuperview(); let t = UITextView(frame: view.bounds.inset(by: view.safeAreaInsets)), v = Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? ""
    t.isEditable = false; t.backgroundColor = .black; t.textColor = UIColor(red: 0.95, green: 0.92, blue: 0.87, alpha: 1); t.font = .preferredFont(forTextStyle: .body); t.textContainerInset = UIEdgeInsets(top: 60, left: 24, bottom: 24, right: 24)
    t.text = "Akasha could not start.\n\nPlease send a screenshot of this page. If there is an iOS update in Settings, install it and open Akasha again.\n\niOS \(UIDevice.current.systemVersion)\nAkasha \(v)\n\n" + (trouble.isEmpty ? "The page gave no reason." : trouble)
    report = t; view.addSubview(t)
  }

  // --- a copy of the journal goes to a file the person chooses, and comes back from one ------------------------------
  private func backup(_ text: String) {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; let u = FileManager.default.temporaryDirectory.appendingPathComponent("akasha-\(f.string(from: Date())).json")
    do { try Data(text.utf8).write(to: u) } catch { return js("window.onBackup&&onBackup(false)") }
    restoring = false; pick(UIDocumentPickerViewController(forExporting: [u], asCopy: true))
  }
  private func pick(_ p: UIDocumentPickerViewController) { p.delegate = self; present(p, animated: true) }
  func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    if !restoring { return js("window.onBackup&&onBackup(true)") }
    var got: String?; if let u = urls.first {
      let open = u.startAccessingSecurityScopedResource(); defer { if open { u.stopAccessingSecurityScopedResource() } }
      if let size = try? u.resourceValues(forKeys: [.fileSizeKey]).fileSize, size < 8_000_000 { got = try? String(contentsOf: u, encoding: .utf8) }
    }
    js("window.onRestore&&onRestore(\(got.map(quote) ?? "null"))")
  }
}

/// The page's message list holds on to its listener. This one lets go.
private final class Weak: NSObject, WKScriptMessageHandler {
  weak var to: WKScriptMessageHandler?
  init(_ t: WKScriptMessageHandler) { to = t }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.userContentController(c, didReceive: m) }
}

/// A second copy of the journal and settings, outside the browser's storage and part of the phone's backups.
enum Copy {
  private static var url: URL? { try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("akasha.json") }
  static func read() -> String { url.flatMap { try? String(contentsOf: $0, encoding: .utf8) } ?? "" }
  static func write(_ t: String) { guard let u = url else { return }; if t.isEmpty { try? FileManager.default.removeItem(at: u) } else { try? Data(t.utf8).write(to: u, options: .atomic) } }
}
