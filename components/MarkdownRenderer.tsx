'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, BookOpen, X } from 'lucide-react';
import { Citation } from '../types/chat';

interface MarkdownRendererProps {
  content: string;
  citations?: Citation[];
  highlightQuery?: string;
}

export default function MarkdownRenderer({
  content,
  citations = [],
  highlightQuery = '',
}: MarkdownRendererProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);

  const handleCopyCode = (code: string, idx: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1800);
  };

  // Highlight search query and render inline bold + citation pills
  const renderInline = (text: string, keyPrefix: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\])/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const inner = part.slice(2, -2);
        return (
          <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-white">
            {highlightText(inner, highlightQuery)}
          </strong>
        );
      }
      if (part.startsWith('[') && part.endsWith(']')) {
        const label = part.slice(1, -1);
        const matched = citations.find(
          (c) => c.label.toLowerCase() === label.toLowerCase()
        );
        if (matched) {
          return (
            <button
              key={`${keyPrefix}-${idx}`}
              type="button"
              onClick={() => setActiveCitation(matched)}
              className="mx-1 inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-0.5 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/35"
            >
              <BookOpen className="h-3 w-3" />
              {matched.label}
            </button>
          );
        }
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{highlightText(part, highlightQuery)}</React.Fragment>;
    });
  };

  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const split = text.split(new RegExp(`(${escaped})`, 'gi'));
    return split.map((seg, i) =>
      seg.toLowerCase() === query.toLowerCase() ? (
        <mark key={i} className="rounded bg-amber-400/30 px-0.5 text-amber-200">
          {seg}
        </mark>
      ) : (
        seg
      )
    );
  };

  // Split by fenced code blocks ```lang ... ```
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="relative space-y-3 text-sm leading-relaxed text-slate-200">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const lines = block.slice(3, -3).split('\n');
          const lang = lines[0]?.trim() || 'text';
          const code = lines.slice(1).join('\n');
          return (
            <div
              key={bIdx}
              className="overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950"
            >
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-400">
                <span className="font-mono uppercase">{lang}</span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(code, bIdx)}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-slate-300 transition hover:bg-slate-800"
                >
                  {copiedIndex === bIdx ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs text-slate-200">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        // Parse lines for tables, headings, lists, and paragraphs
        const lines = block.split('\n');
        const elements: React.ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];

          // Markdown table detection
          if (
            line.trim().startsWith('|') &&
            i + 1 < lines.length &&
            lines[i + 1].trim().startsWith('|') &&
            lines[i + 1].includes('---')
          ) {
            const headerCells = line
              .split('|')
              .slice(1, -1)
              .map((c) => c.trim());
            i += 2;
            const rows: string[][] = [];
            while (i < lines.length && lines[i].trim().startsWith('|')) {
              rows.push(
                lines[i]
                  .split('|')
                  .slice(1, -1)
                  .map((c) => c.trim())
              );
              i++;
            }
            elements.push(
              <div key={`tbl-${i}`} className="overflow-x-auto rounded-lg border border-slate-700/80">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-800/80 text-slate-200">
                    <tr>
                      {headerCells.map((h, hIdx) => (
                        <th key={hIdx} className="border-b border-slate-700 px-3 py-2 font-semibold">
                          {renderInline(h, `th-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-900/50">
                    {rows.map((r, rIdx) => (
                      <tr key={rIdx}>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-300">
                            {renderInline(cell, `td-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          // Bullet list detection
          if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
            const items: string[] = [];
            while (
              i < lines.length &&
              (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))
            ) {
              items.push(lines[i].trim().slice(2));
              i++;
            }
            elements.push(
              <ul key={`ul-${i}`} className="list-disc space-y-1 pl-5 text-slate-200">
                {items.map((item, idx) => (
                  <li key={idx}>{renderInline(item, `li-${idx}`)}</li>
                ))}
              </ul>
            );
            continue;
          }

          if (line.trim().startsWith('### ')) {
            elements.push(
              <h3 key={`h3-${i}`} className="pt-1 text-base font-semibold text-white">
                {renderInline(line.trim().slice(4), `h3-${i}`)}
              </h3>
            );
            i++;
            continue;
          }

          if (line.trim()) {
            elements.push(
              <p key={`p-${i}`}>{renderInline(line, `p-${i}`)}</p>
            );
          }
          i++;
        }

        return (
          <div key={bIdx} className="space-y-2.5">
            {elements}
          </div>
        );
      })}

      {/* Verifiable Citation Reference Popover */}
      {activeCitation && (
        <div className="mt-3 rounded-xl border border-indigo-500/40 bg-slate-900 p-4 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded bg-indigo-500/20 px-2 py-0.5 text-xs font-semibold text-indigo-300">
                <BookOpen className="h-3 w-3" />
                {activeCitation.label}
              </span>
              <h4 className="mt-1.5 text-sm font-semibold text-white">
                {activeCitation.title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setActiveCitation(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close citation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <blockquote className="mt-2 border-l-2 border-indigo-400 pl-3 text-xs italic text-slate-300">
            “{activeCitation.excerpt}”
          </blockquote>
          <a
            href={activeCitation.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
          >
            View Official Regulatory Document
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}
