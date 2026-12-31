#if DEBUG
import HealthKit

/// Fills an empty simulator with a little Health data. Launch with `-sampleHealth YES`.
enum SampleHealth {
  static func addIfAsked(to store: HKHealthStore) async throws {
    #if targetEnvironment(simulator)
    guard UserDefaults.standard.bool(forKey: "sampleHealth") else { return }
    try await store.requestAuthorization(toShare: HealthReader.types, read: HealthReader.types)
    let start = Date.now.addingTimeInterval(-3600)
    func sample(_ kind: HKQuantityTypeIdentifier, _ unit: HKUnit, _ value: Double) -> HKSample {
      HKQuantitySample(type: HKQuantityType(kind), quantity: HKQuantity(unit: unit, doubleValue: value), start: start, end: start)
    }
    try await store.save([
      sample(.stepCount, .count(), 4321), sample(.dietaryWater, .literUnit(with: .milli), 750),
      sample(.dietaryEnergyConsumed, .kilocalorie(), 640), sample(.bodyMass, .gramUnit(with: .kilo), 81.5),
    ])
    let config = HKWorkoutConfiguration()
    config.activityType = .running
    let workout = HKWorkoutBuilder(healthStore: store, configuration: config, device: nil)
    try await workout.beginCollection(at: start)
    try await workout.endCollection(at: start.addingTimeInterval(1860))
    try await workout.finishWorkout()
    #endif
  }
}
#endif
