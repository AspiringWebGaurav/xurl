import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getDynamicConfig, saveDynamicConfig } from "@/lib/services/dynamic-config";
import { verifyAdminRequest } from "@/lib/admin-access";
import { handleAdminError } from "@/lib/admin/api-error";
import { logAdminAction } from "@/services/admin-logs";

export async function GET(req: NextRequest) {
    try {
        const admin = await verifyAdminRequest(req);
        if (!admin.ok) {
            return NextResponse.json({ error: admin.message || "Unauthorized" }, { status: admin.status || 401 });
        }

        const config = await getDynamicConfig();
        return NextResponse.json({ config });
    } catch (e) {
        return handleAdminError(e, "Failed to load dynamic configuration", {
            route: "/api/admin/config",
            action: "GET",
        });
    }
}

export async function POST(req: NextRequest) {
    try {
        const admin = await verifyAdminRequest(req);
        if (!admin.ok) {
            return NextResponse.json({ error: admin.message || "Unauthorized" }, { status: admin.status || 401 });
        }

        const body = await req.json();
        const newConfig = body.config;
        if (!newConfig || typeof newConfig !== "object") {
            return NextResponse.json(
                { success: false, code: "VALIDATION_ERROR", message: "Config payload is required.", error: "Config payload is required." },
                { status: 400 }
            );
        }

        await saveDynamicConfig(newConfig);
        revalidateTag("public-config", { expire: 0 });

        // Audit Logging to central admin_logs
        await logAdminAction(
            admin.email || "admin",
            "OTHER",
            "Updated dynamic plan and offer configurations"
        );

        return NextResponse.json({ success: true });
    } catch (e) {
        return handleAdminError(e, "Failed to save dynamic configuration", {
            route: "/api/admin/config",
            action: "POST",
        });
    }
}
