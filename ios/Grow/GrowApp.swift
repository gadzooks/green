import GrowKit
import SwiftUI
import WidgetKit

@main
struct GrowApp: App {
  @UIApplicationDelegateAdaptor private var delegate: AppDelegate
  @Environment(\.scenePhase) private var phase

  /// The page that joins, after someone opens an invitation.
  @State private var invitation: URL?
  /// The Health screen is open, in the units chosen in FitGrove.
  @State private var health: HealthScreen.Units?

  var body: some Scene {
    WindowGroup {
      WebScreen(invitation: invitation) { health = $0 }
        .onOpenURL { if let page = InviteLink.page(for: $0, on: Server.url) { invitation = page } }
        .ignoresSafeArea()
        .background(Color("Night"))
        .sheet(item: $health) { HealthScreen(units: $0) }
        .preferredColorScheme(.dark)
    }
    .onChange(of: phase) {
      if phase == .active {
        HealthSync.shared.sync()
        Notifier.shared.opened()
      }
      // Shows anything logged by hand while the app was open.
      if phase == .background {
        WidgetCenter.shared.reloadAllTimelines()
        #if DEBUG
        SampleHealth.addLaterIfAsked()
        #endif
      }
    }
  }
}

final class AppDelegate: NSObject, UIApplicationDelegate {
  func application(_: UIApplication, didFinishLaunchingWithOptions _: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    Server.shareWithWidget()
    // iOS also launches the app in the background for new Health data, and expects this right away.
    HealthSync.shared.observe()
    return true
  }
}
