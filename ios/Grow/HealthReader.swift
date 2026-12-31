import GrowKit
import HealthKit

/// Reads the last week from Apple Health. It never writes.
struct HealthReader {
  let store: HKHealthStore

  static let types: Set<HKSampleType> = [
    .workoutType(), HKQuantityType(.stepCount), HKQuantityType(.dietaryWater), HKQuantityType(.dietaryEnergyConsumed), HKQuantityType(.bodyMass),
  ]

  func read() async throws -> HealthPayload {
    let window = SyncWindow()
    let recent = HKQuery.predicateForSamples(withStart: window.start, end: window.now, options: .strictStartDate)
    var payload = HealthPayload()

    let workouts = HKSampleQueryDescriptor(predicates: [.workout(recent)], sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)])
    for workout in try await workouts.result(for: store) {
      payload.addWorkout(start: workout.startDate, seconds: workout.duration, type: workout.workoutActivityType.name, now: window.now)
    }

    for (day, steps) in try await totals(.stepCount, .count(), window) { payload.addSteps(date: day, count: steps) }
    for (day, ml) in try await totals(.dietaryWater, .literUnit(with: .milli), window) { payload.addWater(date: day, milliliters: ml) }
    for (day, kcal) in try await totals(.dietaryEnergyConsumed, .kilocalorie(), window) { payload.addCalories(date: day, kcal: kcal) }

    let weights = HKSampleQueryDescriptor(
      predicates: [.quantitySample(type: HKQuantityType(.bodyMass), predicate: recent)],
      sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)])
    for sample in try await weights.result(for: store) {
      payload.addWeight(date: window.day(of: sample.startDate), kg: sample.quantity.doubleValue(for: .gramUnit(with: .kilo)))
    }
    return payload
  }

  /// Totals per day. Health counts steps from a phone and a watch only once.
  private func totals(_ kind: HKQuantityTypeIdentifier, _ unit: HKUnit, _ window: SyncWindow) async throws -> [(String, Double)] {
    let query = HKStatisticsCollectionQueryDescriptor(
      predicate: .quantitySample(type: HKQuantityType(kind), predicate: HKQuery.predicateForSamples(withStart: window.start, end: window.now)),
      options: .cumulativeSum, anchorDate: window.start, intervalComponents: DateComponents(day: 1))
    return try await query.result(for: store).statistics().compactMap { day in
      // A sample that began before the window would add an incomplete day.
      guard day.startDate >= window.start, let sum = day.sumQuantity() else { return nil }
      return (window.day(of: day.startDate), sum.doubleValue(for: unit))
    }
  }
}

extension HKWorkoutActivityType {
  /// A name for the common ones. The rest are just a workout, which counts the same.
  var name: String {
    switch self {
    case .running: "Running"
    case .walking: "Walking"
    case .hiking: "Hiking"
    case .cycling: "Cycling"
    case .swimming: "Swimming"
    case .rowing: "Rowing"
    case .elliptical: "Elliptical"
    case .stairClimbing, .stairs, .stepTraining: "Stairs"
    case .traditionalStrengthTraining, .functionalStrengthTraining: "Strength"
    case .coreTraining: "Core"
    case .highIntensityIntervalTraining: "HIIT"
    case .crossTraining, .mixedCardio: "Cardio"
    case .yoga: "Yoga"
    case .pilates: "Pilates"
    case .cardioDance, .socialDance: "Dance"
    case .climbing: "Climbing"
    case .tennis: "Tennis"
    case .pickleball: "Pickleball"
    case .basketball: "Basketball"
    case .soccer: "Soccer"
    case .golf: "Golf"
    case .downhillSkiing, .crossCountrySkiing: "Skiing"
    case .snowboarding: "Snowboarding"
    default: "Workout"
    }
  }
}
