"use client";

import * as React from "react";
import QRCode from "react-qr-code";
import { Download, X, Copy, Check } from "lucide-react";
import { toast } from "sonner";

export function QrModal({
  open,
  onClose,
  url,
  slug,
}: {
  open: boolean;
  onClose: () => void;
  url: string;
  slug: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const svgRef = React.useRef<HTMLDivElement>(null);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Short URL copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy URL");
    }
  };

  const handleDownload = () => {
    const svg = svgRef.current?.querySelector("svg");
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement("canvas");
    const size = 512;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 32, 32, size - 64, size - 64);
      const a = document.createElement("a");
      a.download = `xurl-${slug}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgData)))}`;
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`QR code for ${slug}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm max-h-[90dvh] overflow-y-auto overscroll-contain rounded-3xl border border-[var(--ovs-line)] bg-[var(--ovs-card)] p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[var(--ovs-ink2)]">QR Code</p>
            <h3 className="text-lg font-semibold tracking-tight">/{slug}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="w-9 h-9 rounded-full border border-[var(--ovs-line)] inline-flex items-center justify-center cursor-pointer hover:bg-[var(--ovs-ink)]/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={svgRef} className="bg-white rounded-2xl p-4 sm:p-6 flex items-center justify-center border border-black/5">
          <QRCode
            value={url}
            size={200}
            level="M"
            fgColor="#0e1a10"
            bgColor="#ffffff"
            className="w-full max-w-[200px] h-auto"
          />
        </div>

        <p className="text-xs font-mono text-center text-[var(--ovs-ink2)] truncate">{url}</p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="h-11 rounded-full border border-[var(--ovs-line)] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--ovs-ink)]/5"
          >
            {copied ? <Check className="w-4 h-4 text-[var(--ovs-accent)]" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy link"}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="h-11 rounded-full bg-[var(--ovs-ink)] text-[var(--ovs-paper)] text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
          >
            <Download className="w-4 h-4" />
            PNG
          </button>
        </div>
      </div>
    </div>
  );
}
