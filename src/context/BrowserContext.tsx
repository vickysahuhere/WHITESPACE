import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useWorkspace } from './WorkspaceContext';
import { useDocuments } from './DocumentContext';
import { BrowserTab, BrowserTabType, BrowserBookmark, Document } from '../types';

const TABS_STORAGE_KEY = 'whitespace_browser_tabs_v1';
const ACTIVE_TAB_STORAGE_KEY = 'whitespace_active_tab_id_v1';
const BOOKMARKS_STORAGE_KEY = 'whitespace_browser_bookmarks_v2';
const SEARCH_ENGINE_STORAGE_KEY = 'whitespace_search_engine_v1';

export type SearchEngineId = 'free' | 'duckduckgo' | 'wikipedia' | 'google';

const DEFAULT_BOOKMARKS: BrowserBookmark[] = [
  { id: 'bm-search', name: 'FREE SEARCH', url: 'search://', createdAt: '2026-11-25T00:00:00.000Z' },
  { id: 'bm-google', name: 'GOOGLE', url: 'https://www.google.com', createdAt: '2026-11-25T00:00:00.000Z' },
  { id: 'bm-github', name: 'GITHUB DOCS', url: 'https://docs.github.com/en/rest', createdAt: '2026-11-25T00:00:00.000Z' },
  { id: 'bm-wiki', name: 'WIKIPEDIA', url: 'https://en.wikipedia.org', createdAt: '2026-11-25T00:00:00.000Z' }
];

interface BrowserContextType {
  tabs: BrowserTab[];
  activeTabId: string | null;
  activeTab: BrowserTab | null;
  setActiveTabId: (id: string | null) => void;
  getUserTabs: (userId: string, spaceId: string) => BrowserTab[];
  getTeamSharedTabs: (spaceId: string, excludeUserId?: string) => BrowserTab[];
  createTab: (userId: string, spaceId: string, options?: Partial<BrowserTab>) => BrowserTab;
  updateTab: (tabId: string, partial: Partial<BrowserTab>) => void;
  closeTab: (tabId: string) => void;
  toggleTabSharing: (tabId: string) => void;
  navigateTab: (tabId: string, urlOrQuery: string) => void;
  goBack: (tabId: string) => void;
  goForward: (tabId: string) => void;
  cloneTab: (tabId: string, targetUserId: string) => BrowserTab | null;
  indexTabToSpace: (tab: BrowserTab) => Document;

  bookmarks: BrowserBookmark[];
  addBookmark: (name: string, url: string) => BrowserBookmark;
  removeBookmark: (id: string) => void;

  searchEngine: SearchEngineId;
  setSearchEngine: (engine: SearchEngineId) => void;
}

const BrowserContext = createContext<BrowserContextType | null>(null);

