import StoreKitTest
import XCTest
@testable import ProHost

/// The app's own StoreKit code against Xcode's pretend App Store, no screen: what is charged with the server's yes and with its no.
final class RehearsalStoreTests: XCTestCase {
    private var session: SKTestSession!

    override func setUpWithError() throws {
        session = try SKTestSession(configurationFileNamed: "Rehearsal")
        session.resetToDefaultState(); session.clearTransactions(); session.disableDialogs = true
    }

    private func buy(_ id: String, _ allow: Bool?, _ price: Int) async {
        let r = await Rehearsal.buy(id, allow: allow)
        print("REHEARSAL direct \(r.text)")
        XCTAssertEqual(r.outcome, 0); XCTAssertEqual(r.price, price)
    }

    func testPrices() async { for p in await Rehearsal.prices() { print("REHEARSAL price \(p)") } }
    func testMonthWithCode() async { await buy("prohost.single.monthly", true, 4490) }
    func testYearWithCode() async { await buy("prohost.single.yearly", true, 71990) }
    func testMonthWithoutCode() async { await buy("prohost.single.monthly", false, 8990) }
    func testMonthNoAnswer() async { await buy("prohost.single.monthly", nil, 4490) } // what app versions before 1.0.7 do
    func testYearWithoutCode() async { await buy("prohost.single.yearly", false, 89990) }
}
