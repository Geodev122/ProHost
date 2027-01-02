import XCTest

/// The iPhone app used as a member uses it, against a server on the same Mac (Firebase emulators with made-up accounts,
/// `tests/iphone/seed.js`): never the live project (`TestServer.swift`). Runs only from `.github/workflows/ios-pages.yml`, which
/// passes PAGES_LANG (en or ar), PAGES_DIR (where results, pictures and accessibility trees go) and STRINGS_DIR (Android's res
/// folder: button texts are looked up by key, so the steps are the same in both languages). `tests/iphone/check.js` then reads
/// what arrived on that server.
final class LocalServerTests: XCTestCase {
    private let env = ProcessInfo.processInfo.environment
    private var lang: String { env["PAGES_LANG"] ?? "" }
    private var outDir: URL { URL(fileURLWithPath: env["PAGES_DIR"] ?? NSTemporaryDirectory(), isDirectory: true) }
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let app = XCUIApplication(bundleIdentifier: "app.geonajjar.prohost") // installed by the workflow
    private lazy var strings = StringsFile.read(env["STRINGS_DIR"] ?? "", lang)
    private var place: String { lang == "ar" ? "عيادة الحمرا" : "Hamra Clinic" }
    private var room: String { lang == "ar" ? "غرفة خضرا" : "Green room" }
    private var guest: String { lang == "ar" ? "ريما الضيفة" : "Rima Guest" }

    override func setUpWithError() throws {
        try XCTSkipIf(lang.isEmpty, "runs only from ios-pages.yml")
        continueAfterFailure = true
        try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
        app.launchArguments += ["-AppleLanguages", "(\(lang))", "-AppleLocale", lang == "ar" ? "ar" : "en_US"]
        app.launchEnvironment["PROHOST_TEST_SERVER"] = "127.0.0.1"
        app.launch()
        settle(8)
    }

    /// Welcome, the legal texts, back and switch, a new account by email, and the first page after it.
    func test1NewAccount() {
        shot("10_welcome")
        for key in ["terms_of_use", "privacy_policy"] {
            tap(key); settle(4)
            check(sees("close"), "welcome: \(key) opens"); shot("11_\(key)")
            tap("close"); settle(1)
        }
        tap(id: "auth_create_button"); settle(2)
        check(sees("have_an_account"), "providers: create an account")
        tap(id: "switch_auth_mode_button"); settle(1)
        check(sees("new_to_prohost"), "providers: switched to sign in")
        tap(id: "switch_auth_mode_button"); settle(1)
        shot("12_providers")
        tap(id: "auth_back"); settle(1)
        check(byId("auth_create_button", 4) != nil, "back from providers to welcome")
        tap(id: "auth_create_button"); settle(1)
        tap(id: "auth_email_provider"); settle(1)
        type("auth_email_input", "new-\(lang)@phone.test")
        tap(id: "auth_email_continue"); settle(2)
        type("auth_password_input", "phone-test-1a")
        shot("13_password")
        tap(id: "submit_email_button"); settle(8)
        // "Network error… try again" when the test Mac answers too late: press again, as it says.
        for _ in 0..<2 where byId("registration_full_name", 90) == nil {
            guard let again = byId("submit_email_button", 1), again.isEnabled else { break }
            note("     \(lang): no answer yet, Create account pressed again")
            again.tap()
        }
        check(byId("registration_full_name", 90) != nil, "sign-up reaches the name and WhatsApp page")
        type("registration_full_name", "New Member")
        type("registration_whatsapp", "70123456")
        shot("14_registration")
        for id in ["registration_primary_1", "registration_primary_0", "registration_primary_REG_PROFILE"] where byId(id, 1) != nil { tap(id: id); break }
        if byId("registration_full_name", 1) != nil { tap("finish") }
        // A slow test Mac can answer after the app's 30 seconds ("check your connection and try again"): Finish again, as it says.
        for round in 0..<3 {
            for _ in 0..<60 where byId("registration_full_name", 1) != nil { sleep(1) }
            guard round < 2, byId("registration_full_name", 1) != nil, sees("no_internet_try_again") else { break }
            note("     \(lang): the answer came late, Finish pressed again")
            tap("finish")
        }
        check(byId("registration_full_name", 1) == nil, "registration finished")
        settle(4)
        check(contains(place, 20), "Explore lists the place"); shot("15_explore")
        signOut()
        check(byId("auth_signin_button", 15) != nil, "signed out to welcome")
        // The reset page, from sign in.
        tap(id: "auth_signin_button"); settle(2)
        tap(id: "auth_email_provider"); settle(1)
        type("auth_email_input", "new-\(lang)@phone.test")
        tap(id: "auth_email_continue"); settle(2)
        tap(id: "forgot_password_button"); settle(2)
        tap(id: "send_reset_button"); settle(8)
        check(contains(word("check_your_email"), 90), "the reset link was asked for"); shot("16_reset")
    }

