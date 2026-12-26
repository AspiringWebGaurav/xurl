"use client";

import { fetchWithTimeout } from "@/lib/utils/fetchWithTimeout";

export async function adminFetch<T = Record<string, unknown>>(
  url: string,
  getIdToken: () => Promise<string | null>,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T; error?: string }> {
  const token = await getIdToken();
  if (!token) {
    return {
      ok: false,
      status: 401,
      data: {} as T,
      error: "Authentication required. Please sign in again.",
    };
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const res = await fetchWithTimeout(url, {
      ...options,
      headers,
      cache: "no-store",
    });

    const data = (await res.json().catch(() => ({}))) as T & {
      message?: string;
      error?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data,
        error: data?.message || data?.error || `Request failed (${res.status})`,
      };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
    return {
      ok: false,
      status: 0,
      data: {} as T,
      error: isTimeout
        ? "Request timed out. Please try again."
        : err instanceof Error
          ? err.message
          : "Network error. Please check your connection.",
    };
  }
}

export function formatDateTime(ts?: number | null): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function formatDateShort(ts?: number | null): string {
  if (!ts) return "—";
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export const ADMIN_CARD =
  "rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-4 sm:p-6 shadow-[0_12px_36px_-24px_rgba(10,20,8,0.2)]";

export const ADMIN_INPUT =
  "h-11 sm:h-10 w-full rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 px-3.5 text-base sm:text-sm text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ovs-accent)]/40 transition-shadow";

export const ADMIN_TEXTAREA =
  "w-full rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)]/70 px-3.5 py-2.5 text-base sm:text-sm text-[var(--ovs-ink)] placeholder:text-[var(--ovs-ink2)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--ovs-accent)]/40 transition-shadow";

export const ADMIN_BTN_PRIMARY =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full bg-[var(--ovs-ink)] px-5 text-xs font-semibold text-[var(--ovs-paper)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer";

export const ADMIN_BTN_ACCENT =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full bg-[var(--ovs-accent)] px-5 text-xs font-semibold text-[#10150d] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity cursor-pointer";

export const ADMIN_BTN_SECONDARY =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full border border-[var(--ovs-line)] bg-[var(--ovs-card)] px-4 text-xs font-semibold text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer";

export const ADMIN_BTN_DANGER =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-2 rounded-full bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer";
