/**
 * Standalone XURL Automated Email Engine (mirrors support-coffee Brevo + Resend pattern).
 *
 * - Reads all credentials strictly from environment variables (never hardcoded):
 *   BREVO_API_KEY, RESEND_API_KEY, BREVO_SENDER_NAME, BREVO_SENDER_EMAIL,
 *   BREVO_NOREPLY_EMAIL, BREVO_RECEIPT_SENDER_EMAIL, BREVO_SECURITY_EMAIL
 * - Portfolio domain defaults:
 *   Public support: hello@gauravpatil.site
 *   Thank-you sender: no-reply@gauravpatil.site
 *   Receipt sender: receipts@gauravpatil.site
 * - Sends an immediate warm Thank-You email and schedules the detailed
 *   JetBrains Mono Receipt email ~2 minutes later via Brevo `scheduledAt`
 *   (or Resend `scheduled_at` fallback).
 */

import { PLAN_CONFIGS, type PlanType } from "@/lib/plans";

export const XURL_PUBLIC_SUPPORT_EMAIL = "hello@gauravpatil.site";
export const XURL_BRAND_SITE = "https://xurl.eu.cc";
export const XURL_DEFAULT_SENDER_NAME = "XURL · Gaurav Patil";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_FONT_FAMILY =
  "'JetBrains Mono','Cascadia Mono',Consolas,ui-monospace,monospace";
const RECEIPT_DELAY_MS = 2 * 60 * 1000;

