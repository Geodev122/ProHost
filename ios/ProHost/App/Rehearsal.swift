import CryptoKit
import Foundation
import ProHostShared
import SwiftUI

/// Test branch only (never merged): the real Premium page and the real StoreKit code, on Xcode's pretend App Store, with a stand-in for
/// the server. Firebase is never configured, so nothing can reach ProHost's live project.
enum Rehearsal {
    static let env = ProcessInfo.processInfo.environment
    static var on: Bool { env["REHEARSAL"] == "1" }
    static func log(_ line: String) {
        NSLog("REHEARSAL %@", line)
        guard let path = env["REHEARSAL_LOG"], let data = (line + "\n").data(using: .utf8) else { return }
        if let h = FileHandle(forWritingAtPath: path) { h.seekToEndOfFile(); h.write(data); try? h.close() } else { try? data.write(to: URL(fileURLWithPath: path)) }
    }

    private static func b64(_ d: Data) -> String {
        d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    /// The server's signed answer (functions/src/billing/appleOfferEligibility.ts), same claims, with a throwaway key.
    static func introJws(productId: String, allow: Bool, transactionId: String) -> String {
        // The pretend store's own key when the run gives one; otherwise a stranger's key, which the store must not accept.
        let given = env["REHEARSAL_KEY"].flatMap { Data(base64Encoded: $0) }.flatMap { try? P256.Signing.PrivateKey(derRepresentation: $0) }
        let key = given ?? P256.Signing.PrivateKey()
        let header = try! JSONSerialization.data(withJSONObject: ["alg": "ES256", "kid": env["REHEARSAL_KID"] ?? "REHEARSAL1", "typ": "JWT"])
        let claims: [String: Any] = ["productId": productId, "allowIntroductoryOffer": allow, "transactionId": transactionId, "bid": "app.geonajjar.prohost",
                                     "nonce": UUID().uuidString.lowercased(), "iat": Int(Date().timeIntervalSince1970), "aud": "introductory-offer-eligibility",
                                     "iss": "00000000-0000-0000-0000-000000000000"]
        let body = b64(header) + "." + b64(try! JSONSerialization.data(withJSONObject: claims))
        return body + "." + b64(try! key.signature(for: Data(body.utf8)).rawRepresentation)
    }

    static func payload(_ jws: String) -> [String: Any] {
        let parts = jws.split(separator: ".")
        guard parts.count == 3 else { return [:] }
        var s = parts[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while s.count % 4 != 0 { s += "=" }
        return (Data(base64Encoded: s).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]) ?? [:]
    }
}

extension Rehearsal {
    struct Bought { let outcome: Int; let price: Int?; let text: String }

    /// The app's own StoreKit code, called directly (RehearsalStoreTests).
    static func prices() async -> [String] {
        await withCheckedContinuation { c in
            StoreKitBridgeImpl().loadStoreProducts(ids: AppleCatalog.shared.PRODUCT_IDS) { list, error in
                c.resume(returning: list.map { "\($0.productId) \($0.formattedPrice) intro=\($0.introFormattedPrice) \($0.introPeriod) x\($0.introCycles)" } + ["error=\(error)"])
            }
        }
    }

    static func buy(_ id: String, allow: Bool?) async -> Bought {
        let tx: String = await withCheckedContinuation { c in StoreKitBridgeImpl().storeAppTransactionId { c.resume(returning: $0) } }
        let jws = allow.map { introJws(productId: id, allow: $0, transactionId: tx) } ?? ""
        let r: StorePurchaseReply = await withCheckedContinuation { c in
            StoreKitBridgeImpl().purchaseStoreProduct(productId: id, appAccountToken: AppleCatalog.shared.appAccountTokenFor(uid: "rehearsal-host"), introEligibilityJws: jws) { c.resume(returning: $0) }
        }
        let p = payload(r.transaction?.signedTransaction ?? "")
        return Bought(outcome: Int(r.outcome), price: p["price"] as? Int,
                      text: "\(id) allow=\(allow.map(String.init) ?? "unsigned") key=\(env["REHEARSAL_KEY"] != nil) appTx=\(tx) outcome=\(r.outcome) error=\(r.error) price=\(p["price"] ?? "-") offerType=\(p["offerType"] ?? "-") env=\(p["environment"] ?? "-")")
    }
}

/// Answers the three calls the Premium page makes, by the server's own rules; any other call is refused and logged.
final class RehearsalTransport: NSObject, CallableTransport {
    private var code: String?
    private var subscribed = false

    func call(name: String, data: [String: Any]?, timeoutSeconds: Int32, completion: @escaping (CallableReply) -> Void) {
        func ok(_ d: [String: Any]) { DispatchQueue.main.async { completion(CallableReply(data: d, errorCode: nil, errorMessage: nil)) } }
        let eligible = code != nil && !subscribed
        switch name {
        case "claimAgentCode":
            var outcome: Any = NSNull()
            if let typed = data?["code"] as? String {
                if code != nil { outcome = typed == code ? "already_linked" : "locked" } else if typed == "MAYA27" { code = typed; outcome = "linked" } else { outcome = "invalid" }
            }
            Rehearsal.log("claimAgentCode code=\(data?["code"] ?? "-") outcome=\(outcome)")
            var out: [String: Any] = ["label": code == nil ? "" : "Maya", "eligible": code != nil && !subscribed, "locked": code != nil && !subscribed]
            if !(outcome is NSNull) { out["outcome"] = outcome }
            if let code, !subscribed { out["code"] = code }
            ok(out)
        case "appleOfferEligibility":
            let product = data?["productId"] as? String ?? "", tx = data?["transactionId"] as? String ?? ""
            Rehearsal.log("appleOfferEligibility product=\(product) appTransactionId=\(tx) eligible=\(eligible)")
            ok(["eligible": eligible, "jws": Rehearsal.introJws(productId: product, allow: eligible, transactionId: tx)])
        case "verifyAppleTransaction":
            let t = Rehearsal.payload(data?["signedTransaction"] as? String ?? "")
            Rehearsal.log("verifyAppleTransaction product=\(t["productId"] ?? "-") price=\(t["price"] ?? "-") currency=\(t["currency"] ?? "-") offerType=\(t["offerType"] ?? "-") env=\(t["environment"] ?? "-") reason=\(t["transactionReason"] ?? "-") token=\(t["appAccountToken"] != nil)")
            subscribed = true
            ok(["status": "ACTIVE", "hasAccess": true])
        default:
            Rehearsal.log("other call refused: \(name)")
            DispatchQueue.main.async { completion(CallableReply(data: nil, errorCode: "UNAVAILABLE", errorMessage: "rehearsal")) }
        }
    }
}

struct RehearsalRoot: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        RehearsalViewControllerKt.RehearsalViewController(transport: RehearsalTransport(), store: StoreKitBridgeImpl())
    }

    func updateUIViewController(_ uiViewController: UIViewController, context: Context) {}
}
