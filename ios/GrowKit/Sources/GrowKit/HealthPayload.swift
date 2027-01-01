import Foundation

/// The body of `POST /v1/ingest/health`.
///
/// The server refuses the whole request if any value is out of range, so one odd sample would block
/// every later sync. The `add` functions skip those instead. The limits match `validate.ts`.
public struct HealthPayload: Encodable, Equatable, Sendable {
  public struct Workout: Encodable, Equatable, Sendable { public let start: String; public let minutes: Int; public let type: String }
  public struct Calories: Encodable, Equatable, Sendable { public let date: String; public let kcal: Double }
  public struct Total: Encodable, Equatable, Sendable { public let date: String; public let amount: Double }
  public struct Weight: Encodable, Equatable, Sendable { public let date: String; public let kg: Double }

  public private(set) var workouts: [Workout] = []
  public private(set) var calories: [Calories] = []
  public private(set) var water: [Total] = []
  public private(set) var steps: [Total] = []
  public private(set) var weights: [Weight] = []

  /// The most items the server takes in one list.
  static let maxItems = 100

  public init() {}

  /// Add the newest first, since those are the ones kept if there are too many.
  public mutating func addWorkout(start: Date, seconds: Double, type: String, now: Date) {
    // Whole minutes, rounded down, so a workout never counts as longer than it was.
    let minutes = Int(seconds / 60)
    guard (1...1440).contains(minutes), start <= now, workouts.count < Self.maxItems else { return }
    workouts.append(Workout(start: start.formatted(.iso8601), minutes: minutes, type: type))
  }

  public var workoutStarts: Set<String> { Set(workouts.map(\.start)) }

  public func hasWorkout(on day: String, in window: SyncWindow) -> Bool {
    workouts.contains { (try? Date($0.start, strategy: .iso8601)).map(window.day) == day }
  }

  public mutating func addCalories(date: String, kcal: Double) {
    guard kcal >= 1, kcal <= 20_000 else { return }
    calories.append(Calories(date: date, kcal: kcal.rounded()))
  }

  public mutating func addWater(date: String, milliliters: Double) {
    guard milliliters >= 1, milliliters <= 20_000 else { return }
    water.append(Total(date: date, amount: milliliters.rounded()))
  }

  public mutating func addSteps(date: String, count: Double) {
    guard count >= 1, count <= 200_000 else { return }
    steps.append(Total(date: date, amount: count.rounded()))
  }

  /// Add the newest first. Only the last weigh-in of each day is kept.
  public mutating func addWeight(date: String, kg: Double) {
    guard (20...500).contains(kg), !weights.contains(where: { $0.date == date }) else { return }
    weights.append(Weight(date: date, kg: (kg * 100).rounded() / 100))
  }
}

/// The days a sync covers, in the phone's timezone.
public struct SyncWindow: Sendable {
  public static let days = 7
  public let calendar: Calendar
  /// Midnight at the start of the first day.
  public let start: Date
  public let now: Date

  public init(now: Date = .now, timeZone: TimeZone = .current) {
    // Not the phone's own calendar, which may count years differently.
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    self.calendar = calendar
    self.now = now
    start = calendar.date(byAdding: .day, value: 1 - Self.days, to: calendar.startOfDay(for: now))!
  }

  /// A date like 2026-12-26.
  public func day(of date: Date) -> String {
    let parts = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
  }
}
