import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { useAudio } from '../../context/AudioContext';
import { WorkspaceView } from '../../types';
import { FORMAT_BADGES } from '../../services/documentParser';
import { WhittyAiLogo } from '../common/WhittyAiLogo';
import {
  Hash,
  Calendar,
  Globe,
  Radio,
  Volume2,
  Plus,
  X,
  Sparkles,
  FileText,
  Trash2
} from 'lucide-react';

interface MobileChannelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSpaceManager: () => void;
}

/**
 * Discord Mobile iOS slide-over Server Rail + Channels & Documents drawer.
 * Supports creating and deleting voice channels directly from mobile.
 */
export const MobileChannelDrawer: React.FC<MobileChannelDrawerProps> = ({
  isOpen,
  onClose,
  onOpenSpaceManager
}) => {
  const {
    spaces,
    activeSpace,
    activeSpaceId,
    setActiveSpaceId,
    isAdmin,
    activeView,
    setActiveView,
    getVoiceChannelsForSpace,
    activeVoiceChannelId,
    setActiveVoiceChannelId,
    addVoiceChannel,
    deleteVoiceChannel,
    setStageConnected,
    audioState
  } = useWorkspace();
  const { getDocumentsForSpace, activeDocumentId, setActiveDocumentId } = useDocuments();
  const { isMicOn } = useAudio();
  const [showNewChannelInput, setShowNewChannelInput] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');

  if (!isOpen) return null;

  const spaceDocs = getDocumentsForSpace(activeSpace.id);
  const spaceChannels = getVoiceChannelsForSpace(activeSpace.id);

  const navItems: { view: WorkspaceView; label: string; icon: React.ReactNode }[] = [
    { view: 'copilot', label: 'WHITTY', icon: <WhittyAiLogo size={19} /> },
    { view: 'editor', label: 'DOCS', icon: <Hash size={17} /> },
    { view: 'kanban', label: 'TASKS & CALENDAR', icon: <Calendar size={17} /> },
    { view: 'browser', label: 'BROWSER', icon: <Globe size={17} /> },
    { view: 'stage', label: 'STAGE', icon: <Radio size={17} /> }
  ];

  const handleSelectView = (view: WorkspaceView) => {
    setActiveView(view);
    onClose();
  };

  const handleJoinVoice = (channelId: string) => {
    setActiveVoiceChannelId(channelId);
    setStageConnected(true);
    setActiveView('stage');
    onClose();
  };

  const handleOpenDoc = (docId: string) => {
    setActiveDocumentId(docId);
    setActiveView('editor');
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#050507]/80 backdrop-blur-sm flex animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-[90vw] max-w-[360px] h-full bg-[#050507] flex shadow-2xl border-r border-[#24242E] overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        {/* Left Server Pill Rail (Discord iOS style) */}
        <div className="w-[72px] bg-[#050507] py-3.5 flex flex-col items-center gap-3 border-r border-[#181820] shrink-0 overflow-y-auto no-scrollbar">
          {spaces.map(space => {
            const isActive = space.id === activeSpaceId;
            return (
              <div key={space.id} className="relative w-full flex items-center justify-center">
                {isActive && (
                  <span className="absolute left-0 w-1.5 h-9 rounded-r-full bg-[#FF5A1F]" />
                )}
                <button
                  type="button"
                  onClick={() => setActiveSpaceId(space.id)}
                  className={`w-[52px] h-[52px] flex items-center justify-center text-[13px] font-mono font-bold border transition-all ${
                    isActive
                      ? 'rounded-[16px] bg-[#FF5A1F] text-[#050507] border-[#FF7847] shadow-[0_0_14px_rgba(255,90,31,0.35)]'
                      : 'rounded-[26px] bg-[#14141A] text-[#D4D4DD] border-[#262632]'
                  }`}
                >
                  {space.badge}
                </button>
              </div>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSpaceManager();
              }}
              title="Manage Spaces"
              className="w-[52px] h-[52px] rounded-[26px] bg-[#121218] border border-dashed border-[#2E2E3A] text-[#FF7847] flex items-center justify-center"
            >
              <Plus size={20} />
            </button>
          )}
        </div>

        {/* Right Channel List for Selected Space */}
        <div className="flex-1 bg-[#0C0C11] rounded-tl-2xl flex flex-col min-w-0 overflow-hidden">
          <div className="h-14 px-4 border-b border-[#1A1A23] flex items-center justify-between shrink-0">
            <div className="min-w-0">
              <div className="text-[15px] font-display font-bold text-[#FFFFFF] truncate">
                {activeSpace.name}
              </div>
              <div className="text-[11px] font-mono text-[#7A7A86] flex items-center gap-1">
                <Sparkles size={11} className="text-[#FF5A1F]" />
                <span>{isMicOn && !audioState.muted ? 'Voice Ready' : 'Standby'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-[#16161E] text-[#8A8A98] hover:text-[#FFFFFF]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-5 custom-scrollbar">
            {/* Channels */}
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C]">
                Text Channels
              </div>
              {navItems.map(item => {
                const isActive = activeView === item.view;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => handleSelectView(item.view)}
                    className={`w-full px-3.5 py-3 rounded-xl flex items-center justify-between text-[13px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[#1A1A23] text-[#FFFFFF] border border-[#FF5A1F]/40'
                        : 'text-[#9A9AA8] hover:bg-[#14141B] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={isActive ? 'text-[#FF5A1F]' : 'text-[#6E6E7C]'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {isActive && <span className="w-2 h-2 rounded-full bg-[#FF5A1F]" />}
                  </button>
                );
              })}
            </div>

            {/* Voice Channels with Add & Remove */}
            <div className="space-y-1.5">
              <div className="px-2 flex items-center justify-between text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C]">
                <span>Voice Channels ({spaceChannels.length})</span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowNewChannelInput(prev => !prev)}
                    title="Create Voice Channel"
                    className="p-1.5 rounded-lg bg-[#16161E] text-[#FF7847] hover:text-[#FFFFFF]"
                  >
                    <Plus size={14} />
                  </button>
                )}
              </div>

              {isAdmin && showNewChannelInput && (
                <form
                  onSubmit={e => {
                    e.preventDefault();
                    if (newChannelName.trim()) {
                      const created = addVoiceChannel(activeSpace.id, newChannelName.trim(), 8);
                      if (created) {
                        setActiveVoiceChannelId(created.id);
                        setStageConnected(true);
                        setActiveView('stage');
                      }
                      setNewChannelName('');
                      setShowNewChannelInput(false);
                      onClose();
                    }
                  }}
                  className="px-1 flex gap-1.5 pb-1"
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder="New room name..."
                    value={newChannelName}
                    onChange={e => setNewChannelName(e.target.value)}
                    className="flex-1 bg-[#050507] border border-[#2D2D36] rounded-xl px-3 py-2 text-xs text-[#FFFFFF] outline-none focus:border-[#FF5A1F]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-[#FF5A1F] text-[#050507] text-xs font-bold"
                  >
                    Add
                  </button>
                </form>
              )}

              {spaceChannels.map(ch => {
                const isJoined = (audioState.stageActive || activeView === 'stage') && activeVoiceChannelId === ch.id;
                return (
                  <div key={ch.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleJoinVoice(ch.id)}
                      className={`flex-1 min-w-0 px-3.5 py-3 rounded-xl flex items-center justify-between text-[13px] transition-colors ${
                        isJoined
                          ? 'bg-[#FF5A1F]/15 text-[#FFFFFF] border border-[#FF5A1F]/45 font-semibold'
                          : 'text-[#9A9AA8] hover:bg-[#14141B] hover:text-[#FFFFFF]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Volume2 size={16} className={isJoined ? 'text-[#FF5A1F]' : 'text-[#6E6E7C]'} />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#787886] shrink-0">
                        {isJoined ? '01' : '00'}/{String(ch.capacity).padStart(2, '0')}
                      </span>
                    </button>

                    {isAdmin && spaceChannels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteVoiceChannel(ch.id)}
                        title="Remove Voice Channel"
                        aria-label={`Remove ${ch.name}`}
                        className="p-2.5 rounded-xl bg-[#14141B] border border-[#24242E] text-[#8A8A98] hover:text-red-400 shrink-0"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Documents Quick Access */}
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#6E6E7C]">
                Documents ({spaceDocs.length})
              </div>
              {spaceDocs.map(doc => {
                const isDocActive = activeView === 'editor' && doc.id === activeDocumentId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => handleOpenDoc(doc.id)}
                    className={`w-full px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-[13px] text-left transition-colors ${
                      isDocActive
                        ? 'bg-[#1A1A23] text-[#FFFFFF] font-semibold'
                        : 'text-[#9A9AA8] hover:bg-[#14141B] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <FileText size={15} className={isDocActive ? 'text-[#FF5A1F]' : 'text-[#6E6E7C]'} />
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#14141B] border border-[#242430] text-[#FF7847] font-bold">
                      {FORMAT_BADGES[doc.format] || doc.format.toUpperCase()}
                    </span>
                    <span className="truncate">{doc.title}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
