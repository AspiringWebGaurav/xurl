import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-access";
import { adminDb } from "@/lib/firebase/admin";
import { getActiveOffers, getDynamicConfig } from "@/lib/services/dynamic-config";
import { ALL_PLAN_ORDER } from "@/lib/plans";

async function safeCount(
  query: FirebaseFirestore.Query
): Promise<number> {
  try {
    const snap = await query.count().get();
    return Number(snap.data().count || 0);
  } catch {
    try {
      const fallback = await query.select().limit(100).get();
      return fallback.size;
    } catch {
      return 0;
    }
  }
}

export async function GET(request: NextRequest) {
  const admin = await verifyAdminRequest(request);
  if (!admin.ok) {
    return NextResponse.json({ message: admin.message }, { status: admin.status });
  }

  const [
    customPricingPending,
    banAppealsPending,
    dataRequestsPending,
    grantPlanPending,
    systemBansCount,
    partialOffersActive,
    promoCodesActive,
    linksActive,
    purchasesTotal,
    dynamicConfig,
    activeOffers,
  ] = await Promise.all([
    safeCount(
      adminDb.collection("custom_pricing_requests").where("status", "==", "pending")
    ),
    safeCount(
      adminDb.collection("ban_appeals").where("status", "==", "pending")
    ),
    safeCount(
      adminDb.collection("deletion_requests").where("status", "==", "pending")
    ),
    safeCount(
      adminDb.collection("pending_grants").where("status", "==", "pending")
    ),
    safeCount(
      adminDb
        .collection("users")
        .where("banStatus", "==", "banned")
        .where("bannedBy", "==", "system")
    ),
    safeCount(
      adminDb.collection("partial_offers").where("status", "==", "active")
    ),
    safeCount(
      adminDb.collection("promo_codes").where("isActive", "==", true)
    ),
    safeCount(adminDb.collection("links").where("isActive", "==", true)),
    safeCount(adminDb.collection("transactions")),
    getDynamicConfig().catch(() => null),
    getActiveOffers().catch(() => []),
  ]);

  const activeCustomPlansCount = Array.isArray(dynamicConfig?.customPlans)
    ? dynamicConfig.customPlans.filter((p) => p.isActive !== false).length
    : 0;
  const plansCount =
    Math.max(ALL_PLAN_ORDER.length, Object.keys(dynamicConfig?.plans || {}).length) +
    activeCustomPlansCount;
  const offersActive = Array.isArray(activeOffers) ? activeOffers.length : 0;

  const totalActionablePending =
    customPricingPending +
    banAppealsPending +
    dataRequestsPending +
    grantPlanPending;

  return NextResponse.json(
    {
      counts: {
        "/admin": totalActionablePending,
        "/admin/plans": plansCount,
        "/admin/offers": offersActive,
        "/admin/partial-offers": partialOffersActive,
        "/admin/custom-pricing": customPricingPending,
        "/admin/promo-codes": promoCodesActive,
        "/admin/grant-plan": grantPlanPending,
        "/admin/bans": banAppealsPending,
        "/admin/system-bans": systemBansCount,
        "/admin/links": linksActive,
        "/admin/data-requests": dataRequestsPending,
        "/admin/purchase-history": purchasesTotal,
      },
      customPricingPending,
      totalActionablePending,
      fetchedAt: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}
