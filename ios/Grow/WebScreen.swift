import GrowKit
import SwiftUI
import WebKit

/// The FitGrove web app, full screen. It hands over the token and shows how the Health sync went.
struct WebScreen: UIViewRepresentable {
  let invitation: URL?
  /// The page asked for the phone's own Health screen.
  let onHealth: (HealthScreen.Units) -> Void

  /// What this build can do beyond the first one. The page offers only these, so an older build never shows a dead button.
  private static let abilities = "window.growApp = { can: ['apple', 'health'] }"

  func makeCoordinator() -> Coordinator { Coordinator(onHealth: onHealth) }

  func makeUIView(context: Context) -> WKWebView {
    let config = WKWebViewConfiguration()
    // Lets the service worker run. Only the live site is listed in Info.plist.
    config.limitsNavigationsToAppBoundDomains = Server.url == Server.live
    config.userContentController.add(context.coordinator, name: "grow")
    config.userContentController.addUserScript(WKUserScript(source: Self.abilities, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    let view = WKWebView(frame: .zero, configuration: config)
    view.isOpaque = false
    view.backgroundColor = UIColor(named: "Night")
    view.scrollView.contentInsetAdjustmentBehavior = .never
    view.navigationDelegate = context.coordinator
    #if DEBUG
    view.isInspectable = true
    #endif
    context.coordinator.start(view)
    return view
  }

  func updateUIView(_: WKWebView, context: Context) { context.coordinator.open(invitation) }

  @MainActor
  final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    private weak var view: WKWebView?
    private var invitation: URL?
    private let onHealth: (HealthScreen.Units) -> Void
    private var apple: AppleSignIn?

    init(onHealth: @escaping (HealthScreen.Units) -> Void) { self.onHealth = onHealth }

    func start(_ view: WKWebView) {
      self.view = view
      HealthSync.shared.onStatus = { [weak self] in
        if let status = HealthSync.shared.status { self?.tell("health", status) }
      }
      Notifier.shared.onChange = { [weak self] in self?.tell("notices", $0) }
      load()
    }

    /// If the page is already open, only the part after the # changes, and the page notices. It ignores the code when someone is connected.
    func open(_ invitation: URL?) {
      guard let invitation, invitation != self.invitation else { return }
      self.invitation = invitation
      load()
    }

    private func load() { view?.load(URLRequest(url: invitation ?? Server.url)) }

    private func tell(_ event: String, _ detail: some Encodable) {
      guard let json = try? JSONEncoder().encode(detail) else { return }
      view?.evaluateJavaScript("dispatchEvent(new CustomEvent('grow:\(event)', { detail: \(String(decoding: json, as: UTF8.self)) }))")
    }

    func userContentController(_: WKUserContentController, didReceive message: WKScriptMessage) {
      let origin = message.frameInfo.securityOrigin
      guard message.frameInfo.isMainFrame, origin.host == Server.url.host(), origin.protocol == Server.url.scheme,
        let body = message.body as? [String: String]
      else { return }
      switch body["type"] {
      case "connect": if let token = body["token"] { HealthSync.shared.connect(token) }
      case "disconnect":
        HealthSync.shared.disconnect()
        Notifier.shared.forget()
      case "apple": if let nonce = body["nonce"] { signIn(nonce) }
      case "health": onHealth(body["units"] == "kg" ? .kg : .lb)
      case "sync": HealthSync.shared.sync()
      case "notices": Notifier.shared.report()
      case "notify": Notifier.shared.choose(body)
      case "seen": Notifier.shared.saw(body)
      case "phoneSettings": if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
      default: break
      }
    }

    /// One sheet at a time. The page waits for an answer before it can ask again, unless it was reloaded.
    private func signIn(_ nonce: String) {
      guard apple == nil, let window = view?.window else { return tell("apple", AppleSignIn.Reply(state: "cancelled")) }
      apple = AppleSignIn(nonce: nonce, over: window) { [weak self] reply in
        self?.apple = nil
        self?.tell("apple", reply)
      }
    }

    func webView(_: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
      guard let url = action.request.url, url.host() != Server.url.host(), ["http", "https"].contains(url.scheme) else { return .allow }
      await UIApplication.shared.open(url)
      return .cancel
    }

    /// Only happens before the service worker has saved the app, so mostly on a first launch without a connection.
    func webView(_ view: WKWebView, didFailProvisionalNavigation _: WKNavigation!, withError error: Error) {
      guard (error as? URLError)?.code != .cancelled else { return }
      let alert = UIAlertController(title: "Can't reach FitGrove", message: error.localizedDescription, preferredStyle: .alert)
      alert.addAction(UIAlertAction(title: "Try again", style: .default) { [weak self] _ in self?.load() })
      view.window?.rootViewController?.present(alert, animated: true)
    }

    /// iOS can stop the page to free memory, which leaves it blank.
    func webViewWebContentProcessDidTerminate(_: WKWebView) { load() }
  }
}