function createDefaultStarterTabs(): BrowserTab[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tab-vs-web-1',
      userId: 'user_vicky',
      spaceId: 'wc-core',
      title: 'Free Web Search',
      url: 'search://',
      type: 'web',
      isShared: false,
      history: ['search://'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-vs-github-1',
      userId: 'user_vicky',
      spaceId: 'wc-core',
      title: 'GitHub OSS Explorer',
      url: 'github://explore',
      type: 'github',
      isShared: false,
      history: ['github://explore'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-vs-sandbox-1',
      userId: 'user_vicky',
      spaceId: 'wc-core',
      title: 'HTML/JS Code Sandbox',
      url: 'sandbox://main',
      type: 'sandbox',
      isShared: false,
      history: ['sandbox://main'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-vs-vector-1',
      userId: 'user_vicky',
      spaceId: 'wc-core',
      title: 'Vector Architecture Board',
      url: 'vector://canvas',
      type: 'vector',
      isShared: false,
      history: ['vector://canvas'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-vs-rest-1',
      userId: 'user_vicky',
      spaceId: 'wc-core',
      title: 'REST API Tester',
      url: 'rest://client',
      type: 'rest',
      isShared: false,
      history: ['rest://client'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-as-shared-1',
      userId: 'user_arnav',
      spaceId: 'wc-core',
      title: 'Web Audio API Specs',
      url: 'https://docs.github.com/en/rest',
      type: 'web',
      isShared: true,
      history: ['https://docs.github.com/en/rest'],
      historyIndex: 0,
      createdAt: now
    },
    {
      id: 'tab-la-shared-1',
      userId: 'user_lakshay',
      spaceId: 'wc-core',
      title: 'Wikipedia // WebRTC',
      url: 'https://en.wikipedia.org/wiki/WebRTC',
      type: 'web',
      isShared: true,
      history: ['https://en.wikipedia.org/wiki/WebRTC'],
      historyIndex: 0,
      createdAt: now
    }
  ];
}

function getInitialTabs(): BrowserTab[] {
  try {
    const raw = localStorage.getItem(TABS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const legacyStarterUrls = [
          'https://react.dev',
          'https://tailwindcss.com',
          'https://developer.mozilla.org',
          'https://threejs.org'
        ];
        return parsed.map((t: BrowserTab) => {
          if (t.id === 'tab-vs-web-1' && legacyStarterUrls.some(u => t.url.startsWith(u))) {
            return { ...t, title: 'Free Web Search', url: 'search://', history: ['search://'], historyIndex: 0 };
          }
          if (t.id === 'tab-as-shared-1' && legacyStarterUrls.some(u => t.url.startsWith(u))) {
            return { ...t, title: 'GitHub REST Docs', url: 'https://docs.github.com/en/rest', history: ['https://docs.github.com/en/rest'], historyIndex: 0 };
          }
          if (t.id === 'tab-la-shared-1' && legacyStarterUrls.some(u => t.url.startsWith(u))) {
            return { ...t, title: 'Wikipedia // WebRTC', url: 'https://en.wikipedia.org/wiki/WebRTC', history: ['https://en.wikipedia.org/wiki/WebRTC'], historyIndex: 0 };
          }
          return t;
        });
      }
    }
  } catch (err) {
    console.error('Failed reading browser tabs from storage:', err);
  }
  return createDefaultStarterTabs();
}

function getInitialBookmarks(): BrowserBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_BOOKMARKS;
}

function isUrlLike(input: string): boolean {
  const s = input.trim();
  if (!s) return true;
  if (/^(https?:\/\/|github:\/\/|sandbox:\/\/|vector:\/\/|rest:\/\/|search:\/\/)/i.test(s)) return true;
  if (/\s/.test(s)) return false;
  if (s.startsWith('localhost') || /^(\d{1,3}\.){3}\d{1,3}(:\d+)?/.test(s)) return true;
  return /\.[a-z]{2,}(\/.*)?$/i.test(s);
}

/** Resolves a raw omnibox or search input into a navigable URL using the active search engine. */
export function resolveBrowserTarget(urlOrQuery: string, engine: SearchEngineId): string {
  const raw = urlOrQuery.trim();
  if (!raw) return 'search://';
  if (isUrlLike(raw)) {
    if (!/^[a-zA-Z]+:\/\//.test(raw)) {
      return raw.startsWith('localhost') ? `http://${raw}` : `https://${raw}`;
    }
    return raw;
  }

  const encoded = encodeURIComponent(raw);
  if (engine === 'duckduckgo') return `https://duckduckgo.com/?q=${encoded}`;
  if (engine === 'wikipedia') return `https://en.wikipedia.org/w/index.php?search=${encoded}`;
  if (engine === 'google') return `https://www.google.com/search?q=${encoded}`;
  return `search://${encoded}`;
}

export const BrowserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activeMember, activeSpace, isAdmin } = useWorkspace();
  const { createDocument } = useDocuments();

  const [tabs, setTabs] = useState<BrowserTab[]>(getInitialTabs);
  const [bookmarks, setBookmarks] = useState<BrowserBookmark[]>(getInitialBookmarks);
  const [searchEngine, setSearchEngineState] = useState<SearchEngineId>(() => {
    const saved = localStorage.getItem(SEARCH_ENGINE_STORAGE_KEY) as SearchEngineId | null;
    if (saved && ['free', 'duckduckgo', 'wikipedia', 'google'].includes(saved)) {
      return saved;
    }
    return 'google';
  });
  const [activeTabId, setActiveTabIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_TAB_STORAGE_KEY) || (tabs[0]?.id ?? null);
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(tabs));
    } catch (err) {
      console.error('Failed saving browser tabs to storage:', err);
    }
  }, [tabs]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  const setSearchEngine = useCallback((engine: SearchEngineId) => {
    setSearchEngineState(engine);
    localStorage.setItem(SEARCH_ENGINE_STORAGE_KEY, engine);
  }, []);

  const setActiveTabId = useCallback((id: string | null) => {
    setActiveTabIdState(id);
    try {
      if (id) {
        localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, id);
      } else {
        localStorage.removeItem(ACTIVE_TAB_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const getUserTabs = useCallback((userId: string, spaceId: string): BrowserTab[] => {
    return tabs.filter(t => t.userId === userId && t.spaceId === spaceId);
  }, [tabs]);

  const getTeamSharedTabs = useCallback((spaceId: string, excludeUserId?: string): BrowserTab[] => {
    return tabs.filter(t => t.spaceId === spaceId && t.isShared && (!excludeUserId || t.userId !== excludeUserId));
  }, [tabs]);

  const userTabs = useMemo(() => {
    if (!activeMember || !activeSpace) return [];
    return getUserTabs(activeMember.id, activeSpace.id);
  }, [activeMember, activeSpace, getUserTabs]);

  const activeTab = useMemo(() => {
    const canViewTab = (t: BrowserTab) =>
      t.userId === activeMember.id || (t.spaceId === activeSpace.id && t.isShared);
    if (!activeTabId) return userTabs[0] || null;
    const found = tabs.find(t => t.id === activeTabId);
    if (found && canViewTab(found)) return found;
    return userTabs[0] || null;
  }, [tabs, activeTabId, userTabs, activeMember.id, activeSpace.id]);

  useEffect(() => {
    if (userTabs.length > 0) {
      const match = userTabs.find(t => t.id === activeTabId);
      if (!match) {
        setActiveTabId(userTabs[0].id);
      }
    }
  }, [activeMember.id, activeSpace.id, userTabs, activeTabId, setActiveTabId]);

  const createTab = useCallback((
    userId: string,
    spaceId: string,
    options: Partial<BrowserTab> = {}
  ): BrowserTab => {
    const now = new Date().toISOString();
    const type: BrowserTabType = options.type || 'web';
    const defaultUrl = options.url || (
      type === 'github' ? 'github://explore' :
      type === 'sandbox' ? 'sandbox://main' :
      type === 'vector' ? 'vector://canvas' :
      type === 'rest' ? 'rest://client' :
      'search://'
    );
    const defaultTitle = options.title || (
      type === 'github' ? 'GitHub OSS Explorer' :
      type === 'sandbox' ? 'Code Sandbox' :
      type === 'vector' ? 'Vector Board' :
      type === 'rest' ? 'REST API Tester' :
      'Free Search'
    );

    const newTab: BrowserTab = {
      id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      userId,
      spaceId,
      title: defaultTitle,
      url: defaultUrl,
      type,
      isShared: false,
      history: [defaultUrl],
      historyIndex: 0,
      data: options.data,
      createdAt: now,
      ...options
    };

    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    return newTab;
  }, [setActiveTabId]);

  const updateTab = useCallback((tabId: string, partial: Partial<BrowserTab>) => {
    setTabs(prev =>
      prev.map(t => {
        if (t.id !== tabId) return t;
        if (!isAdmin && t.userId !== activeMember.id) return t;
        return { ...t, ...partial };
      })
    );
  }, [isAdmin, activeMember.id]);

  const closeTab = useCallback((tabId: string) => {
    setTabs(prev => {
      const target = prev.find(t => t.id === tabId);
      if (target && !isAdmin && target.userId !== activeMember.id) {
        return prev;
      }
      const remaining = prev.filter(t => t.id !== tabId);
      if (activeTabId === tabId) {
        const next = remaining.find(t => t.userId === activeMember.id && t.spaceId === activeSpace.id);
        setActiveTabId(next ? next.id : null);
      }
      return remaining;
    });
  }, [activeTabId, activeMember.id, activeSpace.id, setActiveTabId, isAdmin]);

  const toggleTabSharing = useCallback((tabId: string) => {
    setTabs(prev =>
      prev.map(t => {
        if (t.id !== tabId) return t;
        if (!isAdmin && t.userId !== activeMember.id) return t;
        return { ...t, isShared: !t.isShared };
      })
    );
  }, [isAdmin, activeMember.id]);

  const navigateTab = useCallback((tabId: string, urlOrQuery: string) => {
    setTabs(prev => prev.map(t => {
      if (t.id !== tabId) return t;
      if (!isAdmin && t.userId !== activeMember.id) return t;
      const cleanUrl = resolveBrowserTarget(urlOrQuery, searchEngine);

      const history = t.history || [t.url];
      const historyIndex = typeof t.historyIndex === 'number' ? t.historyIndex : 0;
      const newHistory = [...history.slice(0, historyIndex + 1), cleanUrl];

      let title = t.title;
      try {
        if (cleanUrl.startsWith('search://')) {
          const q = decodeURIComponent(cleanUrl.slice('search://'.length));
          title = q ? `Search: ${q}` : 'Free Web Search';
        } else if (cleanUrl.startsWith('http')) {
          const parsed = new URL(cleanUrl);
          title = parsed.hostname;
        }
      } catch {
        // ignore
      }

      return {
        ...t,
        url: cleanUrl,
        title,
        history: newHistory,
        historyIndex: newHistory.length - 1
      };
    }));
  }, [searchEngine, isAdmin, activeMember.id]);

  const goBack = useCallback((tabId: string) => {
    setTabs(prev => prev.map(t => {
      if (!isAdmin && t.userId !== activeMember.id) return t;
      if (t.id === tabId && t.history && typeof t.historyIndex === 'number' && t.historyIndex > 0) {
        const newIndex = t.historyIndex - 1;
        const prevUrl = t.history[newIndex];
        return { ...t, url: prevUrl, historyIndex: newIndex };
      }
      return t;
    }));
  }, [isAdmin, activeMember.id]);

  const goForward = useCallback((tabId: string) => {
    setTabs(prev => prev.map(t => {
      if (!isAdmin && t.userId !== activeMember.id) return t;
      if (t.id === tabId && t.history && typeof t.historyIndex === 'number' && t.historyIndex < t.history.length - 1) {
        const newIndex = t.historyIndex + 1;
        const nextUrl = t.history[newIndex];
        return { ...t, url: nextUrl, historyIndex: newIndex };
      }
      return t;
    }));
  }, [isAdmin, activeMember.id]);

  const cloneTab = useCallback((tabId: string, targetUserId: string): BrowserTab | null => {
    const sourceTab = tabs.find(t => t.id === tabId);
    if (!sourceTab) return null;

    const cloned: BrowserTab = {
      ...sourceTab,
      id: `tab-clone-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      userId: targetUserId,
      title: `${sourceTab.title} (Fork)`,
      isShared: false,
      createdAt: new Date().toISOString()
    };

    setTabs(prev => [...prev, cloned]);
    setActiveTabId(cloned.id);
    return cloned;
  }, [tabs, setActiveTabId]);

  const indexTabToSpace = useCallback((tab: BrowserTab): Document => {
    const title = `${tab.title.toUpperCase().replace(/[^A-Z0-9_\-\s]/g, '')}_SNAPSHOT`;
    const now = new Date().toISOString();
    const content = `# Snapshot: ${tab.title}\n\n` +
      `- Source URL: \`${tab.url}\`\n` +
      `- Tool Type: \`${tab.type.toUpperCase()}\`\n` +
      `- Captured By: \`${tab.userId}\`\n` +
      `- Timestamp: \`${now}\`\n\n` +
      `## Captured Content & Reference Specs\n` +
      (typeof tab.data === 'string' ? tab.data : JSON.stringify(tab.data || `Documentation snapshot from ${tab.url}`, null, 2)) +
      `\n\n---\n*Indexed directly into Space Knowledge Base for sub-millisecond local RAG grounding.*`;

    const doc = createDocument(tab.spaceId, title, content, 'md');
    return doc;
  }, [createDocument]);

  const addBookmark = useCallback((name: string, url: string): BrowserBookmark => {
    let cleanUrl = url.trim();
    if (!/^[a-zA-Z]+:\/\//.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const bm: BrowserBookmark = {
      id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: (name.trim() || cleanUrl).toUpperCase().slice(0, 24),
      url: cleanUrl,
      createdAt: new Date().toISOString()
    };
    setBookmarks(prev => [...prev, bm]);
    return bm;
  }, []);

  const removeBookmark = useCallback((id: string) => {
    setBookmarks(prev => prev.filter(b => b.id !== id));
  }, []);

  return (
    <BrowserContext.Provider value={{
      tabs,
      activeTabId,
      activeTab,
      setActiveTabId,
      getUserTabs,
      getTeamSharedTabs,
      createTab,
      updateTab,
      closeTab,
      toggleTabSharing,
      navigateTab,
      goBack,
      goForward,
      cloneTab,
      indexTabToSpace,
      bookmarks,
      addBookmark,
      removeBookmark,
      searchEngine,
      setSearchEngine
    }}>
      {children}
    </BrowserContext.Provider>
  );
};

export const useBrowser = (): BrowserContextType => {
  const context = useContext(BrowserContext);
  if (!context) {
    throw new Error('useBrowser must be used within a BrowserProvider');
  }
  return context;
};
