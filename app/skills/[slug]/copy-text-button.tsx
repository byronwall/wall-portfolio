"use client";

import { useState } from "react";

export function CopyTextButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  // Both labels share one cell, so the button keeps its width when the label changes.
  return (
    <button type="button" onClick={copy} data-copied={copied || undefined}>
      <span aria-hidden={copied}>{label}</span>
      <span aria-hidden={!copied}>Copied</span>
    </button>
  );
}
