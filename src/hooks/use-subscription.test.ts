import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";

// Mock the Supabase client before importing the hook.
const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } },
}));

import { useSubscription } from "./use-subscription";

describe("useSubscription", () => {
  beforeEach(() => {
    invoke.mockReset();
    // jsdom doesn't implement window.open
    vi.stubGlobal("open", vi.fn());
  });

  it("reflects an active subscription", async () => {
    invoke.mockResolvedValue({
      data: { subscribed: true, subscription_tier: "Pro", subscription_end: "2030-01-01" },
      error: null,
    });

    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.subscribed).toBe(true);
    expect(result.current.subscriptionTier).toBe("Pro");
  });

  it("degrades to free tier when the call fails", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("boom") });

    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.subscribed).toBe(false);
  });

  it("startCheckout returns false when no URL is returned (billing not configured)", async () => {
    invoke.mockResolvedValue({ data: { subscribed: false }, error: null });
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.loading).toBe(false));

    invoke.mockResolvedValueOnce({ data: {}, error: null });
    let ok = true;
    await act(async () => {
      ok = await result.current.startCheckout();
    });
    expect(ok).toBe(false);
  });

  it("startCheckout opens the Stripe URL when present", async () => {
    invoke.mockResolvedValue({ data: { subscribed: false }, error: null });
    const { result } = renderHook(() => useSubscription());
    await waitFor(() => expect(result.current.loading).toBe(false));

    invoke.mockResolvedValueOnce({ data: { url: "https://checkout.stripe.com/abc" }, error: null });
    let ok = false;
    await act(async () => {
      ok = await result.current.startCheckout();
    });
    expect(ok).toBe(true);
    expect(window.open).toHaveBeenCalledWith("https://checkout.stripe.com/abc", "_blank");
  });
});
