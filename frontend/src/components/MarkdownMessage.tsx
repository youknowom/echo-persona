"use client";

import React from "react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, *italic*, or `code` safely without any HTML injection.
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-[#FFFFFF]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={`${keyPrefix}-i-${idx++}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={`${keyPrefix}-c-${idx++}`}
          className="rounded bg-black/30 px-1 py-0.5 font-mono text-[0.9em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function MarkdownMessage({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Bullet list block (- item or * item)
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      let j = i;
      while (j < lines.length && /^\s*[-*•]\s+/.test(lines[j])) {
        const content = lines[j].replace(/^\s*[-*•]\s+/, "");
        items.push(
          <li key={`ul-${i}-${j}`} className="leading-[1.45]">
            {renderInline(content, `ul-${i}-${j}`)}
          </li>
        );
        j += 1;
      }
      blocks.push(
        <ul key={`ul-block-${i}`} className="my-1.5 list-disc space-y-1 pl-4">
          {items}
        </ul>
      );
      i = j;
      continue;
    }

    // Numbered list block (1. item)
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      let j = i;
      while (j < lines.length && /^\s*\d+[.)]\s+/.test(lines[j])) {
        const content = lines[j].replace(/^\s*\d+[.)]\s+/, "");
        items.push(
          <li key={`ol-${i}-${j}`} className="leading-[1.45]">
            {renderInline(content, `ol-${i}-${j}`)}
          </li>
        );
        j += 1;
      }
      blocks.push(
        <ol key={`ol-block-${i}`} className="my-1.5 list-decimal space-y-1 pl-4">
          {items}
        </ol>
      );
      i = j;
      continue;
    }

    // Blank line spacer
    if (line.trim() === "") {
      blocks.push(<div key={`br-${i}`} className="h-2" />);
      i += 1;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="break-words leading-[1.45]">
        {renderInline(line, `p-${i}`)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-0.5">{blocks}</div>;
}
