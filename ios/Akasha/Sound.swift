import AVFoundation
import MediaPlayer
import UIKit

/// Lets the sound go on with the phone locked or on silent, and puts Pause and Play on the lock screen.
final class Sound {
  private let lost: () -> Void, told: (String) -> Void
  private var on = false, title = ""
  init(lost: @escaping () -> Void, told: @escaping (String) -> Void) {
    self.lost = lost; self.told = told; let n = NotificationCenter.default
    n.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] m in if self?.on == true, m.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue { lost() } }
    n.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] m in if self?.on == true, m.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { lost() } }
    let c = MPRemoteCommandCenter.shared()
    for (cmd, what) in [(c.playCommand, "play"), (c.pauseCommand, "pause"), (c.stopCommand, "stop")] { cmd.addTarget { [weak self] _ in self?.told(what); return .success } }
    for cmd in [c.nextTrackCommand, c.previousTrackCommand, c.skipForwardCommand, c.skipBackwardCommand, c.changePlaybackPositionCommand] { cmd.isEnabled = false }
  }
  func hold(_ yes: Bool, _ title: String) {
    if yes { self.title = title; on = true; show(title, playing: true) }          // in front, the page's own sound looks after the phone's audio
    else if on || !self.title.isEmpty { on = false; self.title = ""; MPNowPlayingInfoCenter.default().nowPlayingInfo = nil; try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
  }
  /// Paused: the buttons stay, but the phone may sleep.
  func rest(_ title: String) { on = false; show(title, playing: false) }

  /// The phone's own player started, paused or stopped.
  func playing(_ yes: Bool) { if !title.isEmpty { on = yes; show(title, playing: yes) } }

  private func show(_ title: String, playing: Bool) {
    var i: [String: Any] = [MPMediaItemPropertyTitle: title, MPMediaItemPropertyArtist: Reminder.say("Akasha", "आकाश"), MPNowPlayingInfoPropertyIsLiveStream: true, MPNowPlayingInfoPropertyPlaybackRate: playing ? 1.0 : 0.0]
    if let p = UIImage(named: "Cover") { i[MPMediaItemPropertyArtwork] = MPMediaItemArtwork(boundsSize: p.size) { _ in p } }
    MPNowPlayingInfoCenter.default().nowPlayingInfo = i; MPNowPlayingInfoCenter.default().playbackState = playing ? .playing : .paused
  }
}

/// The phone's own voice, for a line that has no recording.
final class Voice: NSObject, AVSpeechSynthesizerDelegate, @unchecked Sendable {
  private let s = AVSpeechSynthesizer(), speaking: (Bool) -> Void
  init(speaking: @escaping (Bool) -> Void) { self.speaking = speaking; super.init(); s.delegate = self }
  func say(_ t: String) { hush(); let u = AVSpeechUtterance(string: t); u.voice = AVSpeechSynthesisVoice(language: Reminder.say("en-IN", "hi-IN")); u.rate = AVSpeechUtteranceDefaultSpeechRate * 0.82; u.pitchMultiplier = 0.92; s.speak(u) }
  func hush() { s.stopSpeaking(at: .immediate) }
  func speechSynthesizer(_ s: AVSpeechSynthesizer, didStart u: AVSpeechUtterance) { speaking(true) }
  func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish u: AVSpeechUtterance) { speaking(false) }
  func speechSynthesizer(_ s: AVSpeechSynthesizer, didCancel u: AVSpeechUtterance) { speaking(false) }
}
