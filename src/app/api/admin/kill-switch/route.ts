import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { verifyAdminRequest } from "@/lib/admin-access";
import { handleAdminError } from "@/lib/admin/api-error";
import { getKillSwitchState, setKillSwitchState } from "@/lib/services/kill-switch";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const state = await getKillSwitchState();
        return NextResponse.json({ success: true, state });
    } catch (err) {
        return handleAdminError(err, "Failed to load kill switch state", {
            route: "/api/admin/kill-switch",
            action: "GET",
        });
    }
}

export async function POST(request: NextRequest) {
    const admin = await verifyAdminRequest(request);
    if (!admin.ok) {
        return NextResponse.json({ message: admin.message }, { status: admin.status });
    }

    try {
        const body = await request.json();
        const active = Boolean(body.active);
        const reason = typeof body.reason === "string" ? body.reason : undefined;

        const updatedState = await setKillSwitchState(active, admin.email || "admin", reason);
        revalidateTag("kill-switch", { expire: 0 });

        return NextResponse.json({
            success: true,
            message: active
                ? "Emergency Kill Switch ENGAGED. Public services paused."
                : "Emergency Kill Switch DISENGAGED. System operations restored.",
            state: updatedState,
        });
    } catch (err) {
        return NextResponse.json(
            { success: false, message: "Failed to update kill switch state", error: String(err) },
            { status: 500 }
        );
    }
}
