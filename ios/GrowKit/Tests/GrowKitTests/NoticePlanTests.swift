import Foundation
import Testing

@testable import GrowKit

/// Thursday, December 31, 2026, at 9 in the morning in Los Angeles.
private let now = Date(timeIntervalSince1970: 1_798_736_400)
private let window = SyncWindow(now: now, timeZone: TimeZone(identifier: "America/Los_Angeles")!)

private func plan(days: String, time: String = "17:30") -> NoticePlan {
  var plan = NoticePlan()
  let result1 = plan.choose(grew: "yes", days: days, time: time)
  #expect(result1)
  return plan
}
private func dates(_ plan: NoticePlan) -> [String] {
  plan.upcoming(after: now, in: window).map { "\($0.at.month!)-\($0.at.day!) \($0.at.hour!):\($0.at.minute!)" }
}

@Test func nothingIsWantedAtFirst() {
  #expect(!NoticePlan().isWanted)
  #expect(NoticePlan().upcoming(after: now, in: window).isEmpty)
}

@Test func remindersComeOnTheChosenDaysAndStopAfterFour() {
  #expect(dates(plan(days: "1,4")) == ["12-31 17:30", "1-4 17:30", "1-7 17:30", "1-11 17:30"])
  #expect(dates(plan(days: "0")) == ["1-3 17:30", "1-10 17:30", "1-17 17:30", "1-24 17:30"])
}

@Test func aTimeThatHasPassedWaitsForTheNextDay() {
  #expect(dates(plan(days: "4", time: "08:00")) == ["1-7 8:0", "1-14 8:0", "1-21 8:0", "1-28 8:0"])
}

@Test func aDayWithAWorkoutGetsNoReminder() {
  var plan = plan(days: "4")
  let result2 = plan.moved(on: "2026-12-31")
  #expect(result2)
  let result3 = plan.moved(on: "2026-12-31")
  #expect(!result3)
  #expect(dates(plan).first == "1-7 17:30")
}

@Test func unreadableChoicesChangeNothing() {
  var plan = plan(days: "1")
  let before = plan
  let result4 = plan.choose(grew: "yes", days: "7", time: "17:30")
  #expect(!result4)
  let result5 = plan.choose(grew: "yes", days: "x", time: "17:30")
  #expect(!result5)
  let result6 = plan.choose(grew: "yes", days: "1", time: "24:00")
  #expect(!result6)
  let result7 = plan.choose(grew: nil, days: "1", time: "17:30")
  #expect(!result7)
  #expect(plan == before)
}

@Test func onlyGrowthTheyHaveNotSeenIsNews() {
  var plan = plan(days: "")
  // Before the page has shown a tree there is nothing to compare with.
  let result8 = plan.grown(to: 3, after: ["a"])
  #expect(!result8)
  plan.saw(growth: 4, movedOn: nil, lines: ["tease", "other"])
  let result9 = plan.grown(to: 4, after: ["a"])
  #expect(!result9)
  #expect(plan.hasNew(["a", "b"]))
  let result10 = plan.grown(to: 5, after: ["a", "b"])
  #expect(result10)
  #expect(plan.lines == ["other"])
  #expect(!plan.hasNew(["b"]))
  let result11 = plan.grown(to: 5, after: ["a", "b"])
  #expect(!result11)
}

@Test func remindersSayWhatThePageSent() {
  var plan = plan(days: "0,1,2,3,4,5,6")
  plan.saw(growth: 1, movedOn: nil, lines: ["a", "b", "c", "d"])
  #expect(Set(plan.upcoming(after: now, in: window).map(\.line)) == ["a", "b", "c", "d"])
}

@Test func aPayloadKnowsItsWorkoutDays() {
  var payload = HealthPayload()
  payload.addWorkout(start: now.addingTimeInterval(-86_400), seconds: 1800, type: "Run", now: now)
  #expect(!payload.hasWorkout(on: "2026-12-31", in: window))
  payload.addWorkout(start: now.addingTimeInterval(-3600), seconds: 1800, type: "Run", now: now)
  #expect(payload.hasWorkout(on: "2026-12-31", in: window))
  #expect(payload.workoutStarts.count == 2)
}
