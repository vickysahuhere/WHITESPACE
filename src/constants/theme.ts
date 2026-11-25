// White Collars (WHITESPACE) // Modern Charcoal & Slate Dark Theme Tokens & Initial Defaults
import { Member, Space } from '../types';

export const THEME = {
  colors: {
    // High-Craft Obsidian Black, Pure White & Signal Orange Palette
    pureBlack: '#050507',
    surfaceDark: '#0A0A0D',
    surfacePanel: '#101014',
    surfaceCard: '#16161B',
    surfaceHover: '#1E1E25',
    surfaceElevated: '#282832',
    borderMuted: '#222229',
    borderDefault: '#2D2D36',
    borderBright: '#42424E',
    borderActive: '#FF5A1F',
    textPrimary: '#FFFFFF',
    textSecondary: '#D4D4DD',
    textMuted: '#8A8A98',
    accentMuted: '#322019',
    accentActive: '#FF5A1F', // Signature Signal Orange
    accentHover: '#FF7847',
    accentRed: '#EF4444',
    accentGreen: '#FF5A1F'
  },
  typography: {
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    sans: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  radii: {
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '20px',
    full: '9999px'
  }
} as const;

export const DEFAULT_MEMBERS: Member[] = [
  {
    id: 'user_vicky',
    name: 'Vicky Sahu',
    badge: 'VS',
    role: 'ADMIN // ARCHITECT & SYSTEMS LEAD',
    hardware: '',
    instructions: '',
    email: 'vicky@whitecollars.os',
    isAdmin: true
  },
  {
    id: 'user_arnav',
    name: 'Arnav Suryavanshi',
    badge: 'AS',
    role: 'CORE // MEMBER',
    hardware: '',
    instructions: '',
    email: 'arnav@whitecollars.os'
  },
  {
    id: 'user_lakshay',
    name: 'Lakshay Arora',
    badge: 'LA',
    role: 'CORE // MEMBER',
    hardware: '',
    instructions: '',
    email: 'lakshay@whitecollars.os'
  },
  {
    id: 'user_shiwant',
    name: 'Shiwant Goyal',
    badge: 'SG',
    role: 'CORE // MEMBER',
    hardware: '',
    instructions: '',
    email: 'shiwant@whitecollars.os'
  }
];

export const DEFAULT_SPACES: Space[] = [
  {
    id: 'wc-core',
    name: 'White Collars Core',
    slug: 'wc-core',
    badge: 'WC',
    description: 'Master autonomous operating system and core infrastructure specifications.',
    soulMd: `# SOUL.MD // WHITE COLLARS CORE
You are Whitty, the autonomous workspace AI for White Collars (WHITERs).
- Maintain strict monochrome aesthetic discipline.
- Never use emojis in any responses or code generation.
- Produce production-grade, uncompressed, high-speed architectures with zero stubbed buttons.
- Ground all answers in Space documents, tasks, calendar schedule, and browser tabs.`,
    createdAt: '2026-11-16T00:00:00.000Z',
    updatedAt: '2026-11-16T00:00:00.000Z'
  },
  {
    id: 'signbridge',
    name: 'SignBridge (Sanket)',
    slug: 'signbridge',
    badge: 'SB',
    description: 'Real-time computer vision and multimodal sign language translation engine.',
    soulMd: `# SOUL.MD // SIGNBRIDGE (SANKET)
Domain: Multimodal Vision, Gesture Recognition, and WebRTC streaming.
- Maintain high-frame-rate gesture classification standards.
- Zero emojis. Exact technical precision.`,
    createdAt: '2026-11-16T00:00:00.000Z',
    updatedAt: '2026-11-16T00:00:00.000Z'
  },
  {
    id: 'mai-reads',
    name: 'Mai-Reads',
    slug: 'mai-reads',
    badge: 'MR',
    description: 'High-speed technical paper synthesis, semantic book indexing, and document RAG.',
    soulMd: `# SOUL.MD // MAI-READS
Domain: Semantic Document Distillation and Local Knowledge Ingestion.
- Extract concise, dense mathematical and technical summaries.
- Zero emojis. Exact citations and structured markdown only.`,
    createdAt: '2026-11-16T00:00:00.000Z',
    updatedAt: '2026-11-16T00:00:00.000Z'
  }
];
