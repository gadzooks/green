import Foundation
import GrowKit
import HealthKit
import Observation
import WidgetKit

/// Sends the last week of Health data to the server. Sending the same data again is safe.
@MainActor
@Observable
final class HealthSync {
  static let shared = HealthSync()

  /// Shown by the web page, so the names match `HealthStatus` in `native.ts`.
  struct Status: Encodable {
    struct Found: Encodable { let workouts, steps, water, calories, weights: Int }
    var state: String
    var at: Double?
    var found: Found?
    var message: String?
  }

  private struct Problem: LocalizedError { let errorDescription: String? }

  private let store = HKHealthStore()
  private var token = TokenStore.load()
  private var observer: HKObserverQuery?
  private var running: Task<Void, Never>?
  private var again = false
  /// What the server already has, so nothing is sent twice while the app stays open.
  private var sent: HealthPayload?

  private(set) var status: Status? { didSet { onStatus?() } }
  @ObservationIgnored var onStatus: (() -> Void)?
  /// What the last look at Health found, for the phone's own screen about it. Only in memory.
  private(set) var week: HealthWeek?

  /// Called whenever the page opens. iOS asks for permission only the first time.
  func connect(_ token: String) {
    if token != self.token {
      TokenStore.save(token)
      WidgetCenter.shared.reloadAllTimelines()
      self.token = token
      sent = nil
    }
    Task {
      do {
        // Two questions at once would hide one behind the other.
        await Notifier.shared.asking?.value
        #if DEBUG
        try await SampleHealth.addIfAsked(to: store)
        #endif
        try await store.requestAuthorization(toShare: [], read: HealthReader.types)
        observe()
        sync()
      } catch {
        status = Status(state: "failed", message: error.localizedDescription)
      }
    }
  }

  func disconnect() {
    guard token != nil else { return }
    TokenStore.save(nil)
    WidgetCenter.shared.reloadAllTimelines()
    token = nil
    sent = nil
    week = nil
    if let observer { store.stop(observer) }
    observer = nil
    store.disableAllBackgroundDelivery { _, _ in }
  }

  /// Asks iOS to wake the app when new data arrives. iOS decides how often.
  func observe() {
    guard token != nil, observer == nil, HKHealthStore.isHealthDataAvailable() else { return }
    let query = HKObserverQuery(queryDescriptors: HealthReader.types.map { HKQueryDescriptor(sampleType: $0, predicate: nil) }) { _, _, done, error in
      // iOS wakes the app less and less if this is never called, so call it even after a failure.
      let finish = UncheckedDone(call: done)
      guard error == nil else { return finish.call() }
      Task { @MainActor in
        await HealthSync.shared.sync()?.value
        finish.call()
      }
    }
    observer = query
    store.execute(query)
    for type in HealthReader.types { store.enableBackgroundDelivery(for: type, frequency: .immediate) { _, _ in } }
  }

  /// One sync at a time. A request during a sync runs once more afterwards, to catch data that just arrived.
  @discardableResult
  func sync() -> Task<Void, Never>? {
    guard token != nil else { return nil }
    if let running {
      again = true
      return running
    }
    let task = Task {
      repeat {
        again = false
        await syncOnce()
      } while again
      running = nil
    }
    running = task
    return task
  }

  private func syncOnce() async {
    guard let token else { return }
    status = Status(state: "syncing")
    do {
      let payload = try await HealthReader(store: store).read()
      if token == self.token { week = HealthWeek(payload, in: SyncWindow()) }
      if payload != sent {
        try await send(payload, token)
        WidgetCenter.shared.reloadAllTimelines()
        // The person may have changed while this was being sent.
        if token == self.token { sent = payload }
      }
      if token == self.token { await Notifier.shared.synced(payload, token) }
      status = Status(state: "ok", at: Date.now.timeIntervalSince1970 * 1000, found: .init(
        workouts: payload.workouts.count, steps: payload.steps.count, water: payload.water.count,
        calories: payload.calories.count, weights: payload.weights.count))
    } catch {
      status = Status(state: "failed", message: error.localizedDescription)
    }
  }

  private func send(_ payload: HealthPayload, _ token: String) async throws {
    var request = URLRequest(url: Server.url.appending(path: "v1/ingest/health"), timeoutInterval: 20)
    request.httpMethod = "POST"
    request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.httpBody = try JSONEncoder().encode(payload)
    let (data, response) = try await URLSession.shared.data(for: request)
    let code = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard code != 200 else { return }
    let explained = try? JSONDecoder().decode([String: String].self, from: data)["error"]
    throw Problem(errorDescription: explained ?? "Server error \(code)")
  }
}

/// HealthKit's callback isn't marked as safe to pass between threads, but it is documented to be called from any.
private struct UncheckedDone: @unchecked Sendable { let call: () -> Void }
