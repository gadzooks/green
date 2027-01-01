#if DEBUG
import HealthKit
import UIKit

/// Fills an empty simulator with a little Health data. Launch with `-sampleHealth YES`,
/// or with `-sampleHealth later` to add a workout each time the app closes, like one that arrives from a watch.
@MainActor
enum SampleHealth {
  private static let asked = UserDefaults.standard.string(forKey: "sampleHealth")

  static func addIfAsked(to store: HKHealthStore) async throws {
    #if targetEnvironment(simulator)
    guard let asked else { return }
    try await store.requestAuthorization(toShare: HealthReader.types, read: HealthReader.types)
    guard asked == "YES" else { return }
    let start = Date.now.addingTimeInterval(-3600)
    func sample(_ kind: HKQuantityTypeIdentifier, _ unit: HKUnit, _ value: Double) -> HKSample {
      HKQuantitySample(type: HKQuantityType(kind), quantity: HKQuantity(unit: unit, doubleValue: value), start: start, end: start)
    }
    try await store.save([
      sample(.stepCount, .count(), 4321), sample(.dietaryWater, .literUnit(with: .milli), 750),
      sample(.dietaryEnergyConsumed, .kilocalorie(), 640), sample(.bodyMass, .gramUnit(with: .kilo), 81.5),
    ])
    try await addWorkout(to: store, start)
    #endif
  }

  static func addLaterIfAsked() {
    #if targetEnvironment(simulator)
    guard asked == "later" else { return }
    // Time to notice and send it before iOS pauses the app.
    let extra = UIApplication.shared.beginBackgroundTask()
    Task {
      try? await addWorkout(to: HKHealthStore(), .now.addingTimeInterval(-1900))
      await HealthSync.shared.sync()?.value
      UIApplication.shared.endBackgroundTask(extra)
    }
    #endif
  }

  private static func addWorkout(to store: HKHealthStore, _ start: Date) async throws {
    let config = HKWorkoutConfiguration()
    config.activityType = .running
    let workout = HKWorkoutBuilder(healthStore: store, configuration: config, device: nil)
    try await workout.beginCollection(at: start)
    try await workout.endCollection(at: start.addingTimeInterval(1860))
    try await workout.finishWorkout()
  }
}
#endif
