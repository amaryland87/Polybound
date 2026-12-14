import Foundation
import Capacitor
import GameKit

/// Lightweight Capacitor plugin bridging Apple Game Center (GameKit) to Polybound.
/// Enable the "Game Center" capability in Xcode (Signing & Capabilities -> + Capability -> Game Center)
/// Registered in PolyboundBridgeViewController (CapacitorView.swift).
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin, GKGameCenterControllerDelegate {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reportAchievement", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showLeaderboards", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showAchievements", returnType: CAPPluginReturnPromise),
    ]

    @objc func authenticate(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let player = GKLocalPlayer.local
            if player.isAuthenticated {
                call.resolve([
                    "authenticated": true,
                    "playerId": player.teamPlayerID,
                    "alias": player.displayName,
                ])
                return
            }
            var resolved = false
            player.authenticateHandler = { [weak self] vc, error in
                if let vc = vc {
                    self?.bridge?.viewController?.present(vc, animated: true)
                    return
                }
                guard !resolved else { return }
                resolved = true
                if player.isAuthenticated {
                    call.resolve([
                        "authenticated": true,
                        "playerId": player.teamPlayerID,
                        "alias": player.displayName,
                    ])
                } else {
                    call.resolve(["authenticated": false])
                }
            }
        }
    }

    @objc func submitScore(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated,
              let leaderboardId = call.getString("leaderboardId"),
              let score = call.getInt("score") else {
            call.resolve()
            return
        }
        GKLeaderboard.submitScore(score, context: 0, player: GKLocalPlayer.local, leaderboardIDs: [leaderboardId]) { _ in
            call.resolve()
        }
    }

    @objc func reportAchievement(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated,
              let achievementId = call.getString("achievementId") else {
            call.resolve()
            return
        }
        let percent = call.getDouble("percentComplete") ?? 100.0
        let achievement = GKAchievement(identifier: achievementId)
        achievement.percentComplete = percent
        achievement.showsCompletionBanner = true
        GKAchievement.report([achievement]) { _ in
            call.resolve()
        }
    }

    @objc func showLeaderboards(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard GKLocalPlayer.local.isAuthenticated, let root = self.bridge?.viewController, root.presentedViewController == nil else {
                call.resolve()
                return
            }
            let vc = GKGameCenterViewController(state: .leaderboards)
            vc.gameCenterDelegate = self
            root.present(vc, animated: true) {
                call.resolve()
            }
        }
    }

    @objc func showAchievements(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard GKLocalPlayer.local.isAuthenticated, let root = self.bridge?.viewController, root.presentedViewController == nil else {
                call.resolve()
                return
            }
            let vc = GKGameCenterViewController(state: .achievements)
            vc.gameCenterDelegate = self
            root.present(vc, animated: true) {
                call.resolve()
            }
        }
    }

    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }
}
