import Foundation

/// What someone wants to be notified about, and what is needed to do it kindly. Kept only on this phone.
public struct NoticePlan: Codable, Equatable, Sendable {
  /// Reminders left without opening the app go quiet after this many.
  public static let reminders = 4

  /// Tell them when a synced workout grew the tree.
  public private(set) var grew = false
  /// Days with a reminder, 0 for Sunday to 6.
  public private(set) var days: [Int] = []
  public private(set) var hour = 17
  public private(set) var minute = 30
  /// The growth they have seen or been told about. Nil until the page shows their tree.
  public private(set) var known: Int?
  /// The last day with a workout, like 2026-12-26. It gets no reminder.
  public private(set) var movedOn: String?
  /// What reminders may say. The first teases the next reward.
  public private(set) var lines: [String] = []
  /// Starts of the workouts already looked at, so other Health data doesn't ask the server for the tree again.
  public private(set) var checked: Set<String> = []

  public init() {}

  public var isWanted: Bool { grew || !days.isEmpty }
  public var time: String { String(format: "%02d:%02d", hour, minute) }

  /// Takes the page's choices. Anything unreadable changes nothing.
  public mutating func choose(grew: String?, days: String?, time: String?) -> Bool {
    let clock = (time ?? "").split(separator: ":").map { Int($0) }
    let chosen = (days ?? "").split(separator: ",").map { Int($0) }
    guard let grew, clock.count == 2, let hour = clock[0], let minute = clock[1], (0...23).contains(hour), (0...59).contains(minute),
      chosen.allSatisfy({ $0.map((0...6).contains) ?? false })
    else { return false }
    self.grew = grew == "yes"
    self.days = Set(chosen.compactMap { $0 }).sorted()
    self.hour = hour
    self.minute = minute
    return true
  }

  /// The page has shown this tree.
  public mutating func saw(growth: Int, movedOn day: String?, lines: [String]) {
    known = growth
    self.lines = lines
    if let day { movedOn = day }
  }

  /// A workout today. Returns false if that was already known.
  public mutating func moved(on day: String) -> Bool {
    guard movedOn != day else { return false }
    movedOn = day
    return true
  }

  public func hasNew(_ starts: Set<String>) -> Bool { !starts.isSubset(of: checked) }

  /// The server's growth after these workouts. Returns whether that is news.
  public mutating func grown(to growth: Int, after starts: Set<String>) -> Bool {
    checked = starts
    guard let known, growth > known else { return false }
    self.known = growth
    // The reward it teased may be here now.
    lines = Array(lines.dropFirst())
    return true
  }

  public struct Reminder: Equatable, Sendable {
    /// Without a timezone, so 17:30 stays 17:30 wherever the phone goes.
    public let at: DateComponents
    public let line: String
  }

  /// The next few. Planning again, whenever the app opens or a workout arrives, is what keeps them coming.
  public func upcoming(after now: Date, in window: SyncWindow) -> [Reminder] {
    guard !days.isEmpty else { return [] }
    let calendar = window.calendar
    let today = calendar.startOfDay(for: now)
    // Enough days for someone who picked one a week.
    let found = (0...(7 * Self.reminders)).lazy.compactMap { offset -> Reminder? in
      guard let day = calendar.date(byAdding: .day, value: offset, to: today),
        let time = calendar.date(bySettingHour: hour, minute: minute, second: 0, of: day), time > now,
        days.contains(calendar.component(.weekday, from: day) - 1), window.day(of: day) != movedOn
      else { return nil }
      var at = calendar.dateComponents([.year, .month, .day], from: day)
      (at.hour, at.minute) = (hour, minute)
      let line = lines.isEmpty ? "Your tree would love some company." : lines[calendar.ordinality(of: .day, in: .era, for: day)! % lines.count]
      return Reminder(at: at, line: line)
    }
    return Array(found.prefix(Self.reminders))
  }
}
