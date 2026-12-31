import GrowKit
import SwiftUI

@main
struct GrowApp: App {
  @UIApplicationDelegateAdaptor private var delegate: AppDelegate
  @Environment(\.scenePhase) private var phase

  /// The page that joins, after someone opens an invitation.
  @State private var invitation: URL?

  var body: some Scene {
    WindowGroup {
      WebScreen(invitation: invitation)
        .onOpenURL { if let page = InviteLink.page(for: $0, on: Server.url) { invitation = page } }
        .ignoresSafeArea()
        .background(Color("Night"))
        .preferredColorScheme(.dark)
    }
    .onChange(of: phase) {
      if phase == .active { HealthSync.shared.sync() }
    }
  }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(_: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    // iOS also launches the app in the background for new Health data, and expects this right away.
    HealthSync.shared.observe()
    return true
  }
}

enum Server {
  static let live = URL(string: "https://grow.karwande.workers.dev")!

  /// Debug builds can use another server: launch with `-server http://localhost:8797`.
  static let url: URL = {
    #if DEBUG
    if let text = UserDefaults.standard.string(forKey: "server"), let url = URL(string: text) { return url }
    #endif
    return live
  }()
}
