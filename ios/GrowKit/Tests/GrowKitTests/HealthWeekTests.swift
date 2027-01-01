import Foundation
import Testing
@testable import GrowKit

struct HealthWeekTests {
  let window = SyncWindow(now: Date(timeIntervalSince1970: 1_798_351_200), timeZone: TimeZone(identifier: "America/Los_Angeles")!)
  private func ago(_ hours: Double) -> Date { window.now.addingTimeInterval(-hours * 3600) }

  @Test func showsSevenDaysEndingToday() {
    let week = HealthWeek(HealthPayload(), in: window)
    #expect(week.days.count == 7)
    #expect(week.days.last?.id == window.day(of: window.now))
    #expect(week.isEmpty)
    #expect(week.headline == "Your next workout will show up here")
  }

  @Test func addsUpWorkoutsByDayNewestFirst() {
    var payload = HealthPayload()
    // Both on the day before.
    payload.addWorkout(start: ago(30), seconds: 1200, type: "Yoga", now: window.now)
    payload.addWorkout(start: ago(28), seconds: 1800, type: "Running", now: window.now)
    let week = HealthWeek(payload, in: window)
    #expect(week.workouts.map(\.type) == ["Running", "Yoga"])
    #expect(week.days.map(\.minutes) == [0, 0, 0, 0, 0, 50, 0])
    #expect(week.headline == "2 workouts in the last 7 days")
    #expect(!week.isEmpty)
  }

  @Test func takesTodaysTotalsAndTheLatestWeight() {
    let today = window.day(of: window.now), before = window.day(of: ago(24))
    var payload = HealthPayload()
    payload.addSteps(date: before, count: 9100)
    payload.addWater(date: before, milliliters: 900)
    payload.addCalories(date: today, kcal: 640)
    payload.addWeight(date: today, kg: 80.5)
    payload.addWeight(date: before, kg: 81)
    let week = HealthWeek(payload, in: window)
    #expect(week.hasSteps)
    #expect(week.days[5].steps == 9100)
    #expect(week.water == nil)
    #expect(week.calories == 640)
    #expect(week.weight == 80.5)
  }
}
