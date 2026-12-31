import Foundation
import Testing

@testable import GrowKit

private let server = URL(string: "https://grow.test")!

@Test func anInvitationOpensThePageThatJoins() {
  let page = InviteLink.page(for: URL(string: "grow://join?code=ABCD-EFGH-JK23")!, on: server)
  #expect(page?.absoluteString == "https://grow.test/#join=ABCD-EFGH-JK23")
}

@Test(arguments: ["grow://join", "grow://join?code=short", "grow://other?code=ABCD-EFGH-JK23", "https://join?code=ABCD-EFGH-JK23", "grow://join?code=ABCDEFGH%22JK23"])
func otherLinksAreIgnored(link: String) {
  #expect(InviteLink.page(for: URL(string: link)!, on: server) == nil)
}
