import AVFoundation

/// iOS soon freezes a page whose app is out of sight, so the page cannot play with the phone locked. This player can.
/// The page tells it ahead of time what comes when. It takes over as the app leaves the screen and gives the place back on return.
final class Away {
  struct Event: Decodable { let t: Double; let voice: String?; let clip: String?; let gain: Float }
  struct Plan: Decodable { let events: [Event]; let level: [[Double]]; let total: Double?; let stop: Double?; let bed: String }
  enum State { case idle, playing, paused, over }

  private(set) var state = State.idle { didSet { if state != oldValue { changed(state == .playing) } } }
  private var plan: Plan?, base = 0.0, since = 0.0          // the place in the plan, and the moment it was true
  private var next = 0, endedAt = Date(), timer: Timer?, noted = 0.0, duck: Float = 1, talkUntil = 0.0
  private var parts: [String: Data] = [:], clips: [String: AVAudioPCMBuffer] = [:], bed: (key: String, sound: AVAudioPCMBuffer)?, bedOn = false
  private let engine = AVAudioEngine(), music = AVAudioPlayerNode(), stereo = AVAudioFormat(standardFormatWithSampleRate: 24000, channels: 2)!, mono = AVAudioFormat(standardFormatWithSampleRate: 48000, channels: 1)!
  private var tones: [AVAudioPlayerNode] = [], voices: [AVAudioPlayerNode] = [], turn = 0, ready = false
  private let changed: (Bool) -> Void
  init(changed: @escaping (Bool) -> Void) { self.changed = changed }

  private var clock: Double { ProcessInfo.processInfo.systemUptime }
  var place: Double { state == .paused || state == .over ? base : base + clock - since }
  var active: Bool { state != .idle }

  // --- what the page sends ahead of time ------------------------------------------------------------------------
  func follow(_ json: String, at: Double) { guard !active else { return }; plan = json.isEmpty ? nil : try? JSONDecoder().decode(Plan.self, from: Data(json.utf8)); now(at) }
  func now(_ t: Double) { guard !active else { return }; base = t; since = clock }
  func piece(_ key: String, _ text: String, first: Bool, last: Bool) {
    guard let d = Data(base64Encoded: text) else { return }; if first { parts[key] = d } else { parts[key]?.append(d) }
    guard last, let all = parts.removeValue(forKey: key), let b = AVAudioPCMBuffer(pcmFormat: stereo, frameCapacity: AVAudioFrameCount(all.count / 4)), let ch = b.floatChannelData else { return }
    b.frameLength = b.frameCapacity; all.withUnsafeBytes { p in let s = p.bindMemory(to: Int16.self); for i in 0..<Int(b.frameLength) { ch[0][i] = Float(s[2 * i]) / 32768; ch[1][i] = Float(s[2 * i + 1]) / 32768 } }
    if key.hasPrefix("b") && !key.contains("|") { clips[key] = b } else { bed = (key, b); if state == .playing { startBed() } }
  }

  // --- taking over and giving back --------------------------------------------------------------------------------
  /// True if there was something to go on with.
  func take() -> Bool {
    guard !active, let p = plan else { return false }; if let s = p.stop, place >= s { return false }
    base = place; since = clock; guard play() else { return false }; return true
  }
  /// Where it has got to. The page goes on from here.
  func give() -> [String: Any]? {
    guard active else { return nil }; let r: [String: Any] = ["t": place, "paused": state == .paused, "over": state == .over, "at": Int((state == .over ? endedAt : Date()).timeIntervalSince1970 * 1000)]
    timer?.invalidate(); engine.stop(); bedOn = false; Self.kept = nil; let t = place; state = .idle; base = t; since = clock; return r
  }
  func pause() { guard state == .playing else { return }; base = place; state = .paused; quiet() }
  func resume() { guard state == .paused else { return }; since = clock; if !play() { state = .paused } }
  func stop() { guard state == .playing || state == .paused else { return }; base = place; over() }

  private func over() { endedAt = Date(); note(); state = .over; quiet(); if let m = minutes, m >= 1 { Reminder.practised() } }
  private func quiet() { timer?.invalidate(); for n in [music] + tones + voices { n.stop() }; engine.pause(); bedOn = false }

