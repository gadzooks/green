import AuthenticationServices

/// Shows Apple's own sign-in sheet for the page. Nothing is kept here: the page sends Apple's answer to the server.
@MainActor
final class AppleSignIn: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
  /// The names match `AppleReply` in `native.ts`.
  struct Reply: Encodable {
    var state: String
    var token: String?
    var message: String?
  }

  private let window: UIWindow
  private let answer: (Reply) -> Void

  /// The nonce is already hashed. Apple puts it in the token, so the token fits only the attempt it was made for.
  init(nonce: String, over window: UIWindow, answer: @escaping (Reply) -> Void) {
    self.window = window
    self.answer = answer
    super.init()
    // No name or email, because FitGrove needs neither.
    let request = ASAuthorizationAppleIDProvider().createRequest()
    request.nonce = nonce
    let controller = ASAuthorizationController(authorizationRequests: [request])
    controller.delegate = self
    controller.presentationContextProvider = self
    controller.performRequests()
  }

  func presentationAnchor(for _: ASAuthorizationController) -> ASPresentationAnchor { window }

  func authorizationController(controller _: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
    guard let token = (authorization.credential as? ASAuthorizationAppleIDCredential)?.identityToken else {
      return answer(Reply(state: "failed", message: "Apple's sign-in didn't work. Try again"))
    }
    answer(Reply(state: "ok", token: String(decoding: token, as: UTF8.self)))
  }

  func authorizationController(controller _: ASAuthorizationController, didCompleteWithError error: Error) {
    // Closing the sheet is a choice, not a problem. iOS gives the same vague error for everything else.
    if (error as? ASAuthorizationError)?.code == .canceled { return answer(Reply(state: "cancelled")) }
    answer(Reply(state: "failed", message: "Apple's sign-in didn't work. Check that this iPhone is signed in to an Apple Account, then try again"))
  }
}
