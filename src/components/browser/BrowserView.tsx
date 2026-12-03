import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useBrowser, SearchEngineId, resolveBrowserTarget } from '../../context/BrowserContext';
import { BrowserTabType } from '../../types';
import { TeamSharedTabsStrip } from './TeamSharedTabsStrip';
import { EmbeddedWebViewport } from './EmbeddedWebViewport';
import { GitHubExplorer } from './tools/GitHubExplorer';
import { CodeSandbox } from './tools/CodeSandbox';
import { VectorBoard } from './tools/VectorBoard';
import { RestTester } from './tools/RestTester';
import {
  Globe,
  Plus,
  X,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Lock,
  Users,
  Code,
  Share2,
  Terminal,
  Copy,
  Eye,
  Search,
  Star
} from 'lucide-react';

export const BrowserView: React.FC = () => {
  const { activeMember, activeSpace, members, isAdmin } = useWorkspace();
  const {
    activeTab,
    setActiveTabId,
    getUserTabs,
    createTab,
    closeTab,
    toggleTabSharing,
    navigateTab,
    goBack,
    goForward,
    cloneTab,
    bookmarks,
    addBookmark,
    searchEngine,
    setSearchEngine
  } = useBrowser();

  const userTabs = getUserTabs(activeMember.id, activeSpace.id);

  const [urlInput, setUrlInput] = useState(activeTab?.url || 'search://');
  const [showNewTabMenu, setShowNewTabMenu] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (activeTab) {
      setUrlInput(activeTab.url);
    }
  }, [activeTab?.id, activeTab?.url]);

  const isElectronDesktop =
    typeof window !== 'undefined' && Boolean((window as any).whiteCollarsDesktop?.isDesktop);

  const isTeammateTab = activeTab && activeTab.userId !== activeMember.id;
  const isReadOnlyTab = Boolean(isTeammateTab && !isAdmin);
  const tabOwner = isTeammateTab ? members.find(m => m.id === activeTab.userId) : null;

  const handleNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTab) return;
    if (isReadOnlyTab) {
      const cloned = cloneTab(activeTab.id, activeMember.id);
      if (cloned) {
        setActiveTabId(cloned.id);
        navigateTab(cloned.id, urlInput);
      }
      return;
    }
    const resolved = resolveBrowserTarget(urlInput, searchEngine);
    if (!isElectronDesktop && /^https?:\/\/(www\.)?(google\.|duckduckgo\.)/i.test(resolved)) {
      window.open(resolved, '_blank', 'noopener,noreferrer');
    }
    navigateTab(activeTab.id, urlInput);
  };

  const handleCreateNew = (type: BrowserTabType) => {
    createTab(activeMember.id, activeSpace.id, { type });
    setShowNewTabMenu(false);
  };

  const getTabIcon = (type: BrowserTabType) => {
    switch (type) {
      case 'github': return <Code size={12} />;
      case 'sandbox': return <Code size={12} />;
      case 'vector': return <Share2 size={12} />;
      case 'rest': return <Terminal size={12} />;
      default: return <Globe size={12} />;
    }
  };

  if (!activeTab && userTabs.length === 0) {
    return (
      <div className="h-full border border-[#222229] bg-[#0A0A0D] rounded-2xl flex flex-col items-center justify-center font-sans select-none p-8 wc-top-sheen">
        <Globe size={36} className="text-[#FF5A1F]/80 mb-3" />
        <h2 className="text-sm font-display font-bold text-[#FFFFFF] mb-1">
          No Browser Tabs Open
        </h2>
        <p className="text-xs text-[#8A8A96] max-w-sm text-center mb-5 leading-relaxed">
          Open a web search tab, code sandbox, REST client, or architecture board.
        </p>
        <button
          onClick={() => createTab(activeMember.id, activeSpace.id, { type: 'web', url: 'search://', title: 'Free Search' })}
          className="interactive-press px-4 py-2 bg-[#FF5A1F] text-[#050507] font-bold text-xs rounded-xl hover:bg-[#FF7340] shadow-[0_0_16px_rgba(255,90,31,0.3)] flex items-center gap-2 transition-colors"
        >
          <Plus size={14} />
          <span>New Search Tab</span>
        </button>
      </div>
    );
  }

  const canGoBack = !isReadOnlyTab && (activeTab?.historyIndex ?? 0) > 0;
  const canGoForward = !isReadOnlyTab && (activeTab?.historyIndex ?? 0) < (activeTab?.history?.length ?? 1) - 1;
  const isCurrentBookmarked = activeTab && bookmarks.some(b => b.url === activeTab.url);

  return (
    <div className="h-full border border-[#222229] bg-[#050507] rounded-2xl flex flex-col font-mono select-none overflow-hidden relative">
      {/* 1. Personal Tabs Strip */}
      <div className="h-10 bg-[#0A0A0D] border-b border-[#222229] px-2.5 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-1.5 px-2 text-[10px] text-[#8A8A98] uppercase font-bold shrink-0 border-r border-[#222229] mr-1">
          <span className="text-[#FF5A1F]">{activeMember.badge}</span>
          <span>MY TABS:</span>
        </div>

        {userTabs.map(tab => {
          const isActive = tab.id === activeTab?.id;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`group max-w-[190px] h-8 px-2.5 rounded-t-xl flex items-center gap-2 border-t border-x cursor-pointer transition-colors shrink-0 text-xs ${
                isActive
                  ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-bold'
                  : 'bg-[#09090C] text-[#8A8A98] border-transparent hover:text-[#FFFFFF] hover:bg-[#111115]'
              }`}
            >
              <span className={isActive ? 'text-[#FF5A1F]' : 'text-[#8A8A98]'}>
                {getTabIcon(tab.type)}
              </span>

              <span className="truncate flex-1 text-[11px] font-sans">{tab.title}</span>

              <span
                title={tab.isShared ? 'SHARED WITH TEAM' : 'PRIVATE (ONLY ME)'}
                className={`p-0.5 ${tab.isShared ? 'text-[#FF5A1F]' : 'text-[#52525B]'}`}
              >
                {tab.isShared ? <Users size={10} /> : <Lock size={10} />}
              </span>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className="opacity-0 group-hover:opacity-100 hover:text-[#FFFFFF] text-[#71717A] p-0.5 transition-opacity"
                title="Close Tab"
              >
                <X size={11} />
              </button>
            </div>
          );
        })}

        <div className="relative">
          <button
            onClick={() => setShowNewTabMenu(!showNewTabMenu)}
            title="Open New Tab"
            className="interactive-press w-7 h-7 rounded-lg flex items-center justify-center border border-[#2D2D36] hover:border-[#FF5A1F] bg-[#101014] hover:bg-[#16161B] text-[#8A8A98] hover:text-[#FF5A1F] text-xs transition-colors ml-1"
          >
            <Plus size={13} />
          </button>

          {showNewTabMenu && (
            <div className="absolute top-8 left-0 z-50 w-56 bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl shadow-2xl p-1.5 text-xs space-y-0.5 font-sans animate-fade-in">
              <div className="px-2 py-1 text-[10px] font-mono text-[#6E6E7C] border-b border-[#222229] uppercase font-bold">
                New Tab
              </div>
              <button
                onClick={() => handleCreateNew('web')}
                className="w-full p-2 rounded-xl text-left text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#16161B] flex items-center gap-2 transition-colors"
              >
                <Globe size={13} className="text-[#FF5A1F]" />
                <span>Web &amp; Free Search</span>
              </button>
              <button
                onClick={() => handleCreateNew('github')}
                className="w-full p-2 rounded-xl text-left text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#16161B] flex items-center gap-2 transition-colors"
              >
                <Code size={13} className="text-[#FF5A1F]" />
                <span>GitHub OSS Explorer</span>
              </button>
              <button
                onClick={() => handleCreateNew('sandbox')}
                className="w-full p-2 rounded-xl text-left text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#16161B] flex items-center gap-2 transition-colors"
              >
                <Code size={13} className="text-[#FF5A1F]" />
                <span>Code Sandbox (HTML/JS)</span>
              </button>
              <button
                onClick={() => handleCreateNew('vector')}
                className="w-full p-2 rounded-xl text-left text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#16161B] flex items-center gap-2 transition-colors"
              >
                <Share2 size={13} className="text-[#FF5A1F]" />
                <span>Vector Architecture Board</span>
              </button>
              <button
                onClick={() => handleCreateNew('rest')}
                className="w-full p-2 rounded-xl text-left text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#16161B] flex items-center gap-2 transition-colors"
              >
                <Terminal size={13} className="text-[#FF5A1F]" />
                <span>REST API Tester</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Team Shared Tabs Strip */}
      <TeamSharedTabsStrip onPreviewTab={(tab) => setActiveTabId(tab.id)} />

      {/* 3. Navigation, Search Engine Bar & Privacy Controls */}
      {activeTab && (
        <div className="h-11 bg-[#0A0A0D] border-b border-[#222229] px-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 text-[#A8A8B4]">
            <button
              onClick={() => goBack(activeTab.id)}
              disabled={!canGoBack}
              title="Go Back"
              className={`p-1.5 rounded-lg border border-[#222229] transition-colors ${
                canGoBack ? 'hover:text-[#FFFFFF] hover:border-[#FF5A1F]/60 bg-[#101014]' : 'opacity-30 bg-[#0A0A0D]'
              }`}
            >
              <ArrowLeft size={13} />
            </button>
            <button
              onClick={() => goForward(activeTab.id)}
              disabled={!canGoForward}
              title="Go Forward"
              className={`p-1.5 rounded-lg border border-[#222229] transition-colors ${
                canGoForward ? 'hover:text-[#FFFFFF] hover:border-[#FF5A1F]/60 bg-[#101014]' : 'opacity-30 bg-[#0A0A0D]'
              }`}
            >
              <ArrowRight size={13} />
            </button>
            <button
              onClick={() => {
                if (!isReadOnlyTab) {
                  navigateTab(activeTab.id, activeTab.url);
                }
                setReloadNonce(n => n + 1);
              }}
              title="Reload Tab"
              className="interactive-press p-1.5 rounded-lg border border-[#222229] hover:text-[#FFFFFF] hover:border-[#FF5A1F]/60 bg-[#101014] transition-colors"
            >
              <RotateCw size={13} />
            </button>
          </div>

          <form onSubmit={handleNavigate} className="flex-1 max-w-2xl flex items-center gap-1.5 min-w-0">
            <select
              value={searchEngine}
              onChange={e => setSearchEngine(e.target.value as SearchEngineId)}
              title="Select Search Engine"
              className="bg-[#101014] border border-[#2D2D36] rounded-xl px-2.5 py-1.5 text-[11px] font-sans font-semibold text-[#D4D4DD] focus:border-[#FF5A1F] outline-none shrink-0"
            >
              <option value="google">Google</option>
              <option value="free">Free Search</option>
              <option value="duckduckgo">DuckDuckGo</option>
              <option value="wikipedia">Wikipedia</option>
            </select>

            <div className="flex-1 relative flex items-center min-w-0">
              <Search size={13} className="absolute left-3 text-[#FF5A1F] pointer-events-none" />
              <input
                type="text"
                value={urlInput}
                readOnly={isReadOnlyTab}
                onChange={e => !isReadOnlyTab && setUrlInput(e.target.value)}
                title={isReadOnlyTab ? 'Previewing shared tab — click CLONE to edit' : undefined}
                placeholder={`Search ${
                  searchEngine === 'google'
                    ? 'Google'
                    : searchEngine === 'duckduckgo'
                    ? 'DuckDuckGo'
                    : searchEngine === 'wikipedia'
                    ? 'Wikipedia'
                    : 'the web'
                } or enter URL...`}
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl pl-8 pr-9 py-1.5 text-xs text-[#FFFFFF] font-mono outline-none transition-colors"
              />
              {activeTab.type === 'web' && (
                <button
                  type="button"
                  onClick={() => addBookmark(activeTab.title || 'Bookmark', activeTab.url)}
                  title={isCurrentBookmarked ? 'Already bookmarked' : 'Bookmark this page'}
                  className={`absolute right-2.5 p-1 transition-colors ${
                    isCurrentBookmarked ? 'text-[#FF5A1F]' : 'text-[#6E6E7C] hover:text-[#FF5A1F]'
                  }`}
                >
                  <Star size={13} fill={isCurrentBookmarked ? 'currentColor' : 'none'} />
                </button>
              )}
            </div>
          </form>

          <div className="flex items-center gap-2 shrink-0">
            {isTeammateTab ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 bg-[#101014] border border-[#2D2D36] rounded-xl px-2.5 py-1 text-[11px] text-[#D4D4DD]">
                  <Eye size={12} className="text-[#FF5A1F]" />
                  <span>{isReadOnlyTab ? 'READ-ONLY PREVIEW' : `PREVIEW (${tabOwner?.badge || 'TM'})`}</span>
                </div>
                <button
                  onClick={() => {
                    const cloned = cloneTab(activeTab.id, activeMember.id);
                    if (cloned) setActiveTabId(cloned.id);
                  }}
                  className="interactive-press px-3 py-1 rounded-xl text-xs font-bold bg-[#FF5A1F] text-[#FFFFFF] hover:bg-[#FF7340] flex items-center gap-1.5 transition-colors"
                >
                  <Copy size={12} />
                  <span>CLONE</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => toggleTabSharing(activeTab.id)}
                title={activeTab.isShared ? 'Make tab private' : 'Share tab with team'}
                className={`interactive-press px-3 py-1 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all ${
                  activeTab.isShared
                    ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] wc-orange-glow'
                    : 'bg-[#101014] text-[#D4D4DD] border-[#2D2D36] hover:border-[#FF5A1F] hover:text-[#FFFFFF]'
                }`}
              >
                {activeTab.isShared ? (
                  <>
                    <Users size={12} />
                    <span>SHARED</span>
                  </>
                ) : (
                  <>
                    <Lock size={12} />
                    <span>PRIVATE</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Viewport Container */}
      <div className="flex-1 bg-[#050507] overflow-hidden flex flex-col">
        {activeTab && activeTab.type === 'web' ? (
          <EmbeddedWebViewport tab={activeTab} reloadNonce={reloadNonce} />
        ) : activeTab && activeTab.type === 'github' ? (
          <GitHubExplorer tab={activeTab} />
        ) : activeTab && activeTab.type === 'sandbox' ? (
          <CodeSandbox tab={activeTab} />
        ) : activeTab && activeTab.type === 'vector' ? (
          <VectorBoard tab={activeTab} />
        ) : activeTab && activeTab.type === 'rest' ? (
          <RestTester tab={activeTab} />
        ) : null}
      </div>
    </div>
  );
};
