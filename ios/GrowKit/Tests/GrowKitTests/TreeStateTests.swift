import Foundation
import Testing

@testable import GrowKit

private func decode(growth: Int, next: String) throws -> TreeState {
  let json = #"{"v":1,"tree":"oak","season":"home","stage":1,"cond":"thriving","health":80,"growth":\#(growth),"next":\#(next),"asOf":1798351200}"#
  return try JSONDecoder().decode(TreeState.self, from: Data(json.utf8))
}

@Test func readsTheServersReply() throws {
  let tree = try decode(growth: 4, next: "6")
  #expect(tree.picturePath == "art/oak-home-1-thriving.jpg")
  #expect(tree.summary == "4 of 6 workouts")
}

@Test func aFullyGrownTreeHasNoNextStage() throws {
  #expect(try decode(growth: 85, next: "null").summary == "85 workouts")
}
