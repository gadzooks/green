import Foundation
import Testing
@testable import GrowKit

private let now = try! Date("2026-12-30T20:00:00Z", strategy: .iso8601)

@Test func writesWhatTheServerExpects() throws {
  var payload = HealthPayload()
  payload.addWorkout(start: now.addingTimeInterval(-3600), seconds: 42.9 * 60, type: "Running", now: now)
  payload.addSteps(date: "2026-12-30", count: 9100)
  payload.addWater(date: "2026-12-30", milliliters: 1800.4)
  payload.addCalories(date: "2026-12-30", kcal: 1950)
  payload.addWeight(date: "2026-12-30", kg: 80.127)
  let encoder = JSONEncoder()
  encoder.outputFormatting = .sortedKeys
  #expect(String(decoding: try encoder.encode(payload), as: UTF8.self) == """
    {"calories":[{"date":"2026-12-30","kcal":1950}],"steps":[{"amount":9100,"date":"2026-12-30"}],\
    "water":[{"amount":1800,"date":"2026-12-30"}],"weights":[{"date":"2026-12-30","kg":80.13}],\
    "workouts":[{"minutes":42,"start":"2026-12-30T19:00:00Z","type":"Running"}]}
    """)
}

@Test func skipsWhatTheServerWouldRefuse() {
  var payload = HealthPayload()
  payload.addWorkout(start: now, seconds: 59, type: "Yoga", now: now)
  payload.addWorkout(start: now.addingTimeInterval(60), seconds: 1800, type: "Yoga", now: now)
  payload.addWorkout(start: now, seconds: 90_000, type: "Yoga", now: now)
  payload.addSteps(date: "2026-12-30", count: 0)
  payload.addSteps(date: "2026-12-30", count: 200_001)
  payload.addWater(date: "2026-12-30", milliliters: 20_001)
  payload.addCalories(date: "2026-12-30", kcal: 0)
  payload.addWeight(date: "2026-12-30", kg: 5)
  #expect(payload == HealthPayload())
}

@Test func keepsTheNewestWeighInAndTheNewestWorkouts() {
  var payload = HealthPayload()
  payload.addWeight(date: "2026-12-30", kg: 80)
  payload.addWeight(date: "2026-12-30", kg: 81)
  #expect(payload.weights.map(\.kg) == [80])
  for i in 0..<120 { payload.addWorkout(start: now.addingTimeInterval(Double(-i * 1800)), seconds: 1200, type: "Walking", now: now) }
  #expect(payload.workouts.count == 100)
}

@Test(arguments: [
  ("America/Los_Angeles", "2026-12-24T08:00:00Z", "2026-12-30"),
  ("Asia/Tokyo", "2026-12-24T15:00:00Z", "2026-12-31"),
])
func coversSevenLocalDays(zone: String, start: String, today: String) throws {
  let window = SyncWindow(now: now, timeZone: TimeZone(identifier: zone)!)
  #expect(window.start == (try Date(start, strategy: .iso8601)))
  #expect(window.day(of: now) == today)
}

@Test func startsAtMidnightAcrossADaylightSavingChange() throws {
  let window = SyncWindow(now: try Date("2026-11-03T20:00:00Z", strategy: .iso8601), timeZone: TimeZone(identifier: "America/Los_Angeles")!)
  #expect(window.start == (try Date("2026-10-28T07:00:00Z", strategy: .iso8601)))
}
