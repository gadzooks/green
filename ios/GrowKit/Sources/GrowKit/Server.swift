import Foundation

public enum Server {
  public static let live = URL(string: "https://grow.karwande.workers.dev")!

  /// A rehearsal copy with made-up data.
  static let staging = URL(string: "https://grow-staging.karwande.workers.dev")!

  /// Simulators use staging, so work in progress never touches real data. A real iPhone always uses the live site,
  /// because its Health data is real and doesn't belong on staging.
  /// Debug builds can use another server: launch the app with `-server http://localhost:8797`.
  public static let url: URL = {
    #if DEBUG
    if let text = UserDefaults.standard.string(forKey: "server") ?? TokenStore.load("debug-server"), let url = URL(string: text) { return url }
    #if targetEnvironment(simulator)
    return staging
    #endif
    #endif
    return live
  }()

  /// Launch arguments reach only the app, so this passes the debug server on to the widget, or clears an earlier one.
  /// Call it before anything reads `url`.
  public static func shareWithWidget() {
    #if DEBUG
    TokenStore.save(UserDefaults.standard.string(forKey: "server"), "debug-server")
    #endif
  }
}
