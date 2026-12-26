"use client";

import * as React from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export interface UserSpecialOffer {
  id?: string;
  targetEmail?: string;
  title: string;
  description?: string;
  discountType: "percentage" | "flat" | "custom_price";
  discountValue: number;
  plans: string[];
  expiresAt?: number | null;
  usageLimit?: number | null;
  redemptionCount?: number;
  customLinks?: number | null;
  customApiQuota?: number | null;
  isActive?: boolean;
  priority?: number;
}

export function isVipCuratedOffer(offer: UserSpecialOffer): boolean {
  const plans = Array.isArray(offer.plans) ? offer.plans.map((p) => p.toLowerCase()) : [];
  return plans.includes("vip") || offer.discountType === "custom_price";
}

export function findBestOfferForPlan(
  offers: UserSpecialOffer[],
  planKey: string
): UserSpecialOffer | null {
  const lowerPlan = planKey.toLowerCase();
  const matching = offers.filter((o) => {
    const plans = Array.isArray(o.plans) ? o.plans.map((p) => p.toLowerCase()) : [];
    return plans.length === 0 || plans.includes("all") || plans.includes(lowerPlan);
  });
  if (matching.length === 0) return null;
  return matching.sort((a, b) => (b.priority ?? 10) - (a.priority ?? 10))[0];
}

export function formatOfferBadgeText(offer: UserSpecialOffer): string {
  if (offer.discountType === "custom_price") {
    return `₹${offer.discountValue.toLocaleString("en-IN")} Fixed Price`;
  }
  if (offer.discountType === "percentage") {
    return `${offer.discountValue}% Off`;
  }
  return `₹${offer.discountValue.toLocaleString("en-IN")} Off`;
}

export function useUserSpecialOffers() {
  const { user, getIdToken } = useAuth();
  const [offers, setOffers] = React.useState<UserSpecialOffer[]>([]);
  const [loading, setLoading] = React.useState(false);

  const loadOffers = React.useCallback(async () => {
    if (!user) {
      setOffers([]);
      return;
    }
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetchWithTimeout("/api/user/partial-offers", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.offers)) {
        setOffers(data.offers as UserSpecialOffer[]);
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [user, getIdToken]);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadOffers();
    }, 0);
    const onRefresh = () => {
      void loadOffers();
    };
    window.addEventListener("userProfileUpdated", onRefresh);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("userProfileUpdated", onRefresh);
    };
  }, [loadOffers]);

  const vipOffer = React.useMemo(
    () => offers.find((o) => isVipCuratedOffer(o)) ?? null,
    [offers]
  );

  return { offers, vipOffer, loading, refresh: loadOffers };
}