export interface SendXurlPurchaseEmailParams {
  toEmail: string;
  recipientName?: string | null;
  planId: PlanType | string;
  source: "razorpay" | "promo_free" | "partial_offer" | string;
  orderId: string;
  paymentId?: string | null;
  baseAmountPaise?: number | null;
  discountAmountPaise?: number | null;
  finalAmountPaise?: number | null;
  currency?: string | null;
  promoCode?: string | null;
  paidAt?: string | number | Date;
  isCopy?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatPlanName(planId: string): string {
  const cfg = PLAN_CONFIGS[planId as PlanType];
  if (cfg?.label) return cfg.label;
  return planId ? `${planId.charAt(0).toUpperCase()}${planId.slice(1)}` : "Plan";
}

function formatMoneyFromPaise(
  amountPaise: number | null | undefined,
  currency: string = "INR",
): string {
  const safePaise = Math.max(0, Number(amountPaise ?? 0) || 0);
  const amount = safePaise / 100;
  try {
    return new Intl.NumberFormat(currency === "USD" ? "en-US" : "en-IN", {
      style: "currency",
      currency: currency || "INR",
      minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency || "INR"} ${amount.toFixed(2)}`;
  }
}

function formatPaidDate(value?: string | number | Date): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toUTCString();
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }) + " IST";
}

/**
 * Gmail-safe, JetBrains Mono XURL Thank-You HTML email.
 */
export function buildXurlThankYouEmailHtml(params: {
  recipientName: string;
  planName: string;
  finalAmountFormatted: string;
  isFreePromo: boolean;
  promoCode?: string | null;
  noReplyEmail?: string;
}): string {
  const name = escapeHtml(params.recipientName || "there");
  const planName = escapeHtml(params.planName);
  const amountText = escapeHtml(params.finalAmountFormatted);
  const promoCode = params.promoCode ? escapeHtml(params.promoCode) : "";
  const noReplyEmail = escapeHtml(
    params.noReplyEmail || "no-reply@gauravpatil.site",
  );

  const summaryHtml = params.isFreePromo
    ? `redeeming <strong style="color:#10150d;font-weight:700;">${promoCode || "your offer"}</strong> to unlock the <strong style="color:#10150d;font-weight:700;">${planName}</strong> plan`
    : `upgrading to the <strong style="color:#10150d;font-weight:700;">${planName}</strong> plan (${amountText})`;

  const receiptHint = promoCode
    ? `Your verified redemption receipt (code <strong>${promoCode}</strong>) will follow in ~2 minutes.`
    : "Your verified payment receipt will arrive in your inbox in ~2 minutes.";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap');</style>
</head>
<body style="margin:0;padding:0;background:#f4f6f0;font-family:${EMAIL_FONT_FAMILY};color:#10150d;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;background:#f4f6f0;padding:28px 14px;border-collapse:collapse;font-family:${EMAIL_FONT_FAMILY};">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;background:#ffffff;border:1px solid rgba(16,21,13,0.12);border-radius:18px;overflow:hidden;border-collapse:separate;">
          <tr>
            <td style="padding:28px 28px 22px;border-bottom:1px solid rgba(16,21,13,0.1);text-align:center;">
              <div style="font-size:11px;font-weight:600;color:#3d6a12;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:8px;">XURL · Plan Activated</div>
              <h1 style="margin:0;font-family:${EMAIL_FONT_FAMILY};font-size:30px;line-height:1.2;font-weight:700;letter-spacing:-0.02em;color:#10150d;">
                Thank you, <span style="color:#3d6a12;">${name}</span>!
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 28px 24px;text-align:left;">
              <p style="margin:0;font-size:13.5px;line-height:1.75;color:#3a4335;">
                Thank you for ${summaryHtml}. Your limits, custom aliases, QR exports, and dashboard tools are now active.
              </p>
              <div style="margin:18px 0 0;border-left:2px solid #3d6a12;background:#f4f6f0;padding:10px 14px;font-size:12px;line-height:1.5;color:#10150d;">
                ${receiptHint}
              </div>
              <div style="margin:22px 0 0;text-align:center;">
                <a href="${XURL_BRAND_SITE}/app" style="display:inline-block;padding:11px 24px;border-radius:999px;background:#10150d;color:#f4f6f0;font-size:13px;font-weight:600;text-decoration:none;">
                  Open Shorten Workbench →
                </a>
              </div>
              <p style="margin:20px 0 0;font-size:12.5px;font-weight:600;color:#10150d;text-align:center;">
                — Gaurav Patil · XURL
              </p>
              <div style="margin:20px 0 0;padding-top:16px;border-top:1px solid rgba(16,21,13,0.1);font-size:10.5px;text-align:center;color:#4b5546;">
                <a href="${XURL_BRAND_SITE}/dashboard" style="color:#10150d;text-decoration:underline;margin:0 6px;">Dashboard</a>
                <a href="${XURL_BRAND_SITE}/api-docs" style="color:#10150d;text-decoration:underline;margin:0 6px;">API Docs</a>
                <a href="${XURL_BRAND_SITE}/terms" style="color:#10150d;text-decoration:underline;margin:0 6px;">Terms</a>
                <a href="${XURL_BRAND_SITE}/privacy" style="color:#10150d;text-decoration:underline;margin:0 6px;">Privacy</a>
              </div>
              <p style="margin:12px 0 0;font-size:9.5px;line-height:1.45;color:#6c7566;text-align:center;">
                Sent from an unmonitored no-reply address (${noReplyEmail}). For help, write to <a href="mailto:${XURL_PUBLIC_SUPPORT_EMAIL}" style="color:#3d6a12;">${XURL_PUBLIC_SUPPORT_EMAIL}</a>.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Compact, one-view, Gmail-safe JetBrains Mono XURL Receipt HTML email.
 */
export function buildXurlReceiptEmailHtml(params: {
  recipientName: string;
  planName: string;
  orderId: string;
  paymentId?: string | null;
  source: string;
  baseAmountPaise?: number | null;
  discountAmountPaise?: number | null;
  finalAmountPaise?: number | null;
  currency?: string | null;
  promoCode?: string | null;
  paidAt?: string | number | Date;
  senderEmail?: string;
  isCopy?: boolean;
}): string {
  const currency = params.currency || "INR";
  const finalPaise = Math.max(0, Number(params.finalAmountPaise ?? 0) || 0);
  const basePaise =
    params.baseAmountPaise !== undefined && params.baseAmountPaise !== null
      ? Math.max(0, Number(params.baseAmountPaise) || 0)
      : finalPaise;
  const discountPaise =
    params.discountAmountPaise !== undefined && params.discountAmountPaise !== null
      ? Math.max(0, Number(params.discountAmountPaise) || 0)
      : Math.max(0, basePaise - finalPaise);

  const isFree = finalPaise === 0;
  const statusBadge = isFree ? "Redeemed" : "Paid";
  const kickerText = params.isCopy
    ? "Receipt Copy · XURL"
    : isFree
      ? "Redemption Receipt · XURL"
      : "Payment Receipt · XURL";
  const amountText = isFree
    ? "Free (100% off)"
    : formatMoneyFromPaise(finalPaise, currency);

  const rows: { label: string; value: string; isTotal?: boolean }[] = [
    { label: "Account", value: params.recipientName || "XURL Member" },
    { label: "Plan", value: `${params.planName} Plan` },
    { label: "Order ID", value: params.orderId || "—" },
  ];

  if (params.paymentId) {
    rows.push({ label: "Payment ID", value: params.paymentId });
  }
  if (params.promoCode) {
    rows.push({ label: "Promo / Offer", value: params.promoCode });
  }
  rows.push({ label: "Date", value: formatPaidDate(params.paidAt) });

  if (discountPaise > 0) {
    rows.push({
      label: "List price",
      value: formatMoneyFromPaise(basePaise, currency),
    });
    rows.push({
      label: "Discount",
      value: `-${formatMoneyFromPaise(discountPaise, currency)}`,
    });
  }

  rows.push({
    label: isFree ? "Total charged" : "Total paid",
    value: formatMoneyFromPaise(finalPaise, currency),
    isTotal: true,
  });

  const rowsHtml = rows
    .map((row) => {
      const borderStyle = row.isTotal
        ? "1px solid #10150d"
        : "1px solid rgba(16,21,13,0.1)";
      const labelColor = row.isTotal ? "#10150d" : "#4b5546";
      const labelWeight = row.isTotal ? "700" : "400";
      const padTop = row.isTotal ? "10px" : "7px";
      return `<tr>
        <td style="padding:${padTop} 0 7px;border-bottom:${borderStyle};font-size:11.5px;color:${labelColor};font-weight:${labelWeight};text-align:left;vertical-align:top;">${escapeHtml(row.label)}</td>
        <td style="padding:${padTop} 0 7px;border-bottom:${borderStyle};font-size:11.5px;color:#10150d;font-weight:${row.isTotal ? "700" : "600"};text-align:right;word-break:break-all;vertical-align:top;">${escapeHtml(row.value)}</td>
      </tr>`;
    })
    .join("");

  const copyNoticeHtml = params.isCopy
    ? `<div style="margin:0 0 12px;padding:7px 10px;border-left:2px solid #3d6a12;background:#f4f6f0;font-size:11px;line-height:1.4;color:#10150d;text-align:left;">Requested copy of your verified XURL receipt.</div>`
    : "";

  const senderAddr = escapeHtml(
    params.senderEmail || "receipts@gauravpatil.site",
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap');</style>
</head>
<body style="margin:0;padding:18px 12px;background:#f4f6f0;font-family:${EMAIL_FONT_FAMILY};color:#10150d;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid rgba(16,21,13,0.12);border-radius:18px;overflow:hidden;border-collapse:separate;font-family:${EMAIL_FONT_FAMILY};">
    <tr>
      <td style="padding:20px 22px 14px;border-bottom:1px solid rgba(16,21,13,0.1);">
        ${copyNoticeHtml}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
          <tr>
            <td style="vertical-align:bottom;text-align:left;">
              <div style="font-size:10.5px;font-weight:600;color:#3d6a12;margin-bottom:2px;">${escapeHtml(kickerText)}</div>
              <div style="font-size:26px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;color:#10150d;">${escapeHtml(amountText)}</div>
              <div style="margin-top:2px;font-size:11.5px;color:#4b5546;">${escapeHtml(params.planName)} Plan</div>
            </td>
            <td style="vertical-align:bottom;text-align:right;">
              <span style="display:inline-block;font-size:10.5px;font-weight:600;color:#3d6a12;border:1px solid rgba(61,106,18,0.3);background:#f4f6f0;padding:4px 10px;border-radius:999px;white-space:nowrap;">${escapeHtml(statusBadge)}</span>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:10px 22px 12px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;font-family:${EMAIL_FONT_FAMILY};">
          ${rowsHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:4px 22px 12px;font-size:10.5px;line-height:1.5;color:#6c7566;text-align:left;">
        Digital cloud subscription provisioned immediately. Need billing help? Reach <a href="mailto:${XURL_PUBLIC_SUPPORT_EMAIL}" style="color:#3d6a12;">${XURL_PUBLIC_SUPPORT_EMAIL}</a>.
      </td>
    </tr>
    <tr>
      <td style="padding:12px 22px 16px;border-top:1px solid rgba(16,21,13,0.1);background:#fafbf7;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:10px;color:#6c7566;">
          <tr>
            <td style="text-align:left;">XURL · ${senderAddr}</td>
            <td style="text-align:right;white-space:nowrap;">
              <a href="${XURL_BRAND_SITE}/terms" style="color:#10150d;text-decoration:underline;">Terms</a> · <a href="${XURL_BRAND_SITE}/privacy" style="color:#10150d;text-decoration:underline;">Privacy</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function resolveThankYouSenderCandidates(): string[] {
  const rawSender = (
    process.env.BREVO_SENDER_EMAIL || "no-reply@gauravpatil.site"
  ).trim();
  const domain = rawSender.includes("@")
    ? rawSender.split("@")[1]
    : "gauravpatil.site";
  return Array.from(
    new Set(
      [
        (process.env.BREVO_NOREPLY_EMAIL || "").trim(),
        domain ? `no-reply@${domain}` : "",
        domain ? `hello@${domain}` : "",
        rawSender,
      ].filter(Boolean),
    ),
  );
}

function resolveReceiptSenderCandidates(): string[] {
  const rawSender = (
    process.env.BREVO_SENDER_EMAIL || "receipts@gauravpatil.site"
  ).trim();
  const domain = rawSender.includes("@")
    ? rawSender.split("@")[1]
    : "gauravpatil.site";
  return Array.from(
    new Set(
      [
        (process.env.BREVO_RECEIPT_SENDER_EMAIL || "").trim(),
        (process.env.BREVO_SECURITY_EMAIL || "").trim(),
        domain ? `receipts@${domain}` : "",
        domain ? `security@${domain}` : "",
        rawSender,
      ].filter(Boolean),
    ),
  );
}

async function dispatchHtmlEmail(options: {
  toEmail: string;
  toName: string;
  subject: string;
  senderCandidates: string[];
  buildHtml: (senderEmail: string) => string;
  scheduledAt?: string;
}): Promise<boolean> {
  const brevoKey = (process.env.BREVO_API_KEY || "").trim();
  const resendKey = (process.env.RESEND_API_KEY || "").trim();
  const senderName = (
    process.env.BREVO_SENDER_NAME || XURL_DEFAULT_SENDER_NAME
  ).trim();

  if ((!brevoKey && !resendKey) || options.senderCandidates.length === 0) {
    return false;
  }

  for (const senderEmail of options.senderCandidates) {
    const htmlContent = options.buildHtml(senderEmail);

    if (brevoKey) {
      try {
        const brevoPayload: Record<string, unknown> = {
          sender: { name: senderName, email: senderEmail },
          to: [{ email: options.toEmail, name: options.toName }],
          replyTo: { email: XURL_PUBLIC_SUPPORT_EMAIL, name: senderName },
          subject: options.subject,
          htmlContent,
        };
        if (options.scheduledAt) {
          brevoPayload.scheduledAt = options.scheduledAt;
        }
        const res = await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "api-key": brevoKey,
          },
          body: JSON.stringify(brevoPayload),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) return true;
        console.warn("[XurlMail:Brevo]", senderEmail, res.status);
      } catch (err) {
        console.warn(
          "[XurlMail:Brevo]",
          senderEmail,
          err instanceof Error ? err.message : "network_error",
        );
      }
    }

    if (resendKey) {
      try {
        const resendPayload: Record<string, unknown> = {
          from: `${senderName} <${senderEmail}>`,
          reply_to: XURL_PUBLIC_SUPPORT_EMAIL,
          to: [options.toEmail],
          subject: options.subject,
          html: htmlContent,
        };
        if (options.scheduledAt) {
          resendPayload.scheduled_at = options.scheduledAt;
        }
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(resendPayload),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) return true;
        console.warn("[XurlMail:Resend]", senderEmail, res.status);
      } catch (err) {
        console.warn(
          "[XurlMail:Resend]",
          senderEmail,
          err instanceof Error ? err.message : "network_error",
        );
      }
    }
  }

  return false;
}

/**
 * Dispatches XURL purchase / promo-redemption emails via Brevo (Resend fallback):
 * - When `isCopy: true`: sends the Receipt immediately.
 * - Otherwise: sends Thank-You immediately and schedules Receipt ~2 minutes later.
 */
export async function sendXurlPurchaseEmails(
  params: SendXurlPurchaseEmailParams,
): Promise<boolean> {
  const toEmail = (params.toEmail || "").trim();
  if (!EMAIL_RE.test(toEmail)) return false;

  const recipientName =
    (params.recipientName || "").trim() || toEmail.split("@")[0] || "Member";
  const planName = formatPlanName(String(params.planId));
  const currency = params.currency || "INR";
  const finalPaise = Math.max(0, Number(params.finalAmountPaise ?? 0) || 0);
  const isFreePromo = finalPaise === 0;
  const amountFormatted = formatMoneyFromPaise(finalPaise, currency);
  const shortRef = (params.paymentId || params.orderId || "")
    .slice(-6)
    .toUpperCase();

  if (params.isCopy) {
    return dispatchHtmlEmail({
      toEmail,
      toName: recipientName,
      subject: `Receipt Copy: ${planName} Plan${shortRef ? ` · #${shortRef}` : ""} — XURL`,
      senderCandidates: resolveReceiptSenderCandidates(),
      buildHtml: (senderEmail) =>
        buildXurlReceiptEmailHtml({
          recipientName,
          planName,
          orderId: params.orderId,
          paymentId: params.paymentId,
          source: params.source,
          baseAmountPaise: params.baseAmountPaise,
          discountAmountPaise: params.discountAmountPaise,
          finalAmountPaise: finalPaise,
          currency,
          promoCode: params.promoCode,
          paidAt: params.paidAt,
          senderEmail,
          isCopy: true,
        }),
    });
  }

  const thankYouSubject = isFreePromo
    ? `Thank you, ${recipientName}! — ${planName} plan unlocked`
    : `Thank you, ${recipientName}! — ${planName} plan (${amountFormatted})`;

  const receiptSubject = isFreePromo
    ? `Receipt: ${planName} Plan Redeemed — XURL`
    : `Receipt: ${planName} Plan (${amountFormatted}) — XURL`;

  const scheduledReceiptAt = new Date(
    Date.now() + RECEIPT_DELAY_MS,
  ).toISOString();

  const thankYouSent = await dispatchHtmlEmail({
    toEmail,
    toName: recipientName,
    subject: thankYouSubject,
    senderCandidates: resolveThankYouSenderCandidates(),
    buildHtml: (noReplyEmail) =>
      buildXurlThankYouEmailHtml({
        recipientName,
        planName,
        finalAmountFormatted: amountFormatted,
        isFreePromo,
        promoCode: params.promoCode,
        noReplyEmail,
      }),
  });

  const receiptScheduled = await dispatchHtmlEmail({
    toEmail,
    toName: recipientName,
    subject: receiptSubject,
    senderCandidates: resolveReceiptSenderCandidates(),
    scheduledAt: scheduledReceiptAt,
    buildHtml: (senderEmail) =>
      buildXurlReceiptEmailHtml({
        recipientName,
        planName,
        orderId: params.orderId,
        paymentId: params.paymentId,
        source: params.source,
        baseAmountPaise: params.baseAmountPaise,
        discountAmountPaise: params.discountAmountPaise,
        finalAmountPaise: finalPaise,
        currency,
        promoCode: params.promoCode,
        paidAt: params.paidAt,
        senderEmail,
        isCopy: false,
      }),
  });

  return thankYouSent || receiptScheduled;
}
