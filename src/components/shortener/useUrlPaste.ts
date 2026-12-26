"use client";

import * as React from "react";

export type PasteErrorKind = "image" | "empty" | "blocked";

export interface PasteError {
  kind: PasteErrorKind;
  message: string;
}

const IMAGE_ERROR_MESSAGE = "Images aren't allowed — paste a URL link instead.";
const EMPTY_ERROR_MESSAGE = "Clipboard is empty — copy a link first.";
const BLOCKED_ERROR_MESSAGE = "Clipboard access blocked — press & hold or use Ctrl+V to paste.";

const DATA_IMAGE_RE = /^data:image\//i;
const URL_IN_TEXT_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;

function extractCleanText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const match = trimmed.match(URL_IN_TEXT_RE);
  return match ? match[0] : trimmed;
}

function hasImageFile(items?: DataTransferItemList | null, files?: FileList | null): boolean {
  if (files && files.length > 0) {
    for (let i = 0; i < files.length; i += 1) {
      if (files[i].type.startsWith("image/")) return true;
    }
  }
  if (items && items.length > 0) {
    for (let i = 0; i < items.length; i += 1) {
      if (items[i].kind === "file" && items[i].type.startsWith("image/")) return true;
    }
  }
  return false;
}

export function useUrlPaste({
  onValue,
}: {
  onValue: (value: string) => void;
}) {
  const [pasteError, setPasteError] = React.useState<PasteError | null>(null);
  const [pasted, setPasted] = React.useState(false);
  const [shakeKey, setShakeKey] = React.useState(0);

  const errorTimerRef = React.useRef<number | null>(null);
  const pastedTimerRef = React.useRef<number | null>(null);

  const clearTimers = React.useCallback(() => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    if (pastedTimerRef.current !== null) {
      window.clearTimeout(pastedTimerRef.current);
      pastedTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => clearTimers, [clearTimers]);

  const clearError = React.useCallback(() => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = null;
    }
    setPasteError(null);
  }, []);

  const triggerError = React.useCallback((kind: PasteErrorKind, message: string) => {
    if (errorTimerRef.current !== null) {
      window.clearTimeout(errorTimerRef.current);
    }
    setPasteError({ kind, message });
    setShakeKey((k) => k + 1);
    errorTimerRef.current = window.setTimeout(() => {
      setPasteError(null);
      errorTimerRef.current = null;
    }, 4500);
  }, []);

  const markPasted = React.useCallback(() => {
    clearError();
    if (pastedTimerRef.current !== null) {
      window.clearTimeout(pastedTimerRef.current);
    }
    setPasted(true);
    pastedTimerRef.current = window.setTimeout(() => {
      setPasted(false);
      pastedTimerRef.current = null;
    }, 1500);
  }, [clearError]);

  const handlePasteEvent = React.useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      const data = e.clipboardData;
      if (!data) return;

      const plainText = data.getData("text/plain").trim();
      const imagePresent = hasImageFile(data.items, data.files);

      if (DATA_IMAGE_RE.test(plainText)) {
        e.preventDefault();
        triggerError("image", IMAGE_ERROR_MESSAGE);
        return;
      }

      if (imagePresent && !plainText) {
        e.preventDefault();
        triggerError("image", IMAGE_ERROR_MESSAGE);
        return;
      }

      if (plainText) {
        const cleaned = extractCleanText(plainText);
        if (cleaned && cleaned !== plainText) {
          e.preventDefault();
          onValue(cleaned);
          markPasted();
          return;
        }
        clearError();
      }
    },
    [clearError, markPasted, onValue, triggerError]
  );

  const handleDropEvent = React.useCallback(
    (e: React.DragEvent<HTMLElement>) => {
      const data = e.dataTransfer;
      if (!data) return;

      const imagePresent = hasImageFile(data.items, data.files);
      const plainText = data.getData("text/plain").trim();

      if (imagePresent && !plainText) {
        e.preventDefault();
        triggerError("image", IMAGE_ERROR_MESSAGE);
        return;
      }

      if (DATA_IMAGE_RE.test(plainText)) {
        e.preventDefault();
        triggerError("image", IMAGE_ERROR_MESSAGE);
      }
    },
    [triggerError]
  );

  const handlePasteButtonClick = React.useCallback(async () => {
    clearError();

    if (typeof navigator === "undefined" || !navigator.clipboard) {
      triggerError("blocked", BLOCKED_ERROR_MESSAGE);
      return;
    }

    try {
      // Prefer clipboard.read() when available so we can detect image-only payloads.
      if (typeof navigator.clipboard.read === "function") {
        const items = await navigator.clipboard.read();
        let foundImage = false;
        let foundText = "";

        for (const item of items) {
          const hasImgType = item.types.some((t) => t.startsWith("image/"));
          if (hasImgType) foundImage = true;

          if (!foundText && item.types.includes("text/plain")) {
            const blob = await item.getType("text/plain");
            foundText = (await blob.text()).trim();
          }
        }

        if (foundImage && !foundText) {
          triggerError("image", IMAGE_ERROR_MESSAGE);
          return;
        }

        if (foundText) {
          if (DATA_IMAGE_RE.test(foundText)) {
            triggerError("image", IMAGE_ERROR_MESSAGE);
            return;
          }
          onValue(extractCleanText(foundText));
          markPasted();
          return;
        }

        triggerError("empty", EMPTY_ERROR_MESSAGE);
        return;
      }

      // Fallback for browsers without clipboard.read()
      if (typeof navigator.clipboard.readText === "function") {
        const raw = (await navigator.clipboard.readText()).trim();
        if (!raw) {
          triggerError("empty", EMPTY_ERROR_MESSAGE);
          return;
        }
        if (DATA_IMAGE_RE.test(raw)) {
          triggerError("image", IMAGE_ERROR_MESSAGE);
          return;
        }
        onValue(extractCleanText(raw));
        markPasted();
        return;
      }

      triggerError("blocked", BLOCKED_ERROR_MESSAGE);
    } catch {
      triggerError("blocked", BLOCKED_ERROR_MESSAGE);
    }
  }, [clearError, markPasted, onValue, triggerError]);

  return {
    pasteError,
    pasted,
    shakeKey,
    clearError,
    handlePasteEvent,
    handleDropEvent,
    handlePasteButtonClick,
  };
}
