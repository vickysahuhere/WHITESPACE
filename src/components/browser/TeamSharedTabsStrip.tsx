import React from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useBrowser } from '../../context/BrowserContext';
import { BrowserTab, BrowserTabType } from '../../types';
import { Users, Copy, Eye, Globe, Code, Share2, Terminal } from 'lucide-react';

interface TeamSharedTabsStripProps {
  onPreviewTab?: (tab: BrowserTab) => void;
}

export const TeamSharedTabsStrip: React.FC<TeamSharedTabsStripProps> = ({ onPreviewTab }) => {
  const { activeMember, activeSpace, members } = useWorkspace();
  const { getTeamSharedTabs, cloneTab, setActiveTabId } = useBrowser();

  const sharedTabs = getTeamSharedTabs(activeSpace.id, activeMember.id);

  const getTabIcon = (type: BrowserTabType) => {
    switch (type) {
      case 'github': return <Code size={11} />;
      case 'sandbox': return <Code size={11} />;
      case 'vector': return <Share2 size={11} />;
      case 'rest': return <Terminal size={11} />;
      default: return <Globe size={11} />;
    }
  };

  const getDomain = (url: string) => {
    try {
      if (url.startsWith('http')) {
        return new URL(url).hostname;
      }
      return url;
    } catch {
      return url;
    }
  };

  const handlePreview = (tab: BrowserTab) => {
    if (onPreviewTab) {
      onPreviewTab(tab);
    } else {
      setActiveTabId(tab.id);
    }
  };

  const handleClone = (tab: BrowserTab) => {
    const forked = cloneTab(tab.id, activeMember.id);
    if (forked) {
      setActiveTabId(forked.id);
    }
  };

  if (sharedTabs.length === 0) {
    return (
      <div className="h-7 bg-[#0A0A0D] border-b border-[#222229] px-3 flex items-center gap-2 text-[10px] font-mono text-[#6E6E7C] select-none shrink-0">
        <Users size={11} className="text-[#FF5A1F]/70" />
        <span className="font-bold">TEAM SHARED: 0</span>
      </div>
    );
  }

  return (
    <div className="h-9 bg-[#0A0A0D] border-b border-[#222229] px-3 flex items-center gap-2 overflow-x-auto no-scrollbar font-mono text-xs select-none shrink-0">
      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#8A8A98] shrink-0 pr-2 border-r border-[#222229]">
        <Users size={11} className="text-[#FF5A1F]" />
        <span>TEAM SHARED</span>
        <span className="bg-[#FF5A1F]/15 text-[#FF7847] border border-[#FF5A1F]/40 rounded px-1.5 py-0.2 text-[10px]">
          {sharedTabs.length}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {sharedTabs.map(tab => {
          const owner = members.find(m => m.id === tab.userId);
          const ownerBadge = owner ? owner.badge : 'TM';
          const ownerName = owner ? owner.name : tab.userId;

          return (
            <div
              key={tab.id}
              className="flex items-center gap-2 bg-[#111115] border border-[#2D2D36] hover:border-[#FF5A1F]/50 rounded-xl px-2 py-0.5 text-xs shrink-0 transition-colors"
            >
              <span
                title={`Shared by ${ownerName}`}
                className="bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 rounded px-1 py-0.2 text-[#FF7847] text-[10px] font-bold"
              >
                {ownerBadge}
              </span>

              <div className="flex items-center gap-1 text-[#FFFFFF]">
                <span className="text-[#8A8A98]">{getTabIcon(tab.type)}</span>
                <span className="max-w-[130px] truncate text-[11px] font-sans font-medium" title={tab.title}>
                  {tab.title}
                </span>
              </div>

              <span className="hidden md:inline text-[9px] text-[#6E6E7C] truncate max-w-[100px]">
                {getDomain(tab.url)}
              </span>

              <div className="flex items-center gap-1 pl-1 border-l border-[#222229]">
                <button
                  onClick={() => handlePreview(tab)}
                  title="Preview Teammate Tab"
                  className="px-1.5 py-0.5 rounded-md bg-[#16161B] hover:bg-[#1E1E25] text-[#D4D4DD] hover:text-[#FFFFFF] text-[10px] border border-[#2D2D36] flex items-center gap-1 transition-colors"
                >
                  <Eye size={10} />
                  <span>PREVIEW</span>
                </button>

                <button
                  onClick={() => handleClone(tab)}
                  title="Clone into your personal tabs"
                  className="px-1.5 py-0.5 rounded-md bg-[#FF5A1F] hover:bg-[#FF7340] text-[#FFFFFF] font-bold text-[10px] flex items-center gap-1 transition-colors"
                >
                  <Copy size={10} />
                  <span>CLONE</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
