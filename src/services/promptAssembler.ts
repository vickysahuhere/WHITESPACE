import { Space, Member, Document, Task, BrowserTab, WorkspaceView } from '../types';

export interface ProjectContextSnapshot {
  activeView?: WorkspaceView;
  activeDocument?: Document | null;
  spaceDocuments?: Document[];
  spaceTasks?: Task[];
  activeBrowserTab?: BrowserTab | null;
  userTabs?: BrowserTab[];
  sharedTabs?: BrowserTab[];
  allSpaces?: Space[];
}

export interface PromptSection {
  title: string;
  tokens: number;
  chars: number;
  content: string;
}

export interface PromptBreakdown {
  totalEstimatedTokens: number;
  totalChars: number;
  sections: PromptSection[];
  fullPrompt: string;
}

export function buildProjectSnapshotText(snapshot?: ProjectContextSnapshot): string {
  if (!snapshot) return '';
  const parts: string[] = [];

  if (snapshot.activeView) {
    parts.push(`- Current Active Screen: ${snapshot.activeView.toUpperCase()}`);
  }

  if (snapshot.allSpaces && snapshot.allSpaces.length > 0) {
    parts.push(`- All Workspace Spaces: ${snapshot.allSpaces.map(s => `${s.name} [${s.badge}]`).join(', ')}`);
  }

  if (snapshot.activeDocument) {
    const doc = snapshot.activeDocument;
    const excerpt = (doc.content || '').slice(0, 3500);
    parts.push(
      `\n#### CURRENTLY OPEN DOCUMENT IN EDITOR\n` +
      `- Title: ${doc.title}.${doc.format}\n` +
      `- Content:\n\`\`\`${doc.format}\n${excerpt}${doc.content.length > 3500 ? '\n... [truncated]' : ''}\n\`\`\``
    );
  }

  if (snapshot.spaceDocuments && snapshot.spaceDocuments.length > 0) {
    const docLines = snapshot.spaceDocuments.map(d => {
      const preview = (d.content || '').replace(/\s+/g, ' ').slice(0, 140);
      return `  - ${d.title}.${d.format} (${d.content.length} chars): ${preview}`;
    });
    parts.push(`\n#### ALL SPACE DOCUMENTS (${snapshot.spaceDocuments.length})\n${docLines.join('\n')}`);
  }

  if (snapshot.spaceTasks && snapshot.spaceTasks.length > 0) {
    const taskLines = snapshot.spaceTasks.map(t => {
      const status = t.column === 'queued' ? 'To Do' : t.column === 'active' ? 'In Progress' : 'Completed';
      const due = t.dueDate ? ` | Due: ${t.dueDate}${t.dueTime ? ' ' + t.dueTime : ''}` : '';
      return `  - [${status}] [${t.priority}] ${t.title}${due}${t.spec ? ` — ${t.spec.slice(0, 120)}` : ''}`;
    });
    parts.push(`\n#### TASKS & CALENDAR SCHEDULE (${snapshot.spaceTasks.length})\n${taskLines.join('\n')}`);
  }

  if (snapshot.activeBrowserTab) {
    const t = snapshot.activeBrowserTab;
    parts.push(
      `\n#### ACTIVE BROWSER TAB\n` +
      `- Title: ${t.title} (${t.type.toUpperCase()}) | URL: ${t.url} | Visibility: ${t.isShared ? 'Team Shared' : 'Private'}`
    );
  }

  if (snapshot.userTabs && snapshot.userTabs.length > 0) {
    parts.push(
      `- Open User Tabs (${snapshot.userTabs.length}): ` +
      snapshot.userTabs.map(t => `${t.title} (${t.url})`).join(' | ')
    );
  }

  if (snapshot.sharedTabs && snapshot.sharedTabs.length > 0) {
    parts.push(
      `- Team Shared Tabs (${snapshot.sharedTabs.length}): ` +
      snapshot.sharedTabs.map(t => `${t.title} (${t.url})`).join(' | ')
    );
  }

  return parts.join('\n');
}

