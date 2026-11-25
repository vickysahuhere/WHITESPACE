import React, { useState } from 'react';
import { Check, Copy, FilePlus2 } from 'lucide-react';

interface FormattedMessageProps {
  content: string;
  onInsertCodeToDoc?: (code: string, lang: string) => void;
}

function renderInlineSegments(text: string): React.ReactNode[] {
  // Parse **bold**, *italic*, `code`, and [label](url) cleanly without HTML injection
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#FFFFFF]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#E4E4E7]">
          {part.slice(1, -1)}
        </em>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#16161B] border border-[#2D2D36] font-mono text-[12px] text-[#FF8C61]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      const safeHref = /^https?:\/\//i.test(href) ? href : '#';
      return (
        <a
          key={idx}
          href={safeHref}
          target="_blank"
          rel="noreferrer"
          className="underline decoration-[#FF5A1F]/70 hover:decoration-[#FF5A1F] text-[#FFFFFF] hover:text-[#FF7847] transition-colors"
        >
          {label}
        </a>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const FormattedMessage: React.FC<FormattedMessageProps> = ({ content, onInsertCodeToDoc }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lines = (content || '').split('\n');
  const elements: React.ReactNode[] = [];

  let inCodeBlock = false;
  let codeLang = '';
  let codeBuffer: string[] = [];
  let inTable = false;
  let tableRows: string[][] = [];

  const flushTable = (keySeed: number) => {
    if (tableRows.length === 0) return;
    const [headerRow, ...bodyRows] = tableRows;
    elements.push(
      <div key={`tbl-${keySeed}`} className="my-2.5 overflow-x-auto rounded-xl border border-[#2D2D36] bg-[#0A0A0D]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#141418] border-b border-[#2D2D36]">
              {headerRow.map((cell, cIdx) => (
                <th key={cIdx} className="px-3 py-2 font-bold text-[#FF7847] border-r border-[#222229] last:border-r-0">
                  {renderInlineSegments(cell.trim())}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bodyRows.map((row, rIdx) => (
              <tr key={rIdx} className="border-b border-[#1A1A20] last:border-b-0 hover:bg-[#141419]">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-1.5 text-[#D4D4DD] border-r border-[#1A1A20] last:border-r-0">
                    {renderInlineSegments(cell.trim())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableRows = [];
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code blocks
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        const codeStr = codeBuffer.join('\n');
        const blockId = `code-${i}-${elements.length}`;
        elements.push(
          <div key={blockId} className="my-2.5 rounded-xl border border-[#2D2D36] bg-[#050507] overflow-hidden shadow-xs">
            <div className="flex items-center justify-between px-3 py-1.5 bg-[#121216] border-b border-[#222229] text-[11px] font-mono">
              <span className="font-bold text-[#FF5A1F] uppercase tracking-wider">
                {codeLang || 'CODE'}
              </span>
              <div className="flex items-center gap-2">
                {onInsertCodeToDoc && (
                  <button
                    type="button"
                    onClick={() => onInsertCodeToDoc(codeStr, codeLang || 'txt')}
                    className="flex items-center gap-1 text-[#8A8A98] hover:text-[#FFFFFF] transition-colors"
                    title="Create new document from this code block"
                  >
                    <FilePlus2 size={11} />
                    <span>SAVE AS DOC</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(codeStr);
                    setCopiedId(blockId);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="flex items-center gap-1 text-[#8A8A98] hover:text-[#FFFFFF] transition-colors"
                >
                  {copiedId === blockId ? <Check size={11} className="text-[#FF5A1F]" /> : <Copy size={11} />}
                  <span>{copiedId === blockId ? 'COPIED' : 'COPY'}</span>
                </button>
              </div>
            </div>
            <pre className="p-3 text-xs font-mono text-[#E4E4E7] overflow-x-auto whitespace-pre leading-relaxed custom-scrollbar select-text">
              {codeStr}
            </pre>
          </div>
        );
        codeBuffer = [];
        codeLang = '';
        inCodeBlock = false;
      } else {
        flushTable(i);
        inCodeBlock = true;
        codeLang = line.trim().replace(/^```/, '').trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBuffer.push(line);
      continue;
    }

    // Tables
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
      const cells = line.split('|').slice(1, -1);
      if (cells.some(c => /^:?-+:?$/.test(c.trim()))) {
        continue;
      }
      inTable = true;
      tableRows.push(cells);
      continue;
    } else if (inTable) {
      flushTable(i);
    }

    const trimmed = line.trim();

    if (!trimmed) {
      elements.push(<div key={`sp-${i}`} className="h-2" />);
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      elements.push(<hr key={`hr-${i}`} className="my-2.5 border-[#222229]" />);
      continue;
    }

    if (line.startsWith('#### ')) {
      elements.push(
        <h4 key={`h4-${i}`} className="text-xs font-display font-bold text-[#FFFFFF] mt-3 mb-1 uppercase tracking-wider">
          {renderInlineSegments(line.slice(5))}
        </h4>
      );
      continue;
    }
    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-sm font-display font-bold text-[#FFFFFF] mt-3.5 mb-1 pb-1 border-b border-[#222229]">
          {renderInlineSegments(line.slice(4))}
        </h3>
      );
      continue;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="text-base font-display font-bold text-[#FFFFFF] mt-4 mb-1.5 pb-1 border-b border-[#2D2D36]">
          {renderInlineSegments(line.slice(3))}
        </h2>
      );
      continue;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h1 key={`h1-${i}`} className="text-lg font-display font-extrabold text-[#FFFFFF] mt-4 mb-2 pb-1.5 border-b border-[#2D2D36]">
          {renderInlineSegments(line.slice(2))}
        </h1>
      );
      continue;
    }

    if (trimmed.startsWith('> ')) {
      elements.push(
        <blockquote key={`bq-${i}`} className="my-1.5 pl-3 border-l-2 border-[#FF5A1F] bg-[#141418] py-1.5 pr-2 rounded-r-lg text-xs text-[#D4D4DD]">
          {renderInlineSegments(trimmed.slice(2))}
        </blockquote>
      );
      continue;
    }

    if (trimmed.startsWith('- [ ] ') || trimmed.startsWith('- [x] ') || trimmed.startsWith('- [X] ')) {
      const checked = trimmed[3].toLowerCase() === 'x';
      elements.push(
        <div key={`chk-${i}`} className="flex items-start gap-2 py-0.5 text-sm leading-relaxed">
          <span className={`mt-1 w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
            checked ? 'bg-[#FF5A1F] border-[#FF7847] text-[#FFFFFF]' : 'bg-[#121216] border-[#3A3A46]'
          }`}>
            {checked && <Check size={10} strokeWidth={3} />}
          </span>
          <span className={checked ? 'line-through text-[#8A8A98]' : 'text-[#E4E4E7]'}>
            {renderInlineSegments(trimmed.slice(6))}
          </span>
        </div>
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={`ul-${i}`} className="flex items-start gap-2 py-0.5 pl-1 text-sm leading-relaxed text-[#E4E4E7]">
          <span className="text-[#FF5A1F] font-bold mt-0.5 shrink-0">•</span>
          <span className="flex-1">{renderInlineSegments(trimmed.slice(2))}</span>
        </div>
      );
      continue;
    }

    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      elements.push(
        <div key={`ol-${i}`} className="flex items-start gap-2 py-0.5 pl-1 text-sm leading-relaxed text-[#E4E4E7]">
          <span className="font-mono text-xs font-bold text-[#FF7847] mt-0.5 shrink-0">{numMatch[1]}.</span>
          <span className="flex-1">{renderInlineSegments(numMatch[2])}</span>
        </div>
      );
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-sm leading-relaxed text-[#E4E4E7] my-1 select-text">
        {renderInlineSegments(line)}
      </p>
    );
  }

  // Handle unclosed trailing code fence gracefully
  if (inCodeBlock && codeBuffer.length > 0) {
    elements.push(
      <pre key="trailing-code" className="my-2 p-3 rounded-xl border border-[#2D2D36] bg-[#050507] text-xs font-mono text-[#E4E4E7] overflow-x-auto">
        {codeBuffer.join('\n')}
      </pre>
    );
  }
  if (inTable) {
    flushTable(lines.length);
  }

  return <div className="space-y-0.5 select-text">{elements}</div>;
};
