import Foundation
import WebKit

/// Hands the page its files from inside the app. Nothing comes from the internet.
final class Files: NSObject, WKURLSchemeHandler {
  static let scheme = "akasha"
  private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "webp": "image/webp", "woff2": "font/woff2", "caf": "audio/x-caf"]
  private let root = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true), missing: (String) -> Void
  #if DEBUG
  static var served = 0
  #endif
  init(missing: @escaping (String) -> Void) { self.missing = missing }

  func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
    guard let u = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
    var p = u.path; if p.hasSuffix(".ogg") { p = p.dropLast(3) + "caf" }      // the same recordings, in the box that every iPhone can open
    let data = p.contains("..") ? nil : try? Data(contentsOf: root.appendingPathComponent(p)); if data == nil && !p.hasSuffix("favicon.ico") { missing(p) }
    let type = Self.types[(p as NSString).pathExtension] ?? "text/plain", body = data ?? Data()
    let head = ["Content-Type": type.hasPrefix("text/") ? type + "; charset=utf-8" : type, "Content-Length": String(body.count), "Cache-Control": "no-store"]
    task.didReceive(HTTPURLResponse(url: u, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!); task.didReceive(body); task.didFinish()
    #if DEBUG
    Self.served += 1
    #endif
  }
  func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}               // every answer is given at once, so there is nothing to stop
}
