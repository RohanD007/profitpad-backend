import SwiftUI
import CoreMotion

struct ChatBubble: View {
    let message: ChatMessage
    let onAction: (BubbleMenuAction, ChatMessage) -> Void

    @State private var showMenu = false
    @State private var tiltX: CGFloat = 0
    @State private var tiltY: CGFloat = 0

    private let motionManager = CMMotionManager()

    var body: some View {
        ZStack {
            // BACKGROUND TAP TO CLOSE MENU
            if showMenu {
                Color.black.opacity(0.001)
                    .ignoresSafeArea()
                    .onTapGesture {
                        withAnimation(.spring(response: 0.25, dampingFraction: 0.8)) {
                            showMenu = false
                        }
                    }
            }

            bubbleRow
        }
        .onAppear { startMotion() }
        .onDisappear { motionManager.stopDeviceMotionUpdates() }
    }

    // MARK: - Bubble Row (left/right)
    private var bubbleRow: some View {
        HStack {
            if message.isUser {
                Spacer(minLength: 40)
                bubble.padding(.trailing, 8)
            } else {
                bubble.padding(.leading, 8)
                Spacer(minLength: 40)
            }
        }
        .padding(.vertical, 4)
    }

    // MARK: - Bubble Content
    private var bubble: some View {
        ZStack(alignment: message.isUser ? .topTrailing : .topLeading) {

            Text(message.text)
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .foregroundColor(.white)
                .background(bubbleBackground)
                .overlay(strongInnerCurve)
                .overlay(strongOuterSheen)
                .overlay(strongSpecularRim)
                .clipShape(RoundedRectangle(cornerRadius: 18))
                .frame(maxWidth: UIScreen.main.bounds.width * 0.70,
                       alignment: message.isUser ? .trailing : .leading)
                .onLongPressGesture {
                    Haptics.medium()        // 🔥 NEW HAPTIC
                    withAnimation(.spring(response: 0.28, dampingFraction: 0.75)) {
                        showMenu = true
                    }
                }

            // MARK: - Long Press Bubble Menu
            if showMenu {
                BubbleMenuView(actions: BubbleMenuAction.allCases,
                               onSelect: { action in
                    showMenu = false
                    onAction(action, message)
                })
                .offset(x: message.isUser ? -10 : 10, y: -40)
                .transition(.scale.combined(with: .opacity))
                .zIndex(10)
            }
        }
    }

    // MARK: - Background Gradient
    private var bubbleBackground: some View {
        Group {
            if message.isUser {
                LinearGradient(colors: [.orange,
                                        Color(red: 1.0, green: 0.45, blue: 0.2)],
                               startPoint: .topLeading,
                               endPoint: .bottomTrailing)
            } else {
                LinearGradient(colors: [
                    Color(red: 0.45, green: 0.15, blue: 0.85),
                    Color(red: 0.75, green: 0.35, blue: 1.0)
                ], startPoint: .topLeading, endPoint: .bottomTrailing)
            }
        }
    }

    // MARK: - Shine Effects
    private var strongInnerCurve: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height

            Path { path in
                path.move(to: CGPoint(x: w * 0.10 + tiltX * 8, y: h * 0.05))
                path.addQuadCurve(
                    to: CGPoint(x: w * 0.90 + tiltX * 8, y: h * 0.12),
                    control: CGPoint(x: w * 0.50 + tiltX * 12, y: -h * 0.35)
                )
            }
            .stroke(Color.white.opacity(0.30), lineWidth: 3.5)
            .blur(radius: 2)
            .blendMode(.screen)
        }
    }

    private var strongOuterSheen: some View {
        GeometryReader { _ in
            RoundedRectangle(cornerRadius: 18)
                .strokeBorder(
                    LinearGradient(
                        colors: [
                            Color.white.opacity(0.20),
                            Color.white.opacity(0.05),
                            Color.white.opacity(0.20)
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.8
                )
                .blur(radius: 1.5)
                .blendMode(.screen)
        }
    }

    private var strongSpecularRim: some View {
        GeometryReader { _ in
            RoundedRectangle(cornerRadius: 18)
                .stroke(
                    LinearGradient(
                        colors: [
                            Color.white.opacity(0.45),
                            Color.white.opacity(0.10),
                            Color.white.opacity(0.45)
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 2.4
                )
                .blur(radius: 2.8)
                .blendMode(.screen)
        }
    }

    // MARK: - Motion Tracking
    private func startMotion() {
        motionManager.deviceMotionUpdateInterval = 1 / 60
        motionManager.startDeviceMotionUpdates(to: .main) { motion, _ in
            guard let m = motion else { return }
            withAnimation(.easeOut(duration: 0.25)) {
                tiltX = CGFloat(m.gravity.x)
                tiltY = CGFloat(m.gravity.y)
            }
        }
    }
}

// MARK: - Haptics
struct Haptics {
    static func medium() {
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }
}