    /// A professional: a request from Explore, My Rentals, the bell, Legal, the version row, details, and the dark look.
    func test2Professional() {
        guard signIn("pro-\(lang)@phone.test") else { return }
        check(contains(place, 20), "Explore lists the place"); shot("20_explore")
        tapText(room); settle(4)
        shot("21_place")
        if !find(word("check_availability"), exact: false).waitForExistence(timeout: 8) { tap("availability") } else { tap("check_availability") }
        settle(3)
        tap("next_month"); settle(1); shot("22_calendar")
        check(contains(monthName(1), 3), "the calendar names next month")
        tapText("15", exact: true); settle(2)
        shot("22_times")
        reachText("08:00"); tapText("08:00"); settle(1); shot("23_time")
        reach("request_these_dates"); tap("request_these_dates"); settle(3); shot("24_request")
        reach("send"); tap("send"); settle(6); shot("25_sent")
        open("prohost://my_bookings")
        for _ in 0..<2 where !contains(place, 1) { tapText(String(format: word("pending_x"), "1")); settle(2) }
        check(contains(place, 5), "My Rentals shows the request"); shot("26_rentals")
        open("prohost://profile"); shot("27_profile")
        tap(id: "top_bar_notifications_button"); settle(3)
        check(sees("close") || sees("no_notifications_yet"), "the bell opens"); shot("28_bell")
        tap("close"); settle(1)
        reach("check_update"); tap("check_update"); settle(1); shot("29_version")
        check(sees("prohost_up_to_date"), "the version row says the app is up to date")
        reach("profile_details"); tap("profile_details"); settle(3)
        check(byId("profile_details_page", 4) != nil, "profile details opens"); shot("30_details")
        tap("back"); settle(1)
        reach("legal_privacy_terms_policies"); tap("legal_privacy_terms_policies"); settle(2); shot("31_legal")
        for key in ["terms_of_use", "privacy_policy"] where contains(word(key), 2) {
            tapText(word(key)); settle(4)
            check(sees("close"), "legal: \(key) opens"); shot("32_\(key)")
            tap("close"); settle(1)
        }
        if sees("close") { tap("close") }
        open("prohost://owner_subscriptions"); settle(4); shot("33_premium")
        check(contains("Premium", 4), "Premium opens")
    }

