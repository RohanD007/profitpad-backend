import SwiftUI

struct LiveBackground: View {

    @State private var a1 = false
    @State private var a2 = false
    @State private var a3 = false
    @State private var bolt1 = false
    @State private var bolt2 = false

    // ProfitPad neon palette
    private let neonPurple = Color(red: 0.55, green: 0.0, blue: 1.0)
    private let neonPink   = Color(red: 1.0,  green: 0.0, blue: 0.75)
    private let neonCyan   = Color(red: 0.0,  green: 1.0, blue: 1.0)

    var body: some View {
        ZStack {

            // BASE
            Color(red: 0.04, green: 0.01, blue: 0.10)
                .ignoresSafeArea()

            // 🔥 ADVANCED PLASMA WAVES (Smaller)
            ElectricWave(color: neonPurple.opacity(0.45),
                         blur: 70,
                         animate: a1,
                         x1: -80, x2: 60,
                         y1: -120, y2: 110,
                         scale1: 0.9, scale2: 1.20,
                         duration: 6.2)

            ElectricWave(color: neonPink.opacity(0.40),
                         blur: 75,
                         animate: a2,
                         x1: 100, x2: -70,
                         y1: 130, y2: -90,
                         scale1: 0.85, scale2: 1.15,
                         duration: 7.0)

            ElectricWave(color: neonCyan.opacity(0.38),
                         blur: 80,
                         animate: a3,
                         x1: -70, x2: 120,
                         y1: 160, y2: -110,
                         scale1: 0.92, scale2: 1.18,
                         duration: 5.5)

            // 🔥 ELECTRIC ARC 1 (thin lightning bar)
            ElectricBolt(color: neonCyan.opacity(0.5),
                         width: 260,
                         thickness: 12,
                         blur: 30,
                         animate: bolt1,
                         x1: -140, x2: 140,
                         y1: 0, y2: -20,
                         rotation1: -15,
                         rotation2: 15,
                         duration: 2.8)

            // 🔥 ELECTRIC ARC 2 (smaller)
            ElectricBolt(color: neonPink.opacity(0.55),
                         width: 180,
                         thickness: 10,
                         blur: 28,
                         animate: bolt2,
                         x1: 120, x2: -100,
                         y1: -140, y2: 160,
                         rotation1: 20,
                         rotation2: -20,
                         duration: 3.3)

            // Dim overlay for readability
            Color.black.opacity(0.22)
                .ignoresSafeArea()
        }
        .onAppear {
            a1 = true
            a2 = true
            a3 = true
            bolt1 = true
            bolt2 = true
        }
    }
}

struct ElectricWave: View {
    let color: Color
    let blur: CGFloat
    let animate: Bool
    let x1: CGFloat
    let x2: CGFloat
    let y1: CGFloat
    let y2: CGFloat
    let scale1: CGFloat
    let scale2: CGFloat
    let duration: Double

    var body: some View {
        RoundedRectangle(cornerRadius: 140)
            .fill(color)
            .frame(width: 300, height: 90)       // ⭐ smaller electric waves
            .blur(radius: blur)
            .offset(x: animate ? x2 : x1,
                    y: animate ? y2 : y1)
            .scaleEffect(animate ? scale2 : scale1)
            .rotationEffect(.degrees(animate ? 22 : -22))
            .blendMode(.screen)
            .animation(.easeInOut(duration: duration)
                        .repeatForever(autoreverses: true),
                       value: animate)
    }
}

struct ElectricBolt: View {
    let color: Color
    let width: CGFloat
    let thickness: CGFloat
    let blur: CGFloat
    let animate: Bool
    let x1: CGFloat
    let x2: CGFloat
    let y1: CGFloat
    let y2: CGFloat
    let rotation1: CGFloat
    let rotation2: CGFloat
    let duration: Double

    var body: some View {
        Rectangle()
            .fill(color)
            .frame(width: width, height: thickness)
            .blur(radius: blur)
            .offset(x: animate ? x2 : x1,
                    y: animate ? y2 : y1)
            .rotationEffect(.degrees(animate ? rotation2 : rotation1))
            .blendMode(.screen)
            .animation(.easeInOut(duration: duration)
                        .repeatForever(autoreverses: true),
                       value: animate)
    }
}
