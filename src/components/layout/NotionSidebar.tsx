import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { useAudio } from '../../context/AudioContext';
import { WorkspaceView } from '../../types';
import { FORMAT_BADGES } from '../../services/documentParser';
import { webrtcStage, ChannelOccupant } from '../../services/webrtcStage';
import { VoicePod } from './VoicePod';
import { DocumentUploader } from '../editor/DocumentUploader';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  FileText,
  Kanban,
  Globe,
  Radio,
  Bot,
  ChevronDown,
  ChevronRight,
  Sparkles,
  Plus,
  UploadCloud,
  Trash2,
  Volume2,
  MicOff,
  VolumeX,
  Monitor,
  UserPlus,
  Check
} from 'lucide-react';

export const NotionSidebar: React.FC<{
  isCollapsed?: boolean;
  onUserClick: () => void;
  onSoulClick: () => void;
  onManageSpaces?: () => void;
  onAssistantClick?: () => void;
}> = ({ isCollapsed = false, onUserClick, onSoulClick, onManageSpaces, onAssistantClick }) => {
  const {
    activeSpace,
    activeMember,
    activeView,
    setActiveView,
    audioState,
    setStageConnected,
    getVoiceChannelsForSpace,
    activeVoiceChannelId,
    setActiveVoiceChannelId,
    addVoiceChannel
  } = useWorkspace();
  const { isMicOn, isDeafened } = useAudio();
  const { getDocumentsForSpace, activeDocumentId, setActiveDocumentId, createDocument, deleteDocument } = useDocuments();
  const [docsExpanded, setDocsExpanded] = useState(true);
  const [voiceExpanded, setVoiceExpanded] = useState(true);
  const [showUploader, setShowUploader] = useState(false);
  const [showNewChannelInput, setShowNewChannelInput] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [occupantsByChannel, setOccupantsByChannel] = useState<Record<string, ChannelOccupant[]>>({});
  const [copiedVoiceInvite, setCopiedVoiceInvite] = useState(false);

  useEffect(() => {
    const unsub = webrtcStage.subscribeChannelPresence(map => {
      setOccupantsByChannel(map);
    });
    return () => unsub();
  }, [activeSpace.id]);

  const spaceDocs = getDocumentsForSpace(activeSpace.id);
  const spaceChannels = getVoiceChannelsForSpace(activeSpace.id);

  const navItems: { view: WorkspaceView; label: string; icon: React.ReactNode }[] = [
    { view: 'editor', label: 'DOCS', icon: <FileText size={14} /> },
    { view: 'kanban', label: 'TASKS & CALENDAR', icon: <Kanban size={14} /> },
    { view: 'browser', label: 'BROWSER', icon: <Globe size={14} /> },
    { view: 'stage', label: 'STAGE', icon: <Radio size={14} /> },
    { view: 'copilot', label: 'WHITTY', icon: <Bot size={14} /> },
  ];

  const handleCreateNewDoc = () => {
    const doc = createDocument(activeSpace.id, 'UNTITLED_DOC', '', 'txt');
    setActiveDocumentId(doc.id);
    setActiveView('editor');
  };

  const handleSelectDoc = (id: string) => {
    setActiveDocumentId(id);
    setActiveView('editor');
  };

  if (isCollapsed) {
    return null;
  }

  return (
    <aside className="w-60 h-screen bg-[#0A0A0D] border-r border-[#222229] flex flex-col justify-between shrink-0 select-none">
      {/* Top Space Header & Channels */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {/* Clean Active Space Banner */}
        <div className="h-12 px-3 border-b border-[#222229] flex items-center justify-between gap-2 bg-[#0A0A0D] shrink-0">
          <button
            type="button"
            onClick={onManageSpaces}
            title="Manage Spaces"
            className="flex items-center gap-2 min-w-0 flex-1 text-left group rounded-lg py-1 px-1 -ml-1 hover:bg-[#16161B] transition-colors"
          >
            <span className="border border-[#FF5A1F]/40 group-hover:border-[#FF5A1F] bg-[#FF5A1F]/12 px-1.5 py-0.5 rounded-lg text-[11px] font-mono font-bold text-[#FF7847] shrink-0 transition-colors">
              {activeSpace.badge}
            </span>
            <span className="text-[13px] font-display font-bold text-[#FFFFFF] truncate tracking-tight">
              {activeSpace.name}
            </span>
          </button>

          <button
            type="button"
            onClick={onSoulClick}
            title="Inspect Space SOUL.MD System Prompt"
            className="interactive-press p-1.5 rounded-lg hover:bg-[#16161B] text-[#8A8A98] hover:text-[#FF5A1F] border border-transparent hover:border-[#2D2D36] transition-all shrink-0"
          >
            <Sparkles size={14} />
          </button>
        </div>

        {/* Navigation Views */}
        <nav className="p-2 space-y-1 shrink-0">
          <div className="px-2.5 py-1 text-[10px] font-mono font-bold text-[#6E6E7C] uppercase tracking-wider">
            VIEWS
          </div>
          {navItems.map(item => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                onClick={() => setActiveView(item.view)}
                {...cursorSpotlightProps}
                className={`cursor-spotlight interactive-press w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-sans font-semibold tracking-tight transition-all border ${
                  isActive
                    ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 wc-top-sheen shadow-xs'
                    : 'bg-transparent text-[#D4D4DD] border-transparent hover:text-[#FFFFFF] hover:bg-[#111115] hover:border-[#222229]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-[#FF5A1F]' : 'text-[#8A8A98]'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </div>
                {isActive && (
                  <span className="w-1.5 h-1.5 bg-[#FF5A1F] rounded-full shrink-0 shadow-[0_0_8px_rgba(255,90,31,0.85)]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Voice Channels Hierarchy */}
        <div className="px-2 shrink-0 border-t border-[#222229] pt-2">
          <div
            onClick={() => setVoiceExpanded(!voiceExpanded)}
            role="button"
            className="flex items-center justify-between px-2.5 py-1 rounded-lg text-xs text-[#6E6E7C] hover:text-[#FFFFFF] hover:bg-[#111115] cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-1.5 font-mono font-bold text-[10px] uppercase tracking-wider">
              {voiceExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Voice ({spaceChannels.length})</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setVoiceExpanded(true);
                setShowNewChannelInput(!showNewChannelInput);
              }}
              title="Create Voice Channel"
              className="hover:text-[#FF5A1F] p-1 text-[#8A8A98] hover:bg-[#16161B] rounded-md transition-colors"
            >
              <Plus size={13} />
            </button>
          </div>

          {showNewChannelInput && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (newChannelName.trim()) {
                  const created = addVoiceChannel(activeSpace.id, newChannelName.trim(), 8);
                  setActiveVoiceChannelId(created.id);
                  setStageConnected(true);
                  setActiveView('stage');
                  setNewChannelName('');
                  setShowNewChannelInput(false);
                }
              }}
              className="mt-1 px-1 flex gap-1"
            >
              <input
                type="text"
                autoFocus
                placeholder="Room name..."
                value={newChannelName}
                onChange={e => setNewChannelName(e.target.value)}
                className="flex-1 bg-[#050507] border border-[#2D2D36] rounded-lg px-2 py-1 text-[11px] text-[#FFFFFF] outline-none focus:border-[#FF5A1F]"
              />
              <button type="submit" className="px-2 py-1 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] text-[10px] font-bold">
                Add
              </button>
            </form>
          )}

          {voiceExpanded && (
            <div className="mt-1 space-y-0.5 max-h-56 overflow-y-auto pr-0.5 custom-scrollbar">
              {spaceChannels.map(ch => {
                const isJoined = (audioState.stageActive || activeView === 'stage') && activeVoiceChannelId === ch.id;
                const remoteOccs = (occupantsByChannel[ch.id] || []).filter(o => o.memberId !== activeMember.id);
                const fullList: ChannelOccupant[] = [
                  ...(isJoined
                    ? [{
                        memberId: activeMember.id,
                        name: activeMember.name,
                        badge: activeMember.badge,
                        channelId: ch.id,
                        spaceId: activeSpace.id,
                        isAudioActive: isMicOn && !audioState.muted && !isDeafened,
                        isVideoActive: false,
                        isScreenSharing: !!webrtcStage.getScreenStream(),
                        isDeafened
                      }]
                    : []),
                  ...remoteOccs
                ];

                return (
                  <div key={ch.id} className="space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVoiceChannelId(ch.id);
                        setStageConnected(true);
                        setActiveView('stage');
                      }}
                      {...cursorSpotlightProps}
                      className={`cursor-spotlight interactive-press w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between text-xs transition-all border ${
                        isJoined
                          ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                          : 'text-[#A8A8B4] border-transparent hover:text-[#FFFFFF] hover:bg-[#111115]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Volume2 size={13} className={isJoined ? 'text-[#FF5A1F] shrink-0' : 'text-[#8A8A98] shrink-0'} />
                        <span className="truncate">{ch.name}</span>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono shrink-0 ${
                        fullList.length > 0 ? 'bg-[#FF5A1F]/15 text-[#FF7847] border border-[#FF5A1F]/35' : 'text-[#6E6E7C]'
                      }`}>
                        {String(fullList.length).padStart(2, '0')}/{String(ch.capacity).padStart(2, '0')}
                      </span>
                    </button>

                    {fullList.length > 0 && (
                      <div className="pl-5 pr-1 space-y-0.5">
                        {fullList.map(occ => (
                          <div
                            key={`${ch.id}-${occ.memberId}`}
                            onClick={() => {
                              setActiveVoiceChannelId(ch.id);
                              setStageConnected(true);
                              setActiveView('stage');
                            }}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-[#16161B] text-[11px] cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-5 h-5 rounded-full bg-[#111115] border flex items-center justify-center text-[9px] font-mono font-bold text-[#FFFFFF] shrink-0 ${
                                occ.isAudioActive ? 'border-[#FF5A1F] ring-2 ring-[#FF5A1F]/30' : 'border-[#2D2D36]'
                              }`}>
                                {occ.badge}
                              </span>
                              <span className={`truncate ${occ.memberId === activeMember.id ? 'text-[#FFFFFF] font-semibold' : 'text-[#D4D4DD]'}`}>
                                {occ.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 text-[#8A8A98]">
                              {occ.isScreenSharing && <Monitor size={10} className="text-[#FF5A1F]" />}
                              {!occ.isAudioActive && <MicOff size={10} className="text-[#6E6E7C]" />}
                              {occ.isDeafened && <VolumeX size={10} className="text-red-400" />}
                            </div>
                          </div>
                        ))}

                        {isJoined && (
                          <button
                            type="button"
                            onClick={() => {
                              const url = `${window.location.origin}/#stage/${activeSpace.slug}/${ch.id}`;
                              navigator.clipboard?.writeText(url).catch(() => {});
                              setCopiedVoiceInvite(true);
                              setTimeout(() => setCopiedVoiceInvite(false), 1800);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[11px] text-[#8A8A98] hover:text-[#FFFFFF] hover:bg-[#16161B] transition-colors"
                          >
                            {copiedVoiceInvite ? <Check size={11} className="text-[#FF5A1F]" /> : <UserPlus size={11} />}
                            <span>{copiedVoiceInvite ? 'Invite copied' : 'Invite to Voice'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Document Tree Hierarchy */}
        <div className="mt-2 px-2 flex-1 flex flex-col min-h-0 border-t border-[#222229] pt-1.5">
          <div
            onClick={() => setDocsExpanded(!docsExpanded)}
            role="button"
            className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#6E6E7C] hover:text-[#FFFFFF] hover:bg-[#111115] cursor-pointer shrink-0 transition-colors"
          >
            <div className="flex items-center gap-1.5 font-mono font-bold text-[10px] uppercase tracking-wider">
              {docsExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Documents ({spaceDocs.length})</span>
            </div>
            <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
              <button
                onClick={() => setShowUploader(true)}
                className="hover:text-[#FF5A1F] p-1 text-[#8A8A98] hover:bg-[#16161B] rounded-md border border-transparent hover:border-[#2D2D36] transition-colors"
                title="Upload Files (.md, .py, .ts, .json, .csv...)"
              >
                <UploadCloud size={13} />
              </button>
              <button
                onClick={handleCreateNewDoc}
                className="hover:text-[#FF5A1F] p-1 text-[#8A8A98] hover:bg-[#16161B] rounded-md border border-transparent hover:border-[#2D2D36] transition-colors"
                title="New Document"
              >
                <Plus size={13} />
              </button>
            </div>
          </div>

          {docsExpanded && (
            <div className="mt-1 flex-1 overflow-y-auto space-y-1 pr-0.5 custom-scrollbar">
              {spaceDocs.length === 0 ? (
                <div className="px-3 py-4 text-xs text-[#8A8A98] rounded-xl border border-dashed border-[#222229] bg-[#101014] text-center my-1">
                  No documents yet
                </div>
              ) : (
                spaceDocs.map(doc => {
                  const isDocActive = activeView === 'editor' && doc.id === activeDocumentId;
                  const formatBadge = FORMAT_BADGES[doc.format] || doc.format.toUpperCase();
                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleSelectDoc(doc.id)}
                      {...cursorSpotlightProps}
                      className={`cursor-spotlight group px-2.5 py-1.5 rounded-xl cursor-pointer flex items-center justify-between transition-all text-xs ${
                        isDocActive
                          ? 'bg-[#16161B] text-[#FFFFFF] font-semibold border border-[#FF5A1F]/45 shadow-xs'
                          : 'text-[#D4D4DD] hover:text-[#FFFFFF] hover:bg-[#111115] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold border shrink-0 ${
                          isDocActive
                            ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                            : 'bg-[#101014] text-[#8A8A98] border-[#2D2D36]'
                        }`}>
                          {formatBadge}
                        </span>
                        <span className="truncate">{doc.title}</span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteDocument(doc.id);
                        }}
                        title="Delete Document"
                        className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 hover:text-red-400 p-1 text-[#8A8A98] transition-opacity shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Persistent Voice & User Pod */}
      <VoicePod onUserClick={onUserClick} onAssistantClick={onAssistantClick} />

      {/* Document Uploader Modal */}
      <DocumentUploader isOpen={showUploader} onClose={() => setShowUploader(false)} />
    </aside>
  );
};
