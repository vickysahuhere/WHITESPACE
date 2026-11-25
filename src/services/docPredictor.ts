import { Document, DocumentFormat } from '../types';

/**
 * 0ms Local Pattern & Vocabulary Predictor for Docs ("guesses along with you").
 * Combines extension-aware syntax completion with workspace vocabulary matching.
 */
export function predictLocalContinuation(
  content: string,
  cursor: number,
  format: DocumentFormat,
  spaceDocs: Document[] = []
): string {
  const before = content.slice(0, cursor);
  const currentLine = before.split('\n').pop() || '';
  const trimmed = currentLine.trimStart();

  if (!before.trim()) return '';

  // 1. Language-specific snippet & syntax predictions
  if (format === 'py') {
    if (/^def\s+([a-zA-Z_]\w*)$/.test(trimmed)) return '():\n    pass';
    if (/^def\s*$/.test(trimmed)) return 'main():\n    ';
    if (/^class\s+([A-Z]\w*)$/.test(trimmed)) return ':\n    def __init__(self):\n        pass';
    if (/^if\s+__name__/.test(trimmed) && !trimmed.includes('__main__')) return ' == "__main__":\n    main()';
    if (/^for\s+(\w+)\s+in\s*$/.test(trimmed)) return 'range(len(items)):';
    if (/^import\s*$/.test(trimmed)) return 'json';
    if (/^try:$/.test(trimmed)) return '\n    pass\nexcept Exception as e:\n    print(e)';
  }

  if (format === 'json') {
    if (trimmed.endsWith('{') && !before.endsWith('{}')) return '\n  "key": "value"\n}';
    if (/^\s*"[a-zA-Z0-9_-]+":\s*$/.test(currentLine)) return '"value"';
    if (/^\s*"version":\s*"?$/.test(currentLine)) return '1.0.0"';
  }

  if (format === 'html' || format === 'xml') {
    const openTagMatch = trimmed.match(/<([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^>]*)?>$/);
    if (openTagMatch) {
      const tag = openTagMatch[1];
      const selfClosing = ['meta', 'link', 'img', 'br', 'hr', 'input'].includes(tag.toLowerCase());
      const after = content.slice(cursor);
      if (!selfClosing && !after.startsWith(`</${tag}>`)) {
        return `</${tag}>`;
      }
    }
    if (trimmed === '!' || trimmed === 'html:5') {
      return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Document</title>\n</head>\n<body>\n  \n</body>\n</html>';
    }
  }

  if (format === 'js' || format === 'ts') {
    if (/^(export\s+)?(async\s+)?function\s+(\w+)$/.test(trimmed)) return '() {\n  return null;\n}';
    if (/^const\s+(\w+)\s*=\s*\(\)\s*=>$/.test(trimmed)) return ' {\n  \n}';
    if (/^console\.l$/.test(trimmed)) return 'og()';
    if (/^import\s*$/.test(trimmed)) return "{ } from './';";
  }

  if (format === 'css') {
    if (trimmed.endsWith('{')) return '\n  display: flex;\n  align-items: center;\n}';
    if (/^display:\s*$/.test(trimmed)) return 'flex;';
    if (/^background:\s*$/.test(trimmed)) return '#0B0B0E;';
  }

  if (format === 'sql') {
    if (/^SELECT\s*$/i.test(trimmed)) return '* FROM table_name WHERE 1=1;';
    if (/^CREATE\s+TABLE\s*$/i.test(trimmed)) return 'items (\n  id UUID PRIMARY KEY,\n  title TEXT NOT NULL\n);';
  }

  if (format === 'md') {
    if (/^-\s*\[$/.test(trimmed)) return ' ] ';
    if (/^```$/.test(trimmed)) return 'typescript\n\n```';
  }

  // 2. Prefix word completion from current doc + Space Docs vocabulary
  const wordMatch = before.match(/([a-zA-Z_][a-zA-Z0-9_-]{2,})$/);
  if (wordMatch) {
    const prefix = wordMatch[1];
    const lowerPrefix = prefix.toLowerCase();
    const corpus = [content, ...spaceDocs.slice(0, 6).map(d => d.content)].join(' ');
    const tokens = corpus.match(/\b[a-zA-Z_][a-zA-Z0-9_-]{4,}\b/g) || [];
    const counts = new Map<string, number>();
    for (const tok of tokens) {
      if (tok.toLowerCase().startsWith(lowerPrefix) && tok.toLowerCase() !== lowerPrefix) {
        counts.set(tok, (counts.get(tok) || 0) + 1);
      }
    }
    const best = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (best) {
      return best[0].slice(prefix.length);
    }
  }

  return '';
}