export function assembleSystemPrompt(options: {
  space: Space;
  member: Member;
  ragContext?: string;
  projectSnapshot?: ProjectContextSnapshot;
}): string {
  const { space, member, ragContext, projectSnapshot } = options;

  const sections: string[] = [];

  // Section 1: Whitty Identity & Space Master Directives
  sections.push(
    `### 01 // WHITTY AI WORKSPACE ASSISTANT & SPACE DIRECTIVES: ${space.name.toUpperCase()} [${space.badge}]\n` +
    `You are **Whitty**, the integrated AI workspace assistant for White Collars (WHITESPACE).\n` +
    (space.soulMd && space.soulMd.trim()
      ? space.soulMd.trim()
      : 'Operate with precision, clarity, and helpful workspace discipline.')
  );

  // Section 2: Active White Collar Persona & Environment
  sections.push(
    `### 02 // ACTIVE MEMBER PROFILE\n` +
    `- Name: ${member.name} [${member.badge}]\n` +
    `- Engineering Role: ${member.role}\n` +
    `- Hardware & Local Stack: ${member.hardware || 'Windows PC // Standard Runtime'}\n` +
    `- Personal System Instructions: ${member.instructions || 'Execute directives with precision.'}`
  );

  // Section 3: Live Project Workspace State (Docs, Tasks, Calendar, Browser)
  const snapshotText = buildProjectSnapshotText(projectSnapshot);
  if (snapshotText.trim()) {
    sections.push(
      `### 03 // LIVE PROJECT CONTEXT (REAL-TIME WORKSPACE STATE)\n` +
      snapshotText.trim()
    );
  }

  // Section 4: Grounded Space Knowledge (Local RAG)
  if (ragContext && ragContext.trim()) {
    sections.push(
      `### 04 // RETRIEVED WORKSPACE KNOWLEDGE (LOCAL RAG)\n` +
      ragContext.trim()
    );
  }

  // Section 5: Strict Behavioral & Formatting Rules
  sections.push(
    `### 05 // RESPONSE FORMATTING & DISCIPLINE\n` +
    `1. ZERO EMOJIS: Never use emojis anywhere in responses or code.\n` +
    `2. RICH MARKDOWN FORMATTING: Format every answer clearly using structured Markdown (headings, bullet lists, bold terms, tables, and fenced code blocks with language tags).\n` +
    `3. FULL PROJECT GROUNDING: Always reference the user's actual documents, open file, tasks/calendar schedule, and browser tabs shown in Live Project Context when relevant.\n` +
    `4. Production Quality: Return complete, accurate answers and working code without placeholders.`
  );

  return sections.join('\n\n---\n\n');
}

export function inspectPromptBreakdown(options: {
  space: Space;
  member: Member;
  ragContext?: string;
  projectSnapshot?: ProjectContextSnapshot;
}): PromptBreakdown {
  const fullPrompt = assembleSystemPrompt(options);

  const estimateTokens = (text: string) => Math.ceil(text.trim().split(/\s+/).filter(Boolean).length * 1.3);

  const sec1Text = options.space.soulMd || '';
  const sec2Text = `${options.member.name} ${options.member.role} ${options.member.hardware} ${options.member.instructions}`;
  const sec3Text = buildProjectSnapshotText(options.projectSnapshot) || 'No live project snapshot provided.';
  const sec4Text = options.ragContext || 'No RAG chunks injected.';
  const sec5Text = 'Whitty rich Markdown formatting and zero-emoji discipline.';

  const sections: PromptSection[] = [
    {
      title: `SPACE SOUL.MD // ${options.space.name}`,
      chars: sec1Text.length,
      tokens: estimateTokens(sec1Text),
      content: sec1Text
    },
    {
      title: `MEMBER PROFILE // ${options.member.name} (${options.member.badge})`,
      chars: sec2Text.length,
      tokens: estimateTokens(sec2Text),
      content: sec2Text
    },
    {
      title: `LIVE PROJECT CONTEXT (DOCS, TASKS, CALENDAR, BROWSER)`,
      chars: sec3Text.length,
      tokens: estimateTokens(sec3Text),
      content: sec3Text
    },
    {
      title: `LOCAL RAG CONTEXT`,
      chars: sec4Text.length,
      tokens: estimateTokens(sec4Text),
      content: sec4Text
    },
    {
      title: `WHITTY FORMATTING & RULES`,
      chars: sec5Text.length,
      tokens: estimateTokens(sec5Text),
      content: sec5Text
    }
  ];

  return {
    totalEstimatedTokens: estimateTokens(fullPrompt),
    totalChars: fullPrompt.length,
    sections,
    fullPrompt
  };
}