    /// A host: the bell, a request accepted, marked as paid, and every host page.
    func test3Host() {
        guard signIn("host-\(lang)@phone.test") else { return }
        open("prohost://owner_hub")
        check(contains(place, 10), "My places lists the place"); shot("40_places")
        tap(id: "hamburger_menu_button"); settle(2); shot("40_menu")
        check(sees("renting_requests"), "the menu opens")
        open("prohost://owner_hub")
        tap(id: "top_bar_notifications_button"); settle(3)
        check(contains(guest, 5) || contains(place, 2), "the bell tells of the request"); shot("41_bell")
        if sees("mark_all_read") { tap("mark_all_read"); settle(3); check(!sees("mark_all_read"), "the bell is marked read") }
        tap("open"); settle(4)
        check(contains(guest, 8), "the notification opens the request"); shot("42_requests")
        tapText(guest); settle(2)
        tap("accept"); settle(2); shot("43_accept")
        tap("accept"); settle(5); shot("44_accepted")
        drawer("renting_progress"); shot("45_progress")
        check(contains(place, 8), "Renting progress shows the booking")
        // The finished, unpaid rental is among the alerts, above the coming one: first that, then the coming one on its card.
        if contains("08:00", 3) {
            find(word("mark_as_paid"), exact: false).tap(); settle(5)
            check(!contains("08:00", 2), "the finished rental's alert leaves once it is paid")
        }
        reach("mark_as_paid"); tap("mark_as_paid"); settle(5); shot("46_paid")
        check(sees("undo"), "the coming rental is marked as paid")
        reach("undo"); tap("undo"); settle(4); shot("46_paid_undone")
        check(!sees("undo") && sees("mark_as_paid"), "undo takes the paid mark back")
        reach("mark_as_paid"); tap("mark_as_paid"); settle(5)
        drawer("renting_requests")
        tapText(word("past_bookings_x").replacingOccurrences(of: "%1$d", with: "2")); settle(3); shot("48_past")
        check(contains(guest, 5), "the past list shows finished and cancelled bookings")
        tap(id: "past_filter_CANCELLED"); settle(2); shot("48_past_cancelled")
        for key in ["financials", "prohost_premium"] { drawer(key); shot("47_\(key)") }
        open("prohost://owner_hub"); settle(2)
        check(app.state == .runningForeground, "the app still runs")
    }

