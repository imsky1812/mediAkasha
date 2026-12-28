import UIKit

@main final class AppDelegate: UIResponder, UIApplicationDelegate {
  func application(_ app: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let c = UISceneConfiguration(name: "Main", sessionRole: session.role); c.delegateClass = SceneDelegate.self; return c
  }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private var main: MainController? { window?.rootViewController as? MainController }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let s = scene as? UIWindowScene else { return }
    let w = UIWindow(windowScene: s); w.overrideUserInterfaceStyle = .dark; w.backgroundColor = .black; w.rootViewController = MainController(); w.makeKeyAndVisible(); window = w
  }
  func sceneDidBecomeActive(_ scene: UIScene) { main?.inFront(true); Reminder.schedule() }
  func sceneWillResignActive(_ scene: UIScene) { main?.inFront(false) }
  func sceneDidEnterBackground(_ scene: UIScene) { main?.outOfSight() }
  func sceneWillEnterForeground(_ scene: UIScene) { main?.backInSight() }
}
