import AVFoundation
import Capacitor
import Foundation
import UIKit

/// Native AVAudioEngine backend for Polybound on iOS.
/// Avoids WKWebView WebAudio's backgrounding freeze/beep and silent-resume bugs by
/// playing both the pre-rendered lofi loop and procedural SFX through AVAudioEngine,
/// with full AVAudioSession interruption, route-change, and foreground-recovery handling.
@MainActor
final class PolyboundAudioEngine {
    static let shared = PolyboundAudioEngine()

    private static let sampleRate = 44_100.0
    private static let loopStartSeconds = 0.5
    private static let loopDurationSeconds = 97.1125488138952
    private static let loopGain: Float = 0.166398

    private var engine = AVAudioEngine()
    private var musicNode = AVAudioPlayerNode()
    private var effectNodes: [AVAudioPlayerNode] = []
    private var nextEffectNode = 0
    private let format: AVAudioFormat
    private var musicBuffer: AVAudioPCMBuffer?
    private var sfxCache: [String: AVAudioPCMBuffer] = [:]

    private var muted = false
    private var musicMuted = false
    private var musicWanted = false
    private var started = false
    private var isAppActive = true
    private var needsRebuild = false
    private var observers: [NSObjectProtocol] = []
    private var configObserver: NSObjectProtocol?
    private var retryTask: Task<Void, Never>?

    private init() {
        format = AVAudioFormat(standardFormatWithSampleRate: Self.sampleRate, channels: 1)!
    }

    func start() {
        guard !started else { return }
        started = true
        isAppActive = UIApplication.shared.applicationState != .background

        configureAudioSession(active: isAppActive)
        buildGraph()
        if isAppActive {
            startEngineWithRecovery()
        }

        registerObservers()
        loadMusicInBackground()
        preRenderStaticSfx()
    }

    func sync(muted: Bool? = nil, musicMuted: Bool? = nil, musicRunning: Bool? = nil) {
        start()
        if let muted { self.muted = muted }
        if let musicMuted { self.musicMuted = musicMuted }
        if let musicRunning { self.musicWanted = musicRunning }

        if shouldPlayMusic {
            musicNode.volume = Self.loopGain
            if canRunAudio && (!engine.isRunning || needsRebuild) {
                resume()
            } else {
                startMusicIfNeeded()
            }
        } else {
            musicNode.volume = 0
            musicNode.stop()
        }
    }

    func playSfx(name: String, arg: Double? = nil, boolArg: Bool? = nil) {
        start()
        guard !muted, canRunAudio else { return }
        if !engine.isRunning || needsRebuild {
            resume()
        }
        guard engine.isRunning, !effectNodes.isEmpty else { return }

        let key = cacheKey(name: name, arg: arg, boolArg: boolArg)
        let buffer: AVAudioPCMBuffer?
        if let cached = sfxCache[key] {
            buffer = cached
        } else if let rendered = renderSfxBuffer(name: name, arg: arg, boolArg: boolArg) {
            sfxCache[key] = rendered
            buffer = rendered
        } else {
            buffer = nil
        }

        guard let buffer else { return }
        let node = effectNodes[nextEffectNode]
        nextEffectNode = (nextEffectNode + 1) % effectNodes.count
        guard node.engine === engine else { return }
        node.stop()
        node.scheduleBuffer(buffer, at: nil)
        node.play()
    }

    // MARK: - Internals

    private var shouldPlayMusic: Bool {
        musicWanted && !muted && !musicMuted
    }

    private var canRunAudio: Bool {
        guard started, isAppActive else { return false }
        return UIApplication.shared.applicationState == .active
    }

    private func configureAudioSession(active: Bool) {
        let session = AVAudioSession.sharedInstance()
        // `.ambient` inherently mixes with other audio (Spotify, podcasts, Apple Music) and respects the silent switch.
        // Do NOT pass `.mixWithOthers` with `.ambient` — iOS rejects that combination with badParam (-50).
        try? session.setCategory(.ambient, mode: .default, options: [])
        if active {
            try? session.setActive(true)
        }
    }

