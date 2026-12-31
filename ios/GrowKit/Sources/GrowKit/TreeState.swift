import Foundation

/// The parts of `/v1/tree` that the widget shows.
public struct TreeState: Codable, Equatable, Sendable {
  public let tree, season, cond: String
  public let stage, growth: Int
  /// Workouts needed for the next stage, or nil at the last one.
  public let next: Int?

  /// The server's ready-made picture of this tree.
  public var picturePath: String { "art/\(tree)-\(season)-\(stage)-\(cond).jpg" }

  public var summary: String {
    if let next { return "\(growth) of \(next) workouts" }
    return growth == 1 ? "1 workout" : "\(growth) workouts"
  }
}
