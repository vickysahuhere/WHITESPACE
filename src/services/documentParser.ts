import { Document, DocumentFormat } from '../types';

export const SUPPORTED_EXTENSIONS: Record<string, DocumentFormat> = {
  txt: 'txt',
  text: 'txt',
  md: 'md',
  markdown: 'md',
  json: 'json',
  csv: 'csv',
  py: 'py',
  python: 'py',
  js: 'js',
  javascript: 'js',
  jsx: 'js',
  ts: 'ts',
  typescript: 'ts',
  tsx: 'ts',
  html: 'html',
  htm: 'html',
  css: 'css',
  yaml: 'yaml',
  yml: 'yaml',
  sql: 'sql',
  xml: 'xml'
};

export const FORMAT_BADGES: Record<DocumentFormat, string> = {
  txt: 'TXT',
  md: 'MD',
  json: 'JSON',
  csv: 'CSV',
  py: 'PY',
  js: 'JS',
  ts: 'TS',
  html: 'HTML',
  css: 'CSS',
  yaml: 'YAML',
  sql: 'SQL',
  xml: 'XML'
};

export const DOC_EXTENSION_BAR: { format: DocumentFormat; label: string; ext: string; starter: string }[] = [
  {
    format: 'txt',
    label: 'Plain Text',
    ext: '.txt',
    starter: ''
  },
  {
    format: 'md',
    label: 'Markdown',
    ext: '.md',
    starter: '# Document Title\n\n- [ ] First action item\n'
  },
  {
    format: 'json',
    label: 'JSON',
    ext: '.json',
    starter: '{\n  "name": "whitespace-config",\n  "version": "1.0.0",\n  "enabled": true\n}\n'
  },
  {
    format: 'py',
    label: 'Python',
    ext: '.py',
    starter: 'def main():\n    print("White Collars OS // Python Script")\n\n\nif __name__ == "__main__":\n    main()\n'
  },
  {
    format: 'html',
    label: 'HTML',
    ext: '.html',
    starter: '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Whitespace Page</title>\n</head>\n<body style="background:#0b0b0e;color:#fff;font-family:sans-serif;padding:24px;">\n  <h1>Hello from Whitespace Docs</h1>\n</body>\n</html>\n'
  },
  {
    format: 'js',
    label: 'JavaScript',
    ext: '.js',
    starter: 'export async function run() {\n  return { ok: true };\n}\n'
  },
  {
    format: 'ts',
    label: 'TypeScript',
    ext: '.ts',
    starter: 'export interface WorkspaceItem {\n  id: string;\n  title: string;\n}\n'
  },
  {
    format: 'css',
    label: 'CSS',
    ext: '.css',
    starter: ':root {\n  --bg: #0b0b0e;\n  --fg: #ffffff;\n}\n\nbody {\n  background: var(--bg);\n  color: var(--fg);\n}\n'
  },
  {
    format: 'csv',
    label: 'CSV Table',
    ext: '.csv',
    starter: 'id,title,status,owner\n1,Setup Workspace,Done,VS\n2,Review Docs,Active,AS\n'
  },
  {
    format: 'yaml',
    label: 'YAML',
    ext: '.yaml',
    starter: 'service: whitespace\nruntime: serverless\ntier: free\n'
  },
  {
    format: 'sql',
    label: 'SQL',
    ext: '.sql',
    starter: 'SELECT id, title, updated_at\nFROM documents\nORDER BY updated_at DESC;\n'
  },
  {
    format: 'xml',
    label: 'XML',
    ext: '.xml',
    starter: '<?xml version="1.0" encoding="UTF-8"?>\n<workspace>\n  <name>White Collars</name>\n</workspace>\n'
  }
];

export function detectFormat(filename: string): DocumentFormat {
  const parts = filename.toLowerCase().split('.');
  if (parts.length > 1) {
    const ext = parts[parts.length - 1];
    if (ext in SUPPORTED_EXTENSIONS) {
      return SUPPORTED_EXTENSIONS[ext];
    }
  }
  return 'txt';
}

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file

export async function parseUploadedFile(file: File): Promise<{ title: string; content: string; format: DocumentFormat }> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`File "${file.name}" exceeds maximum allowed size of 5 MB.`);
  }

  const rawText = await file.text();
  const format = detectFormat(file.name);

  const dotIndex = file.name.lastIndexOf('.');
  const baseTitle = dotIndex > 0 ? file.name.substring(0, dotIndex) : file.name;
  const sanitizedTitle = baseTitle.replace(/[^a-zA-Z0-9_\-\s]/g, '').trim() || 'Untitled Document';

  let formattedContent = rawText;
  if (format === 'json') {
    try {
      const parsed = JSON.parse(rawText);
      formattedContent = JSON.stringify(parsed, null, 2);
    } catch {
      // Leave as raw text if JSON is malformed
    }
  }

  return {
    title: sanitizedTitle,
    content: formattedContent,
    format
  };
}

export function createDefaultDocumentsForSpace(spaceId: string): Document[] {
  const now = new Date().toISOString();
  return [
    {
      id: `doc-${spaceId}-arch`,
      spaceId,
      title: 'ARCHITECTURE_SPEC',
      format: 'md',
      content: `# White Collars Architecture Spec // Autonomous Workspace OS

## System Overview
- Dual-runtime client: Web browser + Frameless Windows Electron desktop (.exe).
- Strict monochrome design tokens: #0B0B0E, #121217, #242430, #FFFFFF.
- Zero emoji tolerance across UI, icons, placeholders, and AI responses.

## Key Subsystems
1. Multi-Space Partitioning: Independent SOUL.MD prompts, tasks, and document indices.
2. Smart Multi-Extension Docs: Supports .txt, .md, .json, .py, .html, .js, .ts, .css, .csv, .yaml, .sql, .xml with inline AI autocomplete.
3. Sub-millisecond Local RAG: Inverted token index with BM25 cosine scoring.
4. Studio WebRTC Calling: 510 kbps stereo Opus codec with mic/camera/screen pickers.
5. Tasks & Schedule: Board + monthly calendar planning integrated with Whitty AI.
`,
      createdAt: now,
      updatedAt: now
    },
    {
      id: `doc-${spaceId}-guidelines`,
      spaceId,
      title: 'OPERATIONAL_GUIDELINES',
      format: 'txt',
      content: `WHITE COLLARS OPERATIONAL DIRECTIVES
====================================
1. Absolute precision in state manipulation.
2. Every button, toggle, and input must be backed by persistent storage.
3. Never block the UI thread during local vector calculations or audio streaming.
4. Keep all typography aligned to strict geometric grids.
`,
      createdAt: now,
      updatedAt: now
    },
    {
      id: `doc-${spaceId}-config`,
      spaceId,
      title: 'RUNTIME_CONFIG',
      format: 'json',
      content: JSON.stringify({
        version: '1.0.0',
        audioPipeline: {
          sampleRate: 48000,
          channelCount: 2,
          opusBitrate: 510000,
          hardwareBypass: true
        },
        ragEngine: {
          maxTokensPerChunk: 300,
          overlapTokens: 50,
          scoring: 'BM25_COSINE',
          cacheStrategy: 'IN_MEMORY_L1'
        },
        telemetry: false
      }, null, 2),
      createdAt: now,
      updatedAt: now
    }
  ];
}