    private func buildGraph() {
        if let configObserver {
            NotificationCenter.default.removeObserver(configObserver)
            self.configObserver = nil
        }

        engine.mainMixerNode.outputVolume = 0
        musicNode.stop()
        for node in effectNodes { node.stop() }
        if engine.isRunning { engine.stop() }
        engine.reset()

        let newEngine = AVAudioEngine()
        let newMusic = AVAudioPlayerNode()
        var newEffects: [AVAudioPlayerNode] = []

        newEngine.attach(newMusic)
        newEngine.connect(newMusic, to: newEngine.mainMixerNode, format: format)
        newMusic.volume = shouldPlayMusic ? Self.loopGain : 0

        for _ in 0..<8 {
            let node = AVAudioPlayerNode()
            newEngine.attach(node)
            newEngine.connect(node, to: newEngine.mainMixerNode, format: format)
            node.volume = 1.0
            newEffects.append(node)
        }
        newEngine.mainMixerNode.outputVolume = 1.0

        engine = newEngine
        musicNode = newMusic
        effectNodes = newEffects
        nextEffectNode = 0

        configObserver = NotificationCenter.default.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: newEngine,
            queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.needsRebuild = true
                if self.canRunAudio {
                    self.resume()
                }
            }
        }
    }

    private func registerObservers() {
        let nc = NotificationCenter.default

        observers.append(nc.addObserver(forName: UIApplication.willResignActiveNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isAppActive = false
                self.suspendCleanly()
            }
        })
        observers.append(nc.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isAppActive = false
                self.suspendCleanly()
            }
        })
        observers.append(nc.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isAppActive = true
                self.resume()
                self.scheduleRecoveryRetry()
            }
        })

        observers.append(nc.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            Task { @MainActor [weak self] in
                guard let self else { return }
                if raw == AVAudioSession.InterruptionType.began.rawValue {
                    self.suspendCleanly()
                    self.needsRebuild = true
                } else if raw == AVAudioSession.InterruptionType.ended.rawValue {
                    self.needsRebuild = true
                    if self.canRunAudio {
                        self.resume()
                        self.scheduleRecoveryRetry()
                    }
                }
            }
        })

        observers.append(nc.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
            let reasonRaw = note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt ?? 0
            let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw)
            Task { @MainActor [weak self] in
                guard let self else { return }
                switch reason {
                case .newDeviceAvailable, .oldDeviceUnavailable, .categoryChange, .override, .wakeFromSleep:
                    self.needsRebuild = true
                    if self.canRunAudio {
                        self.resume()
                    }
                default:
                    break
                }
            }
        })

        observers.append(nc.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.needsRebuild = true
                if self.canRunAudio {
                    self.resume()
                    self.scheduleRecoveryRetry()
                }
            }
        })
    }

    /// Immediately silences and stops the engine before iOS freezes the audio render thread.
    private func suspendCleanly() {
        retryTask?.cancel()
        retryTask = nil
        engine.mainMixerNode.outputVolume = 0
        musicNode.stop()
        for node in effectNodes { node.stop() }
        if engine.isRunning {
            engine.stop()
        }
    }

    private func startEngineWithRecovery() {
        guard !engine.isRunning else { return }
        engine.prepare()
        do {
            try engine.start()
        } catch {
            buildGraph()
            engine.prepare()
            try? engine.start()
        }
    }

    private func resume() {
        guard canRunAudio else { return }
        configureAudioSession(active: true)
        if needsRebuild {
            needsRebuild = false
            buildGraph()
        }
        engine.mainMixerNode.outputVolume = 1.0
        musicNode.volume = shouldPlayMusic ? Self.loopGain : 0
        startEngineWithRecovery()
        musicNode.stop()
        startMusicIfNeeded()
    }

    /// iOS occasionally takes 100-300ms to release another app's audio session after returning to foreground.
    private func scheduleRecoveryRetry() {
        retryTask?.cancel()
        retryTask = Task { @MainActor [weak self] in
            try? await Task.sleep(nanoseconds: 250_000_000)
            guard !Task.isCancelled, let self, self.canRunAudio else { return }
            let musicMissing = self.shouldPlayMusic && self.musicBuffer != nil && !self.musicNode.isPlaying
            if !self.engine.isRunning || self.needsRebuild || musicMissing {
                self.needsRebuild = !self.engine.isRunning
                self.resume()
            }
        }
    }

    private func startMusicIfNeeded() {
        guard canRunAudio, shouldPlayMusic, let buf = musicBuffer, engine.isRunning, musicNode.engine === engine, !musicNode.isPlaying else { return }
        musicNode.stop()
        musicNode.volume = Self.loopGain
        musicNode.scheduleBuffer(buf, at: nil, options: .loops)
        musicNode.play()
    }

    // MARK: - Music Loading

    private func loadMusicInBackground() {
        let targetFormat = format
        let loopStartSec = Self.loopStartSeconds
        let loopDurSec = Self.loopDurationSeconds

        Task.detached(priority: .userInitiated) {
            guard let url = Bundle.main.url(forResource: "lofi-loop", withExtension: "m4a", subdirectory: "public/music") else {
                return
            }
            guard let file = try? AVAudioFile(forReading: url) else { return }
            let fileFormat = file.processingFormat
            let totalFrames = AVAudioFrameCount(file.length)
            guard totalFrames > 0,
                  let fullBuffer = AVAudioPCMBuffer(pcmFormat: fileFormat, frameCapacity: totalFrames) else { return }
            do {
                try file.read(into: fullBuffer)
            } catch {
                return
            }

            // Convert to engine's mono 44.1kHz float format if needed
            let sourceBuffer: AVAudioPCMBuffer
            if fileFormat.sampleRate == targetFormat.sampleRate && fileFormat.channelCount == targetFormat.channelCount {
                sourceBuffer = fullBuffer
            } else if let converter = AVAudioConverter(from: fileFormat, to: targetFormat) {
                let ratio = targetFormat.sampleRate / fileFormat.sampleRate
                let outCap = AVAudioFrameCount(Double(fullBuffer.frameLength) * ratio) + 1024
                guard let converted = AVAudioPCMBuffer(pcmFormat: targetFormat, frameCapacity: outCap) else { return }
                var provided = false
                var convError: NSError?
                converter.convert(to: converted, error: &convError) { _, outStatus in
                    if provided {
                        outStatus.pointee = .endOfStream
                        return nil
                    }
                    provided = true
                    outStatus.pointee = .haveData
                    return fullBuffer
                }
                if convError != nil || converted.frameLength == 0 { return }
                sourceBuffer = converted
            } else {
                return
            }

            // Slice exact seamless loop window [loopStartSec, loopStartSec + loopDurSec]
            let startFrame = min(Int(loopStartSec * targetFormat.sampleRate), Int(sourceBuffer.frameLength))
            let desiredFrames = Int(loopDurSec * targetFormat.sampleRate)
            let availableFrames = max(0, Int(sourceBuffer.frameLength) - startFrame)
            let sliceFrames = min(desiredFrames, availableFrames)
            guard sliceFrames > 0,
                  let srcData = sourceBuffer.floatChannelData?[0],
                  let loopBuf = AVAudioPCMBuffer(pcmFormat: targetFormat, frameCapacity: AVAudioFrameCount(sliceFrames)),
                  let dstData = loopBuf.floatChannelData?[0] else { return }

            loopBuf.frameLength = AVAudioFrameCount(sliceFrames)
            dstData.update(from: srcData.advanced(by: startFrame), count: sliceFrames)

            await MainActor.run {
                PolyboundAudioEngine.shared.musicBuffer = loopBuf
                PolyboundAudioEngine.shared.startMusicIfNeeded()
            }
        }
    }

    // MARK: - Procedural SFX Synthesis (mirrors utils/sound.ts)

    private enum Wave {
        case sine
        case triangle
    }

    private struct ToneSpec {
        let freq: Double
        let duration: Double
        let wave: Wave
        let gain: Double
        let delay: Double
        let slideTo: Double?

        init(_ freq: Double, _ duration: Double, _ wave: Wave = .sine, _ gain: Double = 0.08, _ delay: Double = 0, _ slideTo: Double? = nil) {
            self.freq = freq
            self.duration = duration
            self.wave = wave
            self.gain = gain
            self.delay = delay
            self.slideTo = slideTo
        }
    }

    private func preRenderStaticSfx() {
        let staticNames: [(String, Double?, Bool?)] = [
            ("tap", nil, nil),
            ("select", nil, nil),
            ("rotate", nil, nil),
            ("undo", nil, nil),
            ("snap", nil, nil),
            ("tick", nil, nil),
            ("aiMove", nil, nil),
            ("timerWarn", nil, nil),
            ("booster", nil, nil),
            ("invalid", nil, nil),
            ("skip", nil, nil),
            ("levelUp", nil, nil),
            ("place", 1, nil),
            ("place", 2, nil),
            ("gameOver", nil, true),
            ("gameOver", nil, false),
        ]
        for (name, arg, boolArg) in staticNames {
            let key = cacheKey(name: name, arg: arg, boolArg: boolArg)
            if let buf = renderSfxBuffer(name: name, arg: arg, boolArg: boolArg) {
                sfxCache[key] = buf
            }
        }
    }

    private func cacheKey(name: String, arg: Double?, boolArg: Bool?) -> String {
        if let boolArg { return "\(name):\(boolArg ? "1" : "0")" }
        if let arg { return "\(name):\(Int((arg * 100).rounded()))" }
        return name
    }

    private func renderSfxBuffer(name: String, arg: Double?, boolArg: Bool?) -> AVAudioPCMBuffer? {
        let tones = specs(for: name, arg: arg, boolArg: boolArg)
        guard !tones.isEmpty else { return nil }

        let sr = Self.sampleRate
        let maxEnd = tones.map { $0.delay + $0.duration + 0.02 }.max() ?? 0.1
        let frameCount = max(1, Int(ceil(maxEnd * sr)))
        var samples = [Float](repeating: 0, count: frameCount)

        for t in tones {
            let startIdx = max(0, Int(t.delay * sr))
            let durSamples = max(1, Int(t.duration * sr))
            let endIdx = min(frameCount, startIdx + durSamples)
            let attackEnd = 0.01
            let decayDur = max(0.001, t.duration - attackEnd)
            let minGain = 0.0001
            var phase = 0.0

            for i in startIdx..<endIdx {
                let u = Double(i - startIdx) / sr
                let f: Double
                if let slideTo = t.slideTo, t.duration > 0 {
                    f = t.freq * pow(slideTo / t.freq, min(1.0, u / t.duration))
                } else {
                    f = t.freq
                }
                phase += (2.0 * Double.pi * f) / sr

                let env: Double
                if u < attackEnd {
                    env = minGain + (t.gain - minGain) * (u / attackEnd)
                } else {
                    let decayFrac = min(1.0, (u - attackEnd) / decayDur)
                    env = t.gain * pow(minGain / max(minGain, t.gain), decayFrac)
                }

                let raw: Double
                switch t.wave {
                case .sine:
                    raw = sin(phase)
                case .triangle:
                    raw = (2.0 / Double.pi) * asin(sin(phase))
                }
                samples[i] += Float(raw * env)
            }
        }

        // Soft clip guard
        for i in 0..<samples.count {
            if samples[i] > 1.0 { samples[i] = 1.0 }
            else if samples[i] < -1.0 { samples[i] = -1.0 }
        }

        guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(samples.count)),
              let channel = buffer.floatChannelData?[0] else { return nil }
        buffer.frameLength = AVAudioFrameCount(samples.count)
        samples.withUnsafeBufferPointer { channel.update(from: $0.baseAddress!, count: samples.count) }
        return buffer
    }

    private func specs(for name: String, arg: Double?, boolArg: Bool?) -> [ToneSpec] {
        switch name {
        case "tap":
            return [ToneSpec(520, 0.06, .sine, 0.045, 0, 680)]
        case "select":
            return [
                ToneSpec(587, 0.09, .sine, 0.06, 0, 740),
                ToneSpec(1174, 0.06, .triangle, 0.025, 0.01),
            ]
        case "rotate":
            return [ToneSpec(480, 0.065, .triangle, 0.045, 0, 620)]
        case "undo":
            return [
                ToneSpec(520, 0.09, .sine, 0.045, 0),
                ToneSpec(392, 0.12, .sine, 0.045, 0.055),
            ]
        case "snap":
            return [ToneSpec(660, 0.02, .sine, 0.015)]
        case "tick":
            return [ToneSpec(880, 0.025, .triangle, 0.028, 0, 520)]
        case "aiMove":
            return [
                ToneSpec(420, 0.08, .sine, 0.032, 0, 260),
                ToneSpec(293.66, 0.13, .triangle, 0.05, 0.045, 246.94),
                ToneSpec(466.16, 0.12, .sine, 0.025, 0.055),
            ]
        case "timerWarn":
            return [
                ToneSpec(740, 0.14, .sine, 0.05, 0),
                ToneSpec(587.33, 0.18, .sine, 0.045, 0.09),
            ]
        case "booster":
            return [
                ToneSpec(523.25, 0.12, .triangle, 0.06, 0, 783.99),
                ToneSpec(1046.5, 0.22, .sine, 0.055, 0.05),
            ]
        case "place":
            let player = Int(arg ?? 1)
            let base = player == 1 ? 246.94 : 293.66
            return [
                ToneSpec(base, 0.14, .triangle, 0.075, 0, base * 0.88),
                ToneSpec(base * 2, 0.18, .sine, 0.06, 0.025),
                ToneSpec(base * 3, 0.14, .sine, 0.025, 0.04),
            ]
        case "invalid":
            return [
                ToneSpec(185, 0.11, .triangle, 0.055, 0, 140),
                ToneSpec(155, 0.12, .triangle, 0.045, 0.08, 125),
            ]
        case "core":
            let notes: [Double] = [784, 880, 988, 1175, 1319]
            let n = min(max(0, Int(arg ?? 1)), notes.count)
            var out: [ToneSpec] = []
            for i in 0..<n {
                let d = 0.1 + Double(i) * 0.065
                out.append(ToneSpec(notes[i], 0.22, .sine, 0.055, d))
                out.append(ToneSpec(notes[i] * 2, 0.14, .sine, 0.018, d))
            }
            return out
        case "surround":
            let count = max(1, Int(arg ?? 1))
            let lift = pow(1.122, Double(max(0, count - 1) * 2))
            var out: [ToneSpec] = []
            for (i, f) in [523.25, 659.25, 783.99, 1046.5].enumerated() {
                out.append(ToneSpec(f * lift, 0.28, .triangle, 0.065, Double(i) * 0.065))
            }
            out.append(ToneSpec(130.81 * lift, 0.45, .sine, 0.085))
            if count > 1 {
                for (i, f) in [1318.5, 1568.0].enumerated() {
                    out.append(ToneSpec(f * lift, 0.32, .sine, 0.05, 0.3 + Double(i) * 0.08))
                }
            }
            return out
        case "skip":
            return [ToneSpec(330, 0.22, .sine, 0.05, 0, 260)]
        case "gameOver":
            let won = boolArg ?? true
            let notes: [Double] = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 329.63, 261.63]
            var out: [ToneSpec] = []
            for (i, f) in notes.enumerated() {
                out.append(ToneSpec(f, 0.42, .triangle, 0.065, Double(i) * 0.11))
                if won {
                    out.append(ToneSpec(f * 1.5, 0.3, .sine, 0.025, Double(i) * 0.11 + 0.02))
                }
            }
            return out
        case "levelUp":
            var out: [ToneSpec] = []
            let gliss: [Double] = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5]
            for (i, f) in gliss.enumerated() {
                out.append(ToneSpec(f, 0.26, .sine, 0.05, 0.32 + Double(i) * 0.085))
            }
            for (i, f) in [783.99, 1046.5, 1567.98].enumerated() {
                out.append(ToneSpec(f, 0.5, .triangle, 0.055, 1.32 + Double(i) * 0.04))
            }
            return out
        case "unlock":
            let delaySec = max(0, arg ?? 0.55)
            return [784.0, 988.0, 1175.0, 1568.0].enumerated().map { i, f in
                ToneSpec(f, 0.32, .sine, 0.06, delaySec + Double(i) * 0.09)
            }
        default:
            return []
        }
    }
}

/// Capacitor bridge exposing `PolyboundAudioEngine` to `utils/sound.ts`.
/// Registered in `PolyboundBridgeViewController` (`CapacitorView.swift`).
@objc(NativeAudioPlugin)
public class NativeAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeAudioPlugin"
    public let jsName = "NativeAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "sync", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "playSfx", returnType: CAPPluginReturnPromise),
    ]

    public override func load() {
        Task { @MainActor in
            PolyboundAudioEngine.shared.start()
        }
    }

    @objc func sync(_ call: CAPPluginCall) {
        let muted = call.getBool("muted")
        let musicMuted = call.getBool("musicMuted")
        let musicRunning = call.getBool("musicRunning")
        Task { @MainActor in
            PolyboundAudioEngine.shared.sync(muted: muted, musicMuted: musicMuted, musicRunning: musicRunning)
            call.resolve()
        }
    }

    @objc func playSfx(_ call: CAPPluginCall) {
        guard let name = call.getString("name") else {
            call.resolve()
            return
        }
        let arg = call.getDouble("arg")
        let boolArg = call.getBool("boolArg")
        Task { @MainActor in
            PolyboundAudioEngine.shared.playSfx(name: name, arg: arg, boolArg: boolArg)
            call.resolve()
        }
    }
}
