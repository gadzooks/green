import XCTest

/// The whole path, against a local server: connect, allow Health access, and see a sync succeed.
/// `ios/test.sh` starts the server and runs this.
@MainActor
final class HealthSyncTests: XCTestCase {
  /// With a token, which only testers and the owner have.
  private func connect(_ app: XCUIApplication, _ token: String) {
    let others = app.descendants(matching: .any)["Other ways to connect"].firstMatch
    XCTAssertTrue(others.waitForExistence(timeout: 30))
    others.tap()
    let field = app.secureTextFields.firstMatch
    XCTAssertTrue(field.waitForExistence(timeout: 5))
    field.tap()
    // Return, because the keyboard covers the button.
    field.typeText(token + "\n")
  }

  func testConnectingSyncsHealthData() throws {
    continueAfterFailure = false
    let token = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_TOKEN"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798", "-sampleHealth", "YES"]
    app.launch()

    connect(app, token)

    // The first sheet lets the test add sample data too. The second is the app's own request, if iOS shows it.
    for wait in [30.0, 5.0] {
      let turnOn = app.staticTexts["Turn On All"].firstMatch
      guard turnOn.waitForExistence(timeout: wait) else { continue }
      turnOn.tap()
      app.buttons["Allow"].firstMatch.tap()
    }

    // Buttons that open a dialog aren't listed as buttons.
    let settings = app.descendants(matching: .any)["Settings"].firstMatch
    XCTAssertTrue(settings.waitForExistence(timeout: 15))
    settings.tap()
    let health = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Apple Health'")).firstMatch
    XCTAssertTrue(health.waitForExistence(timeout: 5))
    sleep(1) // The signs swing into place, and a tap before that misses.
    health.tap()
    // The phone's own screen, with what was read and how the sync went.
    let found = app.staticTexts["1 workout in the last 7 days"].waitForExistence(timeout: 20)
      && app.staticTexts["Your tree is up to date"].waitForExistence(timeout: 20)
    sleep(1)
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.name = "health"
    shot.lifetime = .keepAlways
    add(shot)
    if !found { print(app.debugDescription) }
    XCTAssertTrue(found)
  }

  /// Adds the widget to the Home Screen, the way a person does.
  func testTheWidgetShowsTheTree() throws {
    continueAfterFailure = false
    let token = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_TOKEN"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798"]
    app.launch()
    connect(app, token)
    let turnOn = app.staticTexts["Turn On All"].firstMatch
    XCTAssertTrue(turnOn.waitForExistence(timeout: 30))
    turnOn.tap()
    app.buttons["Allow"].firstMatch.tap()
    sleep(2)

    XCUIDevice.shared.press(.home)
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    defer {
      let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
      shot.name = "widget"
      shot.lifetime = .keepAlways
      add(shot)
    }
    func tap(_ element: XCUIElement, _ name: String) {
      if !element.waitForExistence(timeout: 10) { print(home.debugDescription) }
      XCTAssertTrue(element.exists, name)
      element.tap()
    }
    // Not the search field, or the app and widgets behind the list.
    let others = [XCUIElement.ElementType.icon, .searchField].map(\.rawValue)
    let result = home.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'FitGrove' AND NOT elementType IN %@", others))
    for size in ["small", "medium"] {
      sleep(1)
      if size == "small" { home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.65)).press(forDuration: 2) }
      sleep(1)
      // The first tap sometimes only settles the icons.
      for _ in 0..<3 where !home.buttons["Add Widget"].firstMatch.waitForExistence(timeout: 2) { home.buttons["Edit"].firstMatch.tap() }
      tap(home.buttons["Add Widget"].firstMatch, "Add Widget")
      tap(home.searchFields.firstMatch, "search")
      home.searchFields.firstMatch.typeText("FitGrove")
      tap(result.firstMatch, "FitGrove")
      let add = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).firstMatch
      XCTAssertTrue(add.waitForExistence(timeout: 10))
      if size == "medium" { home.swipeLeft() }
      sleep(1)
      add.tap()
    }
    sleep(1)
    tap(home.buttons["Done"].firstMatch, "Done")
    // iOS shows a widget's words to tests only once editing is over.
    let words = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS ' of 2 workouts'"))
    let found = words.firstMatch.waitForExistence(timeout: 20)
    sleep(2)
    if !found { print(home.debugDescription) }
    XCTAssertTrue(found)
  }

  /// A workout arrives while the app is closed, and the phone says that the tree grew.
  func testAWorkoutWhileClosedSaysTheTreeGrew() throws {
    continueAfterFailure = false
    let token = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_FRIEND"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798", "-sampleHealth", "later"]
    app.launch()
    connect(app, token)
    for wait in [30.0, 5.0] {
      let turnOn = app.staticTexts["Turn On All"].firstMatch
      guard turnOn.waitForExistence(timeout: wait) else { continue }
      turnOn.tap()
      app.buttons["Allow"].firstMatch.tap()
    }

    let settings = app.descendants(matching: .any)["Settings"].firstMatch
    XCTAssertTrue(settings.waitForExistence(timeout: 15))
    settings.tap()
    let reminders = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Reminders'")).firstMatch
    XCTAssertTrue(reminders.waitForExistence(timeout: 5))
    sleep(1)
    reminders.tap()
    let grows = app.descendants(matching: .any)["Tell me when my tree grows"].firstMatch
    XCTAssertTrue(grows.waitForExistence(timeout: 10))
    grows.tap()
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let allow = home.buttons["Allow"].firstMatch
    XCTAssertTrue(allow.waitForExistence(timeout: 10))
    allow.tap()
    sleep(1)

    XCUIDevice.shared.press(.home)
    let news = home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'Your tree grew'")).firstMatch
    let told = news.waitForExistence(timeout: 30)
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = "notification"
    shot.lifetime = .keepAlways
    add(shot)
    if !told { print(home.debugDescription) }
    XCTAssertTrue(told)
  }

  /// Needs a new install, like the others, so `ios/test.sh` gives each test its own simulator.
  func testAnInvitationJoins() throws {
    let code = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_CODE"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798"]
    app.launch()
    // Apple's own sheet needs an Apple Account, which a simulator doesn't have.
    XCTAssertTrue(app.buttons["Continue with Apple"].waitForExistence(timeout: 30))
    let start = XCTAttachment(screenshot: app.screenshot())
    start.name = "start"
    start.lifetime = .keepAlways
    add(start)
    app.open(URL(string: "grow://join?code=\(code)")!)
    // Only someone who has just joined sees this.
    let setup = app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'If you were invited'")).firstMatch
    let joined = setup.waitForExistence(timeout: 20)
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.lifetime = .keepAlways
    add(shot)
    if !joined { print(app.debugDescription) }
    XCTAssertTrue(joined)
  }
}