  private func play() -> Bool {
    guard let p = plan else { return false }; let s = AVAudioSession.sharedInstance()
    if !ready {
      for (n, f) in [(music, stereo)] { engine.attach(n); engine.connect(n, to: engine.mainMixerNode, format: f) }
      tones = (0..<5).map { _ in AVAudioPlayerNode() }; voices = (0..<2).map { _ in AVAudioPlayerNode() }
      for n in tones { engine.attach(n); engine.connect(n, to: engine.mainMixerNode, format: stereo) }; for n in voices { engine.attach(n); engine.connect(n, to: engine.mainMixerNode, format: mono) }; ready = true
    }
    do { try s.setCategory(.playback, mode: .default); try s.setActive(true); try engine.start() } catch { print("away:", error); return false }
    for n in tones + voices { n.play() }; let t = base; next = p.events.firstIndex { $0.t > t } ?? p.events.count; duck = 1; talkUntil = 0; noted = t; state = .playing; startBed(fadeIn: true)
    let w = Timer(timeInterval: 0.1, repeats: true) { [weak self] _ in self?.tick() }; RunLoop.main.add(w, forMode: .common); timer = w; tick(); return true
  }
  private var rise: Float = 1
  private func startBed(fadeIn: Bool = false) { guard !bedOn, let b = bed, let k = plan?.bed, !k.isEmpty else { return }; music.scheduleBuffer(b.sound, at: nil, options: .loops); rise = 0; music.volume = 0; music.play(); bedOn = true }

  /// How loud the music should be here: the plan names the moments where it changes, and how slowly.
  static func level(_ steps: [[Double]], at t: Double) -> Float { var v = 1.0; for s in steps where s.count == 3 && t >= s[0] { v += (s[1] - v) * min(1, (t - s[0]) / max(0.01, s[2])) }; return Float(v) }

  private func tick() {
    guard state == .playing, let p = plan else { return }; let t = place
    if let s = p.stop, t >= s { base = p.total.map { $0 + 6 } ?? s; return over() }
    while next < p.events.count, p.events[next].t < t + 2 { let e = p.events[next]; next += 1; start(e, in: e.t - t) }
    duck += ((clock < talkUntil ? 0.45 : 1) - duck) * 0.18; rise = min(1, rise + 0.08); music.volume = Self.level(p.level, at: t) * duck * rise
    if t - noted > 15 { noted = t; note() }
  }
  private func start(_ e: Event, in wait: Double) {
    let at = AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: max(0.02, wait))); turn += 1
    if let c = e.clip, let b = clips[c] { let n = tones[turn % tones.count]; n.stop(); n.volume = e.gain; n.scheduleBuffer(b, at: at); n.play() }
    else if let v = e.voice, let f = try? AVAudioFile(forReading: Bundle.main.bundleURL.appendingPathComponent("www/voice/\(v).caf")), f.processingFormat == mono, let b = AVAudioPCMBuffer(pcmFormat: mono, frameCapacity: AVAudioFrameCount(f.length)), (try? f.read(into: b)) != nil {
      let n = voices[turn % voices.count]; n.volume = e.gain; n.scheduleBuffer(b, at: at); talkUntil = max(talkUntil, clock + wait + Double(b.frameLength) / 48000); spoken += 1
    }
  }
  private(set) var spoken = 0

  // --- if iOS closes the app before the person comes back, the session still reaches the journal ------------------------
  private var minutes: Int? { plan?.total.map { Int(min(place, $0) / 60) } }
  static var kept: [String: Int]? { get { UserDefaults.standard.dictionary(forKey: "away") as? [String: Int] } set { UserDefaults.standard.set(newValue, forKey: "away") } }
  private func note() { if let m = minutes, m >= 1 { Self.kept = ["min": m, "at": Int(Date().timeIntervalSince1970 * 1000)] } }

  #if DEBUG
  func report() -> [String: Any] { ["state": "\(state)", "t": place, "bed": bedOn, "clips": clips.keys.sorted(), "beds": bed?.key ?? "", "next": next, "events": plan?.events.count ?? -1, "spoken": spoken, "peak": peak] }
  private var peak: Float = 0
  func listen() { engine.mainMixerNode.installTap(onBus: 0, bufferSize: 4096, format: nil) { [weak self] b, _ in if let c = b.floatChannelData { var m: Float = 0; for i in 0..<Int(b.frameLength) { m = max(m, abs(c[0][i])) }; self?.peak = max((self?.peak ?? 0) * 0.98, m) } } }
  #endif
}
