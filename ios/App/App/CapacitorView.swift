import SwiftUI
import Capacitor

/// Bridge view controller that registers Polybound's local native plugins.
/// Capacitor only auto-loads plugins from npm packages (packageClassList in capacitor.config.json),
/// so plugins that live in this app target must be registered here.
class PolyboundBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(GameCenterPlugin())
        bridge?.registerPluginInstance(NativeAudioPlugin())
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        PolyboundBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