    /// The map: where I am, a dragged map's "Search this area", the country's name, and the pin of a new place.
    func test4Map() {
        guard signIn("host-\(lang)@phone.test") else { return }
        open("prohost://discovery")
        tapText(word("x_view").replacingOccurrences(of: "%@", with: word("map")).replacingOccurrences(of: "%1$@", with: word("map"))); settle(5)
        shot("50_map")
        let named = contains(lang == "ar" ? "لبنان" : "Lebanon", 8)
        tap("high_accuracy_gps_locate"); settle(6); shot("51_located")
        let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)), to = app.coordinate(withNormalizedOffset: CGVector(dx: 0.15, dy: 0.3))
        from.press(forDuration: 0.1, thenDragTo: to); settle(4); shot("52_dragged")
        check(sees("search_this_area"), "a dragged map offers Search this area")
        tap("search_this_area"); settle(3); shot("53_searched")
        check(!sees("search_this_area"), "the area was searched")
        // The badge gives way to "Search this area", so it is looked for before and after it.
        check(named || contains(lang == "ar" ? "لبنان" : "Lebanon", 5), "the map names the country")
        open("prohost://owner_hub")
        tap("add_listing"); settle(4)
        tap("locate_me"); settle(8); shot("54_pin")
        check(!sees("step1_needs_pin"), "the place has its pin")
    }

    /// The store pictures (store-pictures.yml only): Explore, the map, a place, its calendar, rentals, plans, then the host's pages.
    func test5StorePictures() throws {
        try XCTSkipIf(env["STORE_PICTURES"] != "1", "runs only from store-pictures.yml")
        let clinic = lang == "ar" ? "غرفة استشارات" : "Consultation room"
        guard signIn("pro-\(lang)@phone.test") else { return }
        open("prohost://discovery"); settle(6)
        view(lang == "ar" ? "عرض قائمة" : "List view"); settle(4)
        picture("01_explore")
        view(lang == "ar" ? "عرض خريطة" : "Map view"); settle(10)
        picture("02_explore_map")
        view(lang == "ar" ? "عرض قائمة" : "List view"); settle(4)
        tapText(clinic); settle(6)
        for _ in 0..<2 { // back to the top: the page opens at the room that was pressed
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)).press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))); sleep(1)
        }
        picture("03_listing")
        reach("check_availability"); tap("check_availability"); settle(3)
        tap("next_month"); settle(2)
        tapText("16", exact: true); settle(2)
        reachText(lang == "ar" ? "صباحية ·" : "Morning ·"); tapText(lang == "ar" ? "صباحية ·" : "Morning ·"); settle(1)
        reach("request_these_dates"); settle(1)
        picture("04_availability")
        open("prohost://my_bookings"); settle(5)
        picture("06_rentals")
        open("prohost://owner_subscriptions"); settle(10)
        picture("05_premium")
        signOut()
        guard signIn("host-\(lang)@phone.test") else { return }
        open("prohost://owner_hub"); settle(6)
        picture("07_places")
        tap(id: "top_bar_notifications_button"); settle(3); shot("x_bell"); if sees("close") { tap("close"); settle(1) }
        if byId("nav_item_owner_requests", 3) != nil { tap(id: "nav_item_owner_requests") }
        else if byId("rail_item_owner_requests", 3) != nil { tap(id: "rail_item_owner_requests") }
        else { drawer("renting_requests") }
        settle(5)
        picture("08_requests")
    }

    private func view(_ name: String) { if find(name, exact: true).waitForExistence(timeout: 5) { tapText(name, exact: true) } }

    /// Full quality, and the page's text beside it.
    private func picture(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: outDir.appendingPathComponent("\(name).png"))
        try? app.debugDescription.write(to: outDir.appendingPathComponent("\(name).txt"), atomically: true, encoding: .utf8)
    }

    /// The dark look: the phone is dark from the start (the workflow switches it).
    func test5Dark() {
        check(dark(), "Welcome is dark"); shot("60_welcome_dark")
        guard signIn("host-\(lang)@phone.test") else { return }
        for page in ["owner_hub", "discovery", "profile", "owner_subscriptions"] {
            open("prohost://\(page)"); settle(2)
            check(dark(), "\(page) is dark"); shot("61_\(page)_dark")
        }
        drawer("renting_progress"); check(dark(), "Renting progress is dark"); shot("62_progress_dark")
    }

    /// A newer version in the store (a made-up one): nothing in its first 24 hours, when a person's own App Store may not have it yet;
    /// then Apple's own window, one button, still there after coming back.
    func test6UpdateWindow() {
        let window = app.alerts[word("update_window_title")]
        app.launchEnvironment["PROHOST_TEST_STORE_VERSION"] = "99.0.0"
        for (released, what) in [(hoursAgo(23), "released 23 hours ago"), ("", "released without a date")] {
            app.terminate()
            app.launchEnvironment["PROHOST_TEST_STORE_RELEASED"] = released
            app.launch()
            check(!window.waitForExistence(timeout: 15), "no update window: \(what)")
            check(byId("auth_signin_button", 10)?.isHittable == true, "the app can be used: \(what)")
        }
        app.terminate()
        app.launchEnvironment["PROHOST_TEST_STORE_RELEASED"] = hoursAgo(25)
        app.launch()
        check(window.waitForExistence(timeout: 30), "the update window opens with the app")
        sleep(2); shot("70_update_window")
        check(window.staticTexts[word("update_window_text")].exists, "it says why")
        check(window.buttons.count == 1, "it has one button only")
        check(app.buttons.matching(identifier: "auth_signin_button").firstMatch.isHittable == false, "the app behind it can't be used")
        window.buttons[word("update_now")].tap()
        // A busy Mac takes its time to bring the other app up.
        check(app.wait(for: .runningBackground, timeout: 40) || app.state != .runningForeground, "its button leaves for the store"); shot("71_store_page")
        app.activate(); sleep(3)
        check(window.waitForExistence(timeout: 10), "without the update the window is still there"); shot("72_update_window_again")
    }

    private func hoursAgo(_ hours: Double) -> String { ISO8601DateFormatter().string(from: Date().addingTimeInterval(-hours * 3600)) }

    /// The page's own background: most of the picture is darker than the middle.
    private func dark() -> Bool {
        guard let image = XCUIScreen.main.screenshot().image.cgImage else { return false }
        var pixels = [UInt8](repeating: 0, count: 40 * 80)
        let to = CGContext(data: &pixels, width: 40, height: 80, bitsPerComponent: 8, bytesPerRow: 40, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)
        to?.draw(image, in: CGRect(x: 0, y: 0, width: 40, height: 80))
        return pixels.filter { $0 < 110 }.count > pixels.count * 6 / 10
    }

    // MARK: - steps

    /// False = still on the sign-in page: nothing after it can work, so the test ends there.
    private func signIn(_ email: String) -> Bool {
        settle(6) // a first-run question can come late on a slow machine
        for _ in 0..<4 where byId("auth_email_provider", 2) == nil {
            settle(4)
            if let b = byId("auth_signin_button", 10), b.isHittable { b.tap() }
        }
        tap(id: "auth_email_provider"); settle(1)
        type("auth_email_input", email)
        tap(id: "auth_email_continue"); settle(2)
        if byId("auth_password_input", 10) == nil { tap(id: "auth_email_continue"); settle(2) }
        type("auth_password_input", "phone-test-1a")
        // The simulator sometimes loses the typing: the button stays off while the password is empty, so type it again.
        for _ in 0..<2 where byId("submit_email_button", 2)?.isEnabled == false { type("auth_password_input", "phone-test-1a") }
        tap(id: "submit_email_button")
        let form = app.descendants(matching: .any).matching(identifier: "login_auth_screen").firstMatch
        for n in 0..<100 where form.exists {
            sleep(2) // the small machine's first answer can come too late for the app: press again, as a person would
            if n % 10 == 9, let b = byId("submit_email_button", 1), b.isEnabled, b.isHittable { b.tap() }
        }
        check(!form.exists, "signed in as \(email.prefix(while: { $0 != "@" }))")
        settle(6)
        if form.exists { shot("09_not_signed_in") }
        return !form.exists
    }

    private func signOut() {
        open("prohost://profile")
        reach("sign_out"); tap("sign_out"); settle(4)
    }

    private func drawer(_ key: String) {
        open("prohost://owner_hub")
        tap(id: "hamburger_menu_button"); settle(2)
        // A busy Mac can be late to open the menu: wait for it, and press once more only if it never came.
        if !contains(word(key), 10) { tap(id: "hamburger_menu_button"); settle(3) }
        reach(key); tap(key); settle(5)
    }

    private func open(_ url: String) {
        app.open(URL(string: url)!)
        settle(5)
    }

    private func monthName(_ ahead: Int) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: lang == "ar" ? "ar" : "en_US")
        f.dateFormat = "LLLL"
        return f.string(from: Calendar.current.date(byAdding: .month, value: ahead, to: Date())!)
    }

    // MARK: - helpers

    private func word(_ key: String) -> String { strings[key] ?? "?\(key)?" }

    /// Waits, then says "not now" to the system's and the app's own first-run questions.
    private func settle(_ seconds: UInt32) {
        sleep(seconds)
        for _ in 0..<3 {
            let alert = springboard.alerts.firstMatch
            guard alert.exists else { break }
            alert.buttons.element(boundBy: 0).tap()
            sleep(1)
        }
        questions()
    }

    /// The app's own "may ProHost…?" windows: not now.
    private func questions() {
        for key in ["permission_dont_allow", "not_now"] {
            let b = app.buttons.matching(NSPredicate(format: "label ==[c] %@", word(key))).firstMatch
            if b.exists { b.tap(); sleep(1) }
        }
    }

    private func find(_ text: String, exact: Bool) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: exact ? "label ==[c] %@" : "label CONTAINS[c] %@", text)).firstMatch
    }
    /// The smallest hittable thing that says [text]: a button before the block it stands in.
    private func target(_ text: String, exact: Bool) -> XCUIElement? {
        for q in [app.buttons, app.descendants(matching: .any)] {
            for how in exact ? ["label ==[c] %@"] : ["label ==[c] %@", "label CONTAINS[c] %@"] {
                let found = q.matching(NSPredicate(format: how, text))
                let n = min(found.count, 12)
                let hit = (0..<n).map { found.element(boundBy: $0) }.filter { $0.isHittable }
                if let e = hit.last { return e }
            }
        }
        return nil
    }
    private func contains(_ text: String, _ timeout: TimeInterval) -> Bool {
        let end = Date().addingTimeInterval(timeout)
        repeat {
            if find(text, exact: false).waitForExistence(timeout: min(timeout, 3)) { return true }
            questions()
        } while Date() < end
        return false
    }
    private func sees(_ key: String) -> Bool { contains(word(key), 3) }
    private func byId(_ id: String, _ timeout: TimeInterval) -> XCUIElement? {
        let e = app.descendants(matching: .any).matching(identifier: id).firstMatch
        return e.waitForExistence(timeout: timeout) ? e : nil
    }
    private func tap(id: String) {
        // A first-run question that comes late covers the page: answer it, then look once more.
        if byId(id, 6) == nil { questions() }
        guard let e = byId(id, 6) else { return check(false, "no \(id) to press") }
        e.tap()
    }
    private func tap(_ key: String) { tapText(word(key)) }
    private func tapText(_ text: String, exact: Bool = false) {
        _ = find(text, exact: exact).waitForExistence(timeout: 6)
        guard let e = target(text, exact: exact) else { return check(false, "nothing to press that says \"\(text)\"") }
        e.tap()
    }
    private func type(_ id: String, _ text: String) {
        guard let e = byId(id, 8) else { return check(false, "no field \(id)") }
        e.tap(); sleep(1)
        // The keyboard's own first-time tip, where the workflow's setting didn't keep it away.
        let tip = app.keyboards.buttons.matching(NSPredicate(format: "label IN %@", ["Continue", "متابعة"])).firstMatch
        if tip.exists { tip.tap(); sleep(1) }
        app.typeText(text); sleep(1)
    }
    /// Scrolls down until [key] can be pressed.
    private func reach(_ key: String) { reachText(word(key)) }
    private func reachText(_ text: String) {
        for _ in 0..<12 {
            let e = find(text, exact: false)
            if e.exists && e.isHittable && e.frame.midY < app.frame.height * 0.85 { sleep(1); return }
            let a = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7)), b = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.35))
            a.press(forDuration: 0.05, thenDragTo: b); sleep(1)
        }
    }

    private func check(_ ok: Bool, _ what: String) {
        note("\(ok ? "OK  " : "FAIL") \(lang): \(what)")
        if !ok { shot("fail_\(what.filter { $0.isLetter && $0.isASCII }.prefix(40))") }
        XCTAssertTrue(ok, what)
    }
    private func note(_ line: String) {
        let file = outDir.appendingPathComponent("results.txt")
        let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
        try? (old + line + "\n").write(to: file, atomically: true, encoding: .utf8)
    }
    private func shot(_ name: String) {
        let image = XCUIScreen.main.screenshot().image
        try? image.jpegData(compressionQuality: 0.5)?.write(to: outDir.appendingPathComponent("\(name).jpg"))
        try? app.debugDescription.write(to: outDir.appendingPathComponent("\(name).txt"), atomically: true, encoding: .utf8)
    }
}

