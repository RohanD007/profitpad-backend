import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SubscriptionState {
  subscribed: boolean;
  subscriptionTier: string | null;
  subscriptionEnd: string | null;
  loading: boolean;
}

/**
 * Reads the current user's subscription status from the check-subscription
 * edge function. Safe to use before Stripe is configured — in that case the
 * function reports everyone as free-tier rather than erroring.
 */
export function useSubscription() {
  const [state, setState] = useState<SubscriptionState>({
    subscribed: false,
    subscriptionTier: null,
    subscriptionEnd: null,
    loading: true,
  });

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (error) throw error;
      setState({
        subscribed: Boolean(data?.subscribed),
        subscriptionTier: data?.subscription_tier ?? null,
        subscriptionEnd: data?.subscription_end ?? null,
        loading: false,
      });
    } catch {
      // Treat any failure as free-tier; never block the app on billing.
      setState({ subscribed: false, subscriptionTier: null, subscriptionEnd: null, loading: false });
    }
  }, []);

  /** Opens Stripe Checkout in a new tab. Returns false if billing is unconfigured. */
  const startCheckout = useCallback(async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout");
      if (error || !data?.url) return false;
      window.open(data.url, "_blank");
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { ...state, refresh, startCheckout };
}
