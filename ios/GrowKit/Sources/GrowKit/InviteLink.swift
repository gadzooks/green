import Foundation

/// An invitation that opens the app: `grow://join?code=ABCD-EFGH-JK23`.
public enum InviteLink {
  /// The page that joins with this code. The code follows a #, so it isn't sent when the page loads.
  public static func page(for link: URL, on server: URL) -> URL? {
    guard link.scheme?.lowercased() == "grow", link.host()?.lowercased() == "join",
      let code = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value,
      code.wholeMatch(of: /[A-Za-z0-9-]{12,20}/) != nil,
      var page = URLComponents(url: server, resolvingAgainstBaseURL: false)
    else { return nil }
    page.path = "/"
    page.fragment = "join=\(code)"
    return page.url
  }
}