/// Android's strings.xml of one language, by key (the iPhone's texts are made from it).
private final class StringsFile: NSObject, XMLParserDelegate {
    private var found: [String: String] = [:]
    private var key: String?
    private var text = ""

    static func read(_ res: String, _ lang: String) -> [String: String] {
        let reader = StringsFile()
        for folder in ["values"] + (lang == "ar" ? ["values-ar"] : []) {
            let parser = XMLParser(contentsOf: URL(fileURLWithPath: "\(res)/\(folder)/strings.xml"))
            parser?.delegate = reader
            parser?.parse()
        }
        return reader.found
    }
    func parser(_ parser: XMLParser, didStartElement name: String, namespaceURI: String?, qualifiedName: String?, attributes: [String: String]) {
        if name == "string" { key = attributes["name"]; text = "" }
    }
    func parser(_ parser: XMLParser, foundCharacters string: String) { text += string }
    func parser(_ parser: XMLParser, didEndElement name: String, namespaceURI: String?, qualifiedName: String?) {
        guard name == "string", let key else { return }
        found[key] = text.replacingOccurrences(of: "\\'", with: "'").replacingOccurrences(of: "\\\"", with: "\"")
            .replacingOccurrences(of: "\\u0020", with: " ").replacingOccurrences(of: "\\n", with: "\n").replacingOccurrences(of: "%1$s", with: "%@")
        self.key = nil
    }
}
