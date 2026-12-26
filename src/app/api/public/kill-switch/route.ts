import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getKillSwitchState } from "@/lib/services/kill-switch";

export const revalidate = 300;

const getCachedKillSwitchState = unstable_cache(
    async () => {
        const state = await getKillSwitchState();
        return {
            active: state.active,
            reason: state.reason,
            activatedAt: state.activatedAt,
            updatedAt: state.updatedAt,
        };
    },
    ["public-kill-switch-state"],
    { tags: ["kill-switch"], revalidate: 300 }
);

export async function GET() {
    const payload = await getCachedKillSwitchState();
    return NextResponse.json(payload, {
        headers: {
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
    });
}
