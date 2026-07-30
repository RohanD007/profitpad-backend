// Web port of LiveBackground.swift: a slow gradient wash + two drifting
// blurred orbs + a vignette. Exact colors carried over from the SwiftUI
// source (bgTop/bgMid/bgBot + the two mysteryOrb tints).
export function LiveBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#06010D]">
      <div
        className="absolute inset-0"
        style={{
          background: "linear-gradient(135deg, #06010D 0%, #0E001F 55%, #010309 100%)",
        }}
      />
      <div
        className="absolute rounded-full opacity-[0.26] animate-orb-drift-a"
        style={{
          width: "85vw",
          height: "85vw",
          maxWidth: 900,
          maxHeight: 900,
          background: "#7E70B4",
          filter: "blur(70px)",
          left: "10%",
          top: "10%",
        }}
      />
      <div
        className="absolute rounded-full opacity-20 animate-orb-drift-b"
        style={{
          width: "72vw",
          height: "72vw",
          maxWidth: 760,
          maxHeight: 760,
          background: "#A585A0",
          filter: "blur(75px)",
          right: "8%",
          bottom: "5%",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.18) 60%, rgba(0,0,0,0.46) 100%)",
        }}
      />
      <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent, rgba(0,0,0,0.35))" }} />
    </div>
  );
}
