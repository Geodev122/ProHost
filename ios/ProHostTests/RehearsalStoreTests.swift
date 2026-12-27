import StoreKit
import StoreKitTest
import XCTest
import ProHostShared
@testable import ProHost

/// The app's own StoreKit code against Xcode's pretend App Store, no screen: what is charged with the server's yes and with its no.
final class RehearsalStoreTests: XCTestCase {
    private var session: SKTestSession!

    override func setUpWithError() throws {
        session = try SKTestSession(configurationFileNamed: "Rehearsal")
        session.resetToDefaultState(); session.clearTransactions(); session.disableDialogs = true
    }

    private func products() async -> [StoreProductReply] {
        await withCheckedContinuation { c in StoreKitBridgeImpl().loadStoreProducts(ids: AppleCatalog.shared.PRODUCT_IDS) { p, e in print("REHEARSAL products \(p.count) error=\(e)"); c.resume(returning: p) } }
    }

    private func buy(_ id: String, allow: Bool) async -> StorePurchaseReply {
        let tx: String = await withCheckedContinuation { c in StoreKitBridgeImpl().storeAppTransactionId { c.resume(returning: $0) } }
        let jws = Rehearsal.introJws(productId: id, allow: allow, transactionId: tx)
        let r: StorePurchaseReply = await withCheckedContinuation { c in
            StoreKitBridgeImpl().purchaseStoreProduct(productId: id, appAccountToken: AppleCatalog.shared.appAccountTokenFor(uid: "rehearsal-host"), introEligibilityJws: jws) { c.resume(returning: $0) }
        }
        let p = Rehearsal.payload(r.transaction?.signedTransaction ?? "")
        print("REHEARSAL direct \(id) allow=\(allow) appTx=\(tx) outcome=\(r.outcome) error=\(r.error) price=\(p["price"] ?? "-") offerType=\(p["offerType"] ?? "-")")
        return r
    }

    func testPrices() async {
        for p in await products() { print("REHEARSAL price \(p.productId) \(p.formattedPrice) intro=\(p.introFormattedPrice) \(p.introPeriod) x\(p.introCycles)") }
    }
    func testMonthWithCode() async { let r = await buy("prohost.single.monthly", allow: true); XCTAssertEqual(r.outcome, 0); XCTAssertEqual(Rehearsal.payload(r.transaction?.signedTransaction ?? "")["price"] as? Int, 4490) }
    func testYearWithCode() async { let r = await buy("prohost.single.yearly", allow: true); XCTAssertEqual(r.outcome, 0); XCTAssertEqual(Rehearsal.payload(r.transaction?.signedTransaction ?? "")["price"] as? Int, 71990) }
    func testMonthWithoutCode() async { let r = await buy("prohost.single.monthly", allow: false); XCTAssertEqual(r.outcome, 0); XCTAssertEqual(Rehearsal.payload(r.transaction?.signedTransaction ?? "")["price"] as? Int, 8990) }
    func testYearWithoutCode() async { let r = await buy("prohost.single.yearly", allow: false); XCTAssertEqual(r.outcome, 0); XCTAssertEqual(Rehearsal.payload(r.transaction?.signedTransaction ?? "")["price"] as? Int, 89990) }
}
