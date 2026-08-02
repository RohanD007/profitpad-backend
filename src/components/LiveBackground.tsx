// Web port of LiveBackground.swift: a slow gradient wash + drifting blurred
// orbs + a vignette. Exact colors carried over from the SwiftUI source
// (bgTop/bgMid/bgBot + the two mysteryOrb tints) — never touch these hexes,
// see theme.ts's STUDIO comment for why. The third orb (cyan) and the grain
// overlay are additive depth, not a palette change: same brand hues, just
// more of them, plus a film-grain layer (the "Liquid Glass" premium-SaaS
// texture cue) so the wash reads as tactile instead of flat.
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
        className="absolute rounded-full opacity-[0.12] animate-orb-drift-c hidden sm:block"
        style={{
          width: "46vw",
          height: "46vw",
          maxWidth: 520,
          maxHeight: 520,
          background: "#7EE8FA",
          filter: "blur(90px)",
          left: "38%",
          top: "42%",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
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
