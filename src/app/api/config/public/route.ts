import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getDynamicConfig, getAllComputedPlanConfigs } from "@/lib/services/dynamic-config";

export const revalidate = 3600;

const getCachedPublicConfig = unstable_cache(
    async () => {
        const [config, computedPlans] = await Promise.all([
            getDynamicConfig(),
            getAllComputedPlanConfigs(),
        ]);
        return { config, computedPlans };
    },
    ["public-dynamic-config"],
    { tags: ["public-config"], revalidate: 3600 }
);

export async function GET() {
    try {
        const payload = await getCachedPublicConfig();
        return NextResponse.json(payload, {
            headers: {
                "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
            },
        });
    } catch {
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
