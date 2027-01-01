import Foundation
import Network
import ProHostShared

/// Tells the shared code when the phone has no connection at all (the "You're offline" strip); Android's twin is
/// `AndroidConnectivity`. Lives as long as the app.
final class ConnectivityWatch {
    static let shared = ConnectivityWatch()
    private let monitor = NWPathMonitor()

    func start() {
        monitor.pathUpdateHandler = { path in
            let offline = path.status == .unsatisfied
            DispatchQueue.main.async { IosPlatform.shared.connectionChanged(offline: offline) }
        }
        monitor.start(queue: DispatchQueue(label: "app.geonajjar.prohost.connectivity"))
    }
}
