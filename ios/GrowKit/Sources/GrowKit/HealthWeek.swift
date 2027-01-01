import Foundation

/// The last 7 days from Apple Health, arranged for a screen. It only repeats what was read: what it means for the tree is up to the server.
public struct HealthWeek: Equatable, Sendable {
  public struct Day: Identifiable, Equatable, Sendable {
    /// A date like 2026-12-26.
    public let id: String
    public let start: Date
    public var minutes = 0
    public var steps = 0.0
  }
  public struct Workout: Identifiable, Equatable, Sendable {
    public let id: Int
    public let type: String
    public let start: Date
    public let minutes: Int
  }

  /// Oldest first, today last.
  public private(set) var days: [Day]
  /// Newest first.
  public let workouts: [Workout]
  /// Today's totals, or nil if nothing was logged.
  public let water, calories: Double?
  /// The latest weigh-in.
  public let weight: Double?

  public init(_ payload: HealthPayload, in window: SyncWindow) {
    days = (0..<SyncWindow.days).map { offset in
      let start = window.calendar.date(byAdding: .day, value: offset, to: window.start)!
      return Day(id: window.day(of: start), start: start)
    }
    workouts = payload.workouts
      .compactMap { one in (try? Date(one.start, strategy: .iso8601)).map { (one, $0) } }
      .sorted { $0.1 > $1.1 }.enumerated()
      .map { Workout(id: $0, type: $1.0.type, start: $1.1, minutes: $1.0.minutes) }
    let today = window.day(of: window.now)
    water = payload.water.first { $0.date == today }?.amount
    calories = payload.calories.first { $0.date == today }?.kcal
    weight = payload.weights.max { $0.date < $1.date }?.kg
    for i in days.indices {
      days[i].minutes = workouts.filter { window.day(of: $0.start) == days[i].id }.map(\.minutes).reduce(0, +)
      days[i].steps = payload.steps.first { $0.date == days[i].id }?.amount ?? 0
    }
  }

  public var hasSteps: Bool { days.contains { $0.steps > 0 } }
  public var isEmpty: Bool { workouts.isEmpty && !hasSteps && water == nil && calories == nil && weight == nil }

  /// Good news or an invitation, never what is missing.
  public var headline: String {
    switch workouts.count {
    case 0: "Your next workout will show up here"
    case 1: "1 workout in the last 7 days"
    default: "\(workouts.count) workouts in the last 7 days"
    }
  }
}
