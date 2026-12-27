import StoreKitTest
import XCTest

/// The Premium page as a person uses it, on Xcode's pretend App Store: the price, the button, Apple's sheet closed, then bought.
final class RehearsalPurchaseTests: XCTestCase {
    private var session: SKTestSession!
    private let dir = URL(fileURLWithPath: ProcessInfo.processInfo.environment["REHEARSAL_DIR"] ?? NSTemporaryDirectory(), isDirectory: true)
    private var name_ = ""
    private var log: String { dir.appendingPathComponent("\(name_).log").path }

    override func setUpWithError() throws {
        guard ProcessInfo.processInfo.environment["REHEARSAL_DIR"] != nil else { throw XCTSkip("rehearsal only") }
        continueAfterFailure = true
        session = try SKTestSession(configurationFileNamed: "Rehearsal")
        session.resetToDefaultState(); session.clearTransactions(); session.disableDialogs = false
    }

    func test1MonthWithoutCode() { run("1_month_no_code", code: nil, monthly: true) }
    func test2MonthWithCode() { run("2_month_code", code: "maya 27", monthly: true) }
    func test3YearWithoutCode() { run("3_year_no_code", code: nil, monthly: false) }
    func test4YearWithCode() { run("4_year_code", code: "maya 27", monthly: false) }

    private func run(_ name: String, code: String?, monthly: Bool) {
        name_ = name
        let app = XCUIApplication()
        app.launchEnvironment["REHEARSAL"] = "1"; app.launchEnvironment["REHEARSAL_LOG"] = log
        for k in ["REHEARSAL_KEY", "REHEARSAL_KID"] { app.launchEnvironment[k] = ProcessInfo.processInfo.environment[k] }
        app.launchArguments += ["-AppleLanguages", "(en)", "-AppleLocale", "en_US"]
        app.launch(); sleep(8)
        if XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch.exists { note("system alert at start"); _ = press(["Cancel"], app); sleep(2) }
        shot(app, "a_open")
        if let code {
            scroll(app, "Have a code?")
            tap(app, "Have a code?"); sleep(1)
            let field = app.textFields.firstMatch.exists ? app.textFields.firstMatch : app.textViews.firstMatch
            if field.waitForExistence(timeout: 5) { center(field); sleep(1); app.typeText(code) } else { XCTFail("no code field") }
            sleep(1); shot(app, "b_code_typed")
            app.typeText("\n"); sleep(4) // the keyboard's own "done" applies it
            shot(app, "b2_applied")
        }
        scroll(app, "Monthly")
        tap(app, monthly ? "Monthly" : "Yearly"); sleep(2)
        shot(app, "c_prices")
        let page = app.debugDescription
        let regular = monthly ? "8.99" : "89.99", low = monthly ? "4.49" : "71.99"
        XCTAssertTrue(page.contains(code == nil ? regular : low), "price on the page")
        if code == nil { XCTAssertFalse(page.contains("4.49") || page.contains("71.99"), "no discount without a code") }
        XCTAssertFalse(page.contains("%%"), "one percent sign")
        let button = subscribe(app)
        note("button: \(button?.label ?? "none")")
        // Close Apple's sheet.
        button.map(center); sheet(); shot(app, "d_sheet")
        XCTAssertTrue(press(["Cancel", "Close", "close", "xmark"], app), "closed the sheet"); sleep(3)
        shot(app, "e_closed")
        let after = app.debugDescription
        XCTAssertFalse(after.contains("went wrong") || after.contains("failed") || after.contains("couldn"), "no error after closing")
        XCTAssertFalse(read().contains("verifyAppleTransaction"), "nothing bought when closed")
        // Buy.
        subscribe(app).map(center); sheet(); shot(app, "f_sheet2")
        XCTAssertTrue(press(["Subscribe", "Confirm", "Buy", "Purchase"], app), "pressed Apple's button"); sleep(5)
        shot(app, "g_after_buy")
        _ = press(["OK"], app); sleep(4)
        shot(app, "h_done")
        XCTAssertTrue(read().contains("price=\(code == nil ? (monthly ? "8990" : "89990") : (monthly ? "4490" : "71990"))"), "charged: \(read())")
    }

    /// Waits for Apple's payment sheet (slow the first time on a fresh simulator).
    private func sheet() {
        for _ in 0..<25 { for h in hosts where h.state != .notRunning && h.state != .unknown { if h.buttons["Subscribe"].exists { sleep(2); return } }; sleep(2) }
        note("no sheet after a long wait")
    }
    private func center(_ e: XCUIElement) { e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
    private func read() -> String { (try? String(contentsOfFile: log, encoding: .utf8)) ?? "" }
    private func note(_ s: String) { let u = dir.appendingPathComponent("\(name_)_notes.txt"); let old = (try? String(contentsOf: u, encoding: .utf8)) ?? ""; try? (old + s + "\n").write(to: u, atomically: true, encoding: .utf8) }
    private func find(_ app: XCUIApplication, _ label: String) -> XCUIElement { app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", label)).firstMatch }
    private func scroll(_ app: XCUIApplication, _ label: String) { for _ in 0..<6 { let e = find(app, label); if e.exists && e.frame.minY > 70 && e.frame.maxY < app.frame.height - 60 { return }; app.swipeUp(velocity: .slow); sleep(1) } }
    private func tap(_ app: XCUIApplication, _ label: String) {
        let exact = app.descendants(matching: .any).matching(NSPredicate(format: "label ==[c] %@", label)).firstMatch
        let e = exact.exists ? exact : find(app, label)
        if e.waitForExistence(timeout: 5) { center(e) } else { XCTFail("no \(label)"); note("missing \(label)") }
    }
    /// The page's own button ("Subscribe · Monthly" or "Get 50% off · Monthly").
    private func subscribe(_ app: XCUIApplication) -> XCUIElement? {
        for _ in 0..<6 {
            let q = app.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH[c] 'Subscribe' OR label BEGINSWITH[c] 'Get '"))
            for i in 0..<q.count { let e = q.element(boundBy: i); if e.exists && e.frame.minY > 70 && e.frame.maxY < app.frame.height - 40 { return e } }
            app.swipeUp(velocity: .slow); sleep(1)
        }
        XCTFail("no subscribe button"); return nil
    }
    private let hosts = ["com.apple.springboard", "com.apple.ios.StoreKitUIService", "com.apple.AppStore", "com.apple.PassbookUIService"].map { XCUIApplication(bundleIdentifier: $0) }
    /// Apple's sheet is drawn by the system, not by the app.
    private func press(_ labels: [String], _ app: XCUIApplication) -> Bool {
        for h in hosts where h.state != .notRunning && h.state != .unknown {
            for l in labels { let b = h.buttons.matching(NSPredicate(format: "label ==[c] %@ OR identifier ==[c] %@", l, l)).firstMatch; if b.exists { note("pressed \(l)"); center(b); return true } }
        }
        note("not found: \(labels)"); return false
    }
    private func shot(_ app: XCUIApplication, _ step: String) {
        let n = "\(name_)_\(step)"
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: dir.appendingPathComponent("\(n).png"))
        var t = app.debugDescription
        if step.contains("sheet") || step.contains("after") { for h in hosts where h.state != .notRunning && h.state != .unknown { t += "\n==== \(h)\n" + h.debugDescription } }
        try? t.write(to: dir.appendingPathComponent("\(n).txt"), atomically: true, encoding: .utf8)
    }
}
