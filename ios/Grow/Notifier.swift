import Foundation
import GrowKit
import UIKit
import UserNotifications

/// Says when a synced workout grew the tree, and reminds on the days someone chose. Everything stays on this phone.
@MainActor
final class Notifier {
  static let shared = Notifier()

  /// Shown by the web page, so the names match `Notices` in `native.ts`.
  struct Choices: Encodable {
    let grew: Bool
    let days: [Int]
    let time, allowed: String
  }

  private static let key = "notices"
  private static let grewID = "grew"
  private static let reminderIDs = (0..<NoticePlan.reminders).map { "move-\($0)" }

  private let center = UNUserNotificationCenter.current()
  private var plan = UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(NoticePlan.self, from: $0) } ?? NoticePlan() {
    didSet { if plan != oldValue { UserDefaults.standard.set(try? JSONEncoder().encode(plan), forKey: Self.key) } }
  }
  var onChange: ((Choices) -> Void)?
  /// iOS asking for permission, which it does only once.
  private(set) var asking: Task<Void, Never>?

  func choose(_ body: [String: String]) {
    guard plan.choose(grew: body["grew"], days: body["days"], time: body["time"]) else { return }
    schedule()
    guard plan.isWanted else { return report() }
    asking = Task {
      _ = try? await center.requestAuthorization(options: [.alert, .sound])
      // Reminders added before permission was given are lost.
      schedule()
      report()
    }
  }

  func report() {
    Task {
      let allowed = switch await center.notificationSettings().authorizationStatus {
      case .notDetermined: "unasked"
      case .denied: "no"
      default: "yes"
      }
      onChange?(Choices(grew: plan.grew, days: plan.days, time: plan.time, allowed: allowed))
    }
  }

  /// The page shows this tree now, so there is nothing left to tell.
  func saw(_ body: [String: String]) {
    // A page that was still loading when the app closed can report a tree nobody saw.
    guard UIApplication.shared.applicationState != .background, let growth = body["growth"].flatMap({ Int($0) }) else { return }
    let lines = (body["lines"] ?? "").split(separator: "\n").map(String.init)
    plan.saw(growth: growth, movedOn: body["moved"] == "yes" ? SyncWindow().day(of: .now) : nil, lines: lines)
    schedule()
  }

  /// They may be back from the phone's settings.
  func opened() {
    center.removeAllDeliveredNotifications()
    report()
  }

  func forget() {
    plan = NoticePlan()
    center.removeAllPendingNotificationRequests()
    center.removeAllDeliveredNotifications()
  }

  /// Called after every sync that reached the server.
  func synced(_ payload: HealthPayload, _ token: String) async {
    guard plan.isWanted else { return }
    let window = SyncWindow()
    let today = window.day(of: .now)
    if payload.hasWorkout(on: today, in: window), plan.moved(on: today) { schedule() }

    // While the app is open, the page shows what grew.
    let starts = payload.workoutStarts
    guard UIApplication.shared.applicationState == .background, plan.hasNew(starts) else { return }
    // Offline, this tries again after the next sync.
    guard let tree = try? await tree(token), token == TokenStore.load(), UIApplication.shared.applicationState == .background else { return }
    guard plan.grown(to: tree.growth, after: starts) else { return }
    schedule()
    if plan.grew { await add(Self.grewID, title: "Your tree grew", body: "Come and see what's different.", trigger: nil) }
  }

  private func tree(_ token: String) async throws -> TreeState {
    var request = URLRequest(url: Server.url.appending(path: "v1/tree"), timeoutInterval: 10)
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    return try JSONDecoder().decode(TreeState.self, from: try await URLSession.shared.data(for: request).0)
  }

  private func schedule() {
    center.removePendingNotificationRequests(withIdentifiers: Self.reminderIDs)
    let reminders = plan.upcoming(after: .now, in: SyncWindow())
    for (id, reminder) in zip(Self.reminderIDs, reminders) {
      let trigger = UNCalendarNotificationTrigger(dateMatching: reminder.at, repeats: false)
      center.add(request(id, title: "Feel like moving today?", body: reminder.line, trigger: trigger))
    }
  }

  private func add(_ id: String, title: String, body: String, trigger: UNNotificationTrigger?) async {
    try? await center.add(request(id, title: title, body: body, trigger: trigger))
  }

  private func request(_ id: String, title: String, body: String, trigger: UNNotificationTrigger?) -> UNNotificationRequest {
    let content = UNMutableNotificationContent()
    content.title = title
    content.body = body
    content.sound = .default
    return UNNotificationRequest(identifier: id, content: content, trigger: trigger)
  }
}
