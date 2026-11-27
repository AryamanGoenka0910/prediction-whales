"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export type Tab = { label: string; code: string };

// Tabbed code block with a copy button; long lines scroll inside the block, never the page
export function Code({ tabs }: { tabs: Tab[] }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  const tab = tabs[i];
  const copy = () => {
    void navigator.clipboard?.writeText(tab.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line/60 pr-1">
        <div className="flex">
          {tabs.map((t, n) => (
            <button
              key={t.label}
              onClick={() => setI(n)}
              className={`px-3 py-2 text-xs font-medium ${n === i ? "text-fg" : "text-dim hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button onClick={copy} aria-label="Copy code" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-dim hover:text-fg">
          {copied ? <Check size={14} className="text-yes" /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="max-h-[420px] overflow-auto p-4 font-mono text-[13px] leading-relaxed">{tab.code}</pre>
    </div>
  );
}
