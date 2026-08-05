import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, CreditCard, Globe, LogOut, Megaphone } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS, BRAND } from "@/lib/theme";
import { connectHatchable, disconnectHatchable, hatchableStatus } from "@/lib/hatchable";
import { connectReddit, disconnectReddit, redditStatus, RedditNotConfiguredError } from "@/lib/reddit";
import { startStripeConnectOnboarding, disconnectStripe, stripeConnectStatus } from "@/lib/stripeConnect";

export default function AccountSettings() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mainRef = useRef<HTMLElement>(null);
  const signOutBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".acct-reveal", []);

  const [hatchToken, setHatchToken] = useState("");
  const [hatchConnected, setHatchConnected] = useState(false);
  const [hatchBusy, setHatchBusy] = useState(false);
  const [hatchNote, setHatchNote] = useState<string | null>(null);

  const [redditConnected, setRedditConnected] = useState(false);
  const [redditUsername, setRedditUsername] = useState<string | null>(null);
  const [redditBusy, setRedditBusy] = useState(false);
  const [redditNote, setRedditNote] = useState<string | null>(null);

  const [stripeConnected, setStripeConnected] = useState(false);
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [stripeNote, setStripeNote] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    hatchableStatus(user.id).then((s) => setHatchConnected(s.connected));
    redditStatus(user.id).then((s) => { setRedditConnected(s.connected); setRedditUsername(s.username); });
    stripeConnectStatus(user.id).then((s) => { setStripeConnected(s.connected); setStripeChargesEnabled(s.chargesEnabled); });
  }, [user]);

  useEffect(() => {
    const status = searchParams.get("reddit");
    if (!status) return;
    if (status === "connected") {
      setRedditNote("Connected. The Agent can now draft posts for you to approve.");
      if (user) redditStatus(user.id).then((s) => { setRedditConnected(s.connected); setRedditUsername(s.username); });
    } else if (status === "error") {
      setRedditNote(searchParams.get("reddit_message") || "Couldn't connect Reddit — try again.");
    }
    const next = new URLSearchParams(searchParams);
    next.delete("reddit");
    next.delete("reddit_message");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  useEffect(() => {
    const status = searchParams.get("stripe_connect");
    if (!status) return;
    if (status === "success") {
      setStripeNote("Connected. Set a price on any idea's Build It sheet and real customer payments go straight to your Stripe account.");
      if (user) stripeConnectStatus(user.id).then((s) => { setStripeConnected(s.connected); setStripeChargesEnabled(s.chargesEnabled); });
    } else if (status === "error") {
      // stripe-connect-oauth-callback passes back WHY it failed via ?detail=
      // — surface it instead of a generic message so a real failure (bad
      // secrets, expired nonce, Stripe-side denial) is actually diagnosable
      // from the UI instead of requiring a dive into function logs.
      const detail = searchParams.get("detail");
      const reasons: Record<string, string> = {
        access_denied: "You declined the connection on Stripe's screen.",
        missing_params: "Stripe didn't send back what we needed — try connecting again.",
        not_configured: "Stripe Connect isn't fully set up on Romiia's side yet (missing a secret) — this is on us, not you.",
        invalid_state: "That connection attempt expired or was started twice — try connecting again from a single tab.",
        exchange_failed: "Stripe rejected the connection request — this usually means a Romiia-side config issue (client ID/secret), not something wrong on your end.",
        unknown: "Something unexpected went wrong — try again.",
      };
      setStripeNote(`Couldn't connect Stripe — ${reasons[detail ?? ""] ?? `try again.${detail ? ` (${detail})` : ""}`}`);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("stripe_connect");
    next.delete("detail");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const onConnectHatchable = async () => {
    if (!user) return;
    setHatchBusy(true);
    setHatchNote(null);
    try {
      await connectHatchable(user.id, hatchToken);
      setHatchConnected(true);
      setHatchToken("");
      setHatchNote("Connected. Deploy any idea from its Build It sheet to get a free hatchable.site URL.");
    } catch (err) {
      setHatchNote(err instanceof Error ? err.message : "Couldn't save that token.");
    } finally {
      setHatchBusy(false);
    }
  };

  const onDisconnectHatchable = async () => {
    if (!user) return;
    setHatchBusy(true);
    try {
      await disconnectHatchable(user.id);
      setHatchConnected(false);
      setHatchNote("Disconnected. Ideas you've already deployed stay live on Hatchable.");
    } finally {
      setHatchBusy(false);
    }
  };

  const onConnectReddit = async () => {
    setRedditBusy(true);
    setRedditNote(null);
    try {
      await connectReddit();
    } catch (err) {
      setRedditNote(err instanceof RedditNotConfiguredError ? err.message : err instanceof Error ? err.message : "Couldn't connect Reddit.");
      setRedditBusy(false);
    }
  };

  const onDisconnectReddit = async () => {
    if (!user) return;
    setRedditBusy(true);
    try {
      await disconnectReddit(user.id);
      setRedditConnected(false);
      setRedditUsername(null);
      setRedditNote("Disconnected.");
    } finally {
      setRedditBusy(false);
    }
  };

  const onConnectStripe = async () => {
    setStripeBusy(true);
    setStripeNote(null);
    try {
      await startStripeConnectOnboarding();
    } catch (err) {
      setStripeNote(err instanceof Error ? err.message : "Couldn't connect Stripe.");
      setStripeBusy(false);
    }
  };

  const onDisconnectStripe = async () => {
    setStripeBusy(true);
    try {
      await disconnectStripe();
      setStripeConnected(false);
      setStripeChargesEnabled(false);
      setStripeNote("Disconnected. Any idea's checkout is paused until you reconnect.");
    } catch (err) {
      setStripeNote(err instanceof Error ? err.message : "Couldn't disconnect — try again.");
    } finally {
      setStripeBusy(false);
    }
  };

  const onSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6">
        <button onClick={() => navigate("/app/profile")} className="acct-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={18} />
        </button>
        <span className="acct-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Security</span>
        <h1 className="acct-reveal mb-6 text-[30px] font-semibold tracking-tight">
          <GradientText gradient={GRADIENTS.titleAlt}>Account Settings</GradientText>
        </h1>

        <div className="flex flex-col gap-3">
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <p className="text-[12px] font-semibold text-white/50">Signed in as</p>
            <p className="text-[15px] font-medium text-white">{user?.email}</p>
          </div>
          <div className="acct-reveal relative overflow-hidden rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full opacity-[0.15]" style={{ background: "#43E97B", filter: "blur(36px)" }} />
            <p className="relative text-[13px] font-medium leading-relaxed text-white/70">
              Your ideas are end-to-end encrypted with a key derived from your password — the same encryption the iOS app uses, so nobody but you can read them, including Romiia.
            </p>
          </div>

          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="mb-2.5 flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #7EE8FA, #7E70B4)" }}>
                <Globe size={14} />
              </div>
              <p className="text-[14px] font-semibold text-white">Free domain (Hatchable)</p>
            </div>
            <p className="mb-3 text-[12.5px] font-medium leading-relaxed text-white/55">
              Connect your own free Hatchable account once to deploy any generated idea to a real hatchable.site URL, right from its Build It sheet. Your token is stored on your account only — nobody else can see it.
            </p>

            {hatchConnected ? (
              <div className="flex flex-col gap-2">
                <p className="text-[12.5px] font-semibold" style={{ color: BRAND.green }}>Connected</p>
                <button
                  onClick={onDisconnectHatchable}
                  disabled={hatchBusy}
                  className="self-start rounded-full bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white/80 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <input
                  type="password"
                  value={hatchToken}
                  onChange={(e) => setHatchToken(e.target.value)}
                  placeholder="Paste your Hatchable API token"
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/35"
                  style={{ border: "1px solid rgba(255,255,255,0.12)" }}
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={onConnectHatchable}
                    disabled={hatchBusy || !hatchToken.trim()}
                    className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-40"
                    style={{ background: GRADIENTS.primaryButton }}
                  >
                    {hatchBusy ? "Connecting…" : "Connect"}
                  </button>
                  <a
                    href="https://hatchable.com/console/settings/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] font-medium text-white/50 underline"
                  >
                    Get a free token
                  </a>
                </div>
              </div>
            )}
            {hatchNote && <p className="mt-2.5 text-[12px] font-medium text-white/60">{hatchNote}</p>}
          </div>

          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="mb-2.5 flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #635BFF, #43E97B)" }}>
                <CreditCard size={14} />
              </div>
              <p className="text-[14px] font-semibold text-white">Payments (Stripe)</p>
            </div>
            <p className="mb-3 text-[12.5px] font-medium leading-relaxed text-white/55">
              Connect your own Stripe account so real customers can actually pay for what your generated apps sell — money goes straight to YOUR account, Romiia never touches it. Set a price on any idea from its Build It sheet once this is connected.
            </p>

            {stripeConnected ? (
              <div className="flex flex-col gap-2">
                <p className="text-[12.5px] font-semibold" style={{ color: stripeChargesEnabled ? BRAND.green : "#F5A623" }}>
                  {stripeChargesEnabled ? "Connected — ready to accept payments" : "Connected — finish setup in Stripe to accept payments"}
                </p>
                <button
                  onClick={onDisconnectStripe}
                  disabled={stripeBusy}
                  className="self-start rounded-full bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white/80 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={onConnectStripe}
                disabled={stripeBusy}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-40"
                style={{ background: GRADIENTS.primaryButton }}
              >
                {stripeBusy ? "Redirecting…" : "Connect Stripe"}
              </button>
            )}
            {stripeNote && <p className="mt-2.5 text-[12px] font-medium text-white/60">{stripeNote}</p>}
          </div>

          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="mb-2.5 flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #FF8A65, #A585A0)" }}>
                <Megaphone size={14} />
              </div>
              <p className="text-[14px] font-semibold text-white">Reddit</p>
            </div>
            <p className="mb-3 text-[12.5px] font-medium leading-relaxed text-white/55">
              Connect your own Reddit account so the Agent can draft a post where your users actually are. Nothing
              ever posts without you approving it first, one tap, every time.
            </p>

            {redditConnected ? (
              <div className="flex flex-col gap-2">
                <p className="text-[12.5px] font-semibold" style={{ color: BRAND.green }}>
                  Connected{redditUsername ? ` as u/${redditUsername}` : ""}
                </p>
                <button
                  onClick={onDisconnectReddit}
                  disabled={redditBusy}
                  className="self-start rounded-full bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white/80 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={onConnectReddit}
                disabled={redditBusy}
                className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-40"
                style={{ background: GRADIENTS.primaryButton }}
              >
                {redditBusy ? "Redirecting…" : "Connect Reddit"}
              </button>
            )}
            {redditNote && <p className="mt-2.5 text-[12px] font-medium text-white/60">{redditNote}</p>}
          </div>

          <button
            ref={signOutBounce.ref}
            onClick={() => { signOutBounce.onTap(); onSignOut(); }}
            className="acct-reveal mt-2 flex h-[54px] items-center justify-center gap-2 rounded-full bg-white/10 text-[15px] font-semibold text-white"
            style={{ border: "1px solid rgba(255,255,255,0.10)" }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </main>
    </AppShell>
  );
}
