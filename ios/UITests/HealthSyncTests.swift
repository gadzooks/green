import XCTest

/// The whole path, against a local server: connect, allow Health access, and see a sync succeed.
/// `ios/test.sh` starts the server and runs this.
@MainActor
final class HealthSyncTests: XCTestCase {
  func testConnectingSyncsHealthData() throws {
    continueAfterFailure = false
    let token = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_TOKEN"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798", "-sampleHealth", "YES"]
    app.launch()

    let field = app.secureTextFields.firstMatch
    XCTAssertTrue(field.waitForExistence(timeout: 30))
    field.tap()
    field.typeText(token)
    app.buttons["Connect"].tap()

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
    let synced = app.staticTexts.matching(NSPredicate(format: "label CONTAINS '1 workout, 1 day of steps, 1 day of water, 1 day of calories, 1 day of weight'")).firstMatch
    let found = synced.waitForExistence(timeout: 20)
    let shot = XCTAttachment(screenshot: app.screenshot())
    shot.lifetime = .keepAlways
    add(shot)
    if !found { print(app.debugDescription) }
    XCTAssertTrue(found)
  }

  /// Needs a new install, so `ios/test.sh` runs it on its own.
  func testAnInvitationJoins() throws {
    let code = try XCTUnwrap(ProcessInfo.processInfo.environment["GROW_CODE"])
    let app = XCUIApplication()
    app.launchArguments = ["-server", "http://localhost:8798"]
    app.launch()
    XCTAssertTrue(app.buttons["Connect"].waitForExistence(timeout: 30))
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
