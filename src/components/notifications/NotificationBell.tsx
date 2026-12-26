"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Gift,
  Info,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/components/providers/AuthProvider";

interface NotificationItem {
  id: string;
  userId?: string;
  title?: string;
  message?: string;
  type?: string;
  read?: boolean;
  href?: string;
  createdAt?: number;
}

function formatRelativeTime(ts?: number): string {
  if (!ts) return "Just now";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString();
}

function NotificationIcon({ type }: { type?: string }) {
  const lower = (type || "").toLowerCase();
  if (lower.includes("offer") || lower.includes("gift") || lower.includes("vip")) {
    return <Gift className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />;
  }
  if (lower.includes("warn") || lower.includes("ban") || lower.includes("expire")) {
    return <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />;
  }
  if (lower.includes("plan") || lower.includes("upgrade") || lower.includes("grant")) {
    return <Sparkles className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />;
  }
  if (lower.includes("security") || lower.includes("api")) {
    return <ShieldCheck className="w-4 h-4 text-[var(--ovs-accent)]" aria-hidden="true" />;
  }
  return <Info className="w-4 h-4 text-[var(--ovs-ink2)]" aria-hidden="true" />;
}

export function NotificationBell() {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [markingAll, setMarkingAll] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!user) {
      queueMicrotask(() => setItems([]));
      return;
    }

    let unsub: (() => void) | null = null;
    try {
      const q = query(
        collection(db, "notifications"),
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc"),
        limit(20)
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const next = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<NotificationItem, "id">),
          }));
          setItems(next);
        },
        () => {
          // Graceful fallback if composite index is missing or permission denied
          try {
            const fallbackQ = query(
              collection(db, "notifications"),
              where("userId", "==", user.uid),
              limit(20)
            );
            unsub = onSnapshot(
              fallbackQ,
              (snap) => {
                const next = snap.docs
                  .map((d) => ({
                    id: d.id,
                    ...(d.data() as Omit<NotificationItem, "id">),
                  }))
                  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
                setItems(next);
              },
              () => setItems([])
            );
          } catch {
            setItems([]);
          }
        }
      );
    } catch {
      queueMicrotask(() => setItems([]));
    }

    return () => {
      if (unsub) unsub();
    };
  }, [user]);

  React.useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const unreadCount = items.filter((n) => !n.read).length;

  const markAsRead = async (id: string) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
    try {
      await updateDoc(doc(db, "notifications", id), { read: true });
    } catch {
      // Ignore transient write errors
    }
  };

  const markAllRead = async () => {
    const unread = items.filter((n) => !n.read);
    if (!unread.length || markingAll) return;
    setMarkingAll(true);
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, "notifications", n.id), { read: true });
      });
      await batch.commit();
    } catch {
      // Ignore transient write errors
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative w-9 h-9 rounded-full inline-flex items-center justify-center border border-[var(--ovs-line)] text-[var(--ovs-ink)] hover:bg-[var(--ovs-ink)]/5 transition-colors cursor-pointer shrink-0"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[var(--ovs-accent)] text-[var(--ovs-paper)] text-[10px] font-bold flex items-center justify-center leading-none tabular-nums shadow-xs">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            aria-label="Notifications inbox"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="fixed left-3 right-3 top-[max(72px,calc(env(safe-area-inset-top)+66px+var(--xurl-offer-bar-h,0px)))] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[360px] rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)]/96 backdrop-blur-xl shadow-[0_24px_60px_-20px_rgba(10,20,8,0.38)] overflow-hidden z-[65]"
          >
            <div className="px-4 py-3 border-b border-[var(--ovs-line)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-[13.5px] font-semibold text-[var(--ovs-ink)]">Notifications</h3>
                {unreadCount > 0 ? (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[var(--ovs-accent)]/12 text-[var(--ovs-accent)] tabular-nums">
                    {unreadCount} new
                  </span>
                ) : null}
              </div>
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  disabled={markingAll}
                  className="text-[11.5px] font-medium text-[var(--ovs-accent)] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mark all read</span>
                </button>
              ) : null}
            </div>

            <div className="max-h-[340px] overflow-y-auto divide-y divide-[var(--ovs-line)]">
              {items.length === 0 ? (
                <div className="py-10 px-6 text-center space-y-1.5">
                  <Bell className="w-6 h-6 mx-auto text-[var(--ovs-ink2)] opacity-50" aria-hidden="true" />
                  <p className="text-[13px] font-medium text-[var(--ovs-ink)]">All caught up</p>
                  <p className="text-[11.5px] text-[var(--ovs-ink2)]">
                    Plan updates, offers, and account alerts appear here.
                  </p>
                </div>
              ) : (
                items.map((n) => {
                  const content = (
                    <div
                      className={`px-4 py-3 flex items-start gap-3 transition-colors hover:bg-[var(--ovs-ink)]/4 ${
                        !n.read ? "bg-[var(--ovs-accent)]/5" : ""
                      }`}
                    >
                      <span className="w-8 h-8 rounded-xl border border-[var(--ovs-line)] bg-[var(--ovs-paper)] flex items-center justify-center shrink-0 mt-0.5">
                        <NotificationIcon type={n.type} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[12.5px] font-semibold text-[var(--ovs-ink)] leading-snug">
                            {n.title || "Notification"}
                          </p>
                          {!n.read ? (
                            <span
                              className="w-2 h-2 rounded-full bg-[var(--ovs-accent)] shrink-0 mt-1"
                              aria-label="Unread"
                            />
                          ) : null}
                        </div>
                        {n.message ? (
                          <p className="text-[11.5px] text-[var(--ovs-ink2)] leading-relaxed line-clamp-2">
                            {n.message}
                          </p>
                        ) : null}
                        <p className="text-[10.5px] text-[var(--ovs-ink2)] opacity-75 pt-0.5">
                          {formatRelativeTime(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  );

                  return n.href ? (
                    <Link
                      key={n.id}
                      href={n.href}
                      onClick={() => {
                        if (!n.read) void markAsRead(n.id);
                        setOpen(false);
                      }}
                      className="block"
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (!n.read) void markAsRead(n.id);
                      }}
                      className="block w-full text-left cursor-pointer"
                    >
                      {content}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
