import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Space } from '../../types';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import { X, Sparkles, Copy, Trash2, Plus, Check, Compass, Lock } from 'lucide-react';

export const SpaceManagerModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { spaces, activeSpace, activeSpaceId, setActiveSpaceId, addSpace, updateSpace, deleteSpace, duplicateSpace, isAdmin } = useWorkspace();

  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(activeSpaceId);
  const [activeTab, setActiveTab] = useState<'general' | 'soul' | 'danger' | 'create'>('general');

  // Space Edit Form State
  const currentSpace = spaces.find(s => s.id === selectedSpaceId) || activeSpace;
  const [editName, setEditName] = useState(currentSpace.name);
  const [editBadge, setEditBadge] = useState(currentSpace.badge);
  const [editDesc, setEditDesc] = useState(currentSpace.description);
  const [editSoul, setEditSoul] = useState(currentSpace.soulMd);
  const [saveFeedback, setSaveFeedback] = useState(false);

  // New Space Form State
  const [newName, setNewName] = useState('');
  const [newBadge, setNewBadge] = useState('');
  const [newDesc, setNewDesc] = useState('');

  // Sync edit state on space select
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    handleSelectSpace(activeSpace);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  const handleSelectSpace = (space: Space) => {
    setSelectedSpaceId(space.id);
    setEditName(space.name);
    setEditBadge(space.badge);
    setEditDesc(space.description);
    setEditSoul(space.soulMd);
    setConfirmDelete(false);
    setActiveTab('general');
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    updateSpace(currentSpace.id, {
      name: editName,
      badge: editBadge.toUpperCase().slice(0, 2),
      description: editDesc
    });
    setSaveFeedback(true);
    setTimeout(() => setSaveFeedback(false), 2000);
  };

  const handleSaveSoul = () => {
    if (!isAdmin) return;
    updateSpace(currentSpace.id, {
      soulMd: editSoul
    });
    setSaveFeedback(true);
    setTimeout(() => setSaveFeedback(false), 2000);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newName.trim()) return;
    const created = addSpace(
      newName.trim(),
      newDesc.trim() || 'Custom workspace space.',
      newBadge.trim() || newName.slice(0, 2)
    );
    setNewName('');
    setNewBadge('');
    setNewDesc('');
    if (created) handleSelectSpace(created);
  };

  const handleDuplicate = () => {
    if (!isAdmin) return;
    const cloned = duplicateSpace(currentSpace.id);
    if (cloned) {
      handleSelectSpace(cloned);
    }
  };

  const handleDelete = () => {
    if (!isAdmin || spaces.length <= 1) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    const nextSpace = spaces.find(s => s.id !== currentSpace.id) || spaces[0];
    deleteSpace(currentSpace.id);
    setConfirmDelete(false);
    setSelectedSpaceId(nextSpace.id);
    handleSelectSpace(nextSpace);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] h-[640px] bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="h-13 border-b border-[#222229] px-5 flex items-center justify-between bg-[#141418] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass size={15} className="text-[#FF5A1F] shrink-0" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] truncate">SPACE MANAGER</span>
            <span className="text-[11px] font-mono text-[#FF7847]">({spaces.length} ACTIVE)</span>
          </div>
          <button
            onClick={onClose}
            className="text-[#8A8A98] hover:text-[#FFFFFF] p-1.5 rounded-xl hover:bg-[#1E1E25] transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* 2-Column Split Workspace */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Column: Spaces List */}
          <div className="w-full sm:w-68 border-b sm:border-b-0 sm:border-r border-[#222229] bg-[#0A0A0D] flex flex-col justify-between shrink-0 max-h-48 sm:max-h-none">
            <div className="px-3.5 py-2.5 border-b border-[#222229] flex items-center justify-between text-[11px] font-mono text-[#8A8A98]">
              <span>SPACES</span>
              {isAdmin ? (
                <button
                  onClick={() => setActiveTab('create')}
                  className="hover:text-[#FF5A1F] flex items-center gap-1 font-bold transition-colors"
                >
                  <Plus size={12} />
                  <span>NEW</span>
                </button>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-[#6E6E7C]">
                  <Lock size={10} />
                  <span>READ-ONLY</span>
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {spaces.map(s => {
                const isSelected = s.id === currentSpace.id;
                const isCurrentActive = s.id === activeSpaceId;
                return (
                  <div
                    key={s.id}
                    onClick={() => handleSelectSpace(s)}
                    {...cursorSpotlightProps}
                    className={`cursor-spotlight p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45'
                        : 'bg-transparent text-[#A8A8B4] border-transparent hover:border-[#2D2D36] hover:bg-[#111115] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold border ${
                        isSelected ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]' : 'bg-[#16161B] text-[#FFFFFF] border-[#2D2D36]'
                      }`}>
                        {s.badge}
                      </span>
                      <div className="truncate">
                        <div className="truncate font-bold text-[#FFFFFF]">{s.name}</div>
                        <div className="text-[11px] text-[#6E6E7C] truncate">{s.description}</div>
                      </div>
                    </div>
                    {isCurrentActive && (
                      <span className="w-2 h-2 rounded-full bg-[#FF5A1F] shrink-0" title="Active Space" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Switch Button at base */}
            <div className="p-2.5 border-t border-[#222229] bg-[#0A0A0D]">
              <button
                onClick={() => {
                  setActiveSpaceId(currentSpace.id);
                  onClose();
                }}
                className="w-full py-2 rounded-xl bg-[#16161B] hover:bg-[#FF5A1F] text-[#FFFFFF] border border-[#2D2D36] hover:border-[#FF7847] text-xs font-bold transition-all text-center tracking-wider interactive-press"
              >
                SWITCH TO SPACE
              </button>
            </div>
          </div>

          {/* Right Column: Space Configuration & SOUL.MD */}
          <div className="flex-1 flex flex-col bg-[#050507] overflow-hidden">
            {activeTab === 'create' && isAdmin ? (
              /* Create Space Form */
              <div className="p-6 overflow-y-auto flex-1 flex flex-col justify-between custom-scrollbar">
                <div>
                  <div className="pb-3 border-b border-[#222229] mb-4">
                    <h2 className="text-sm font-display font-bold text-[#FFFFFF] tracking-wider uppercase">Create Space</h2>
                    <p className="text-xs text-[#8A8A98] mt-1">Isolated docs, SOUL.MD system prompt, tasks, and browser tabs.</p>
                  </div>

                  <form onSubmit={handleCreate} id="create-space-form" className="space-y-4 max-w-lg text-xs">
                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">SPACE TITLE</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. SignBridge Vision Engine"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">2-LETTER BADGE</label>
                      <input
                        type="text"
                        maxLength={2}
                        placeholder="e.g. SB"
                        value={newBadge}
                        onChange={e => setNewBadge(e.target.value.toUpperCase())}
                        className="w-24 bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] font-mono outline-none uppercase font-bold"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">DOMAIN DESCRIPTION</label>
                      <textarea
                        rows={3}
                        placeholder="High-frame-rate gesture recognition and video streaming..."
                        value={newDesc}
                        onChange={e => setNewDesc(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] outline-none resize-none"
                      />
                    </div>
                  </form>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-[#222229]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('general')}
                    className="px-3.5 py-2 rounded-xl border border-[#2D2D36] text-[#A8A8B4] text-xs hover:text-[#FFFFFF] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="create-space-form"
                    className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
                  >
                    Create Space
                  </button>
                </div>
              </div>
            ) : (
              /* Config Tabs */
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Tabs Strip */}
                <div className="h-11 border-b border-[#222229] bg-[#0A0A0D] px-4 flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setActiveTab('general')}
                    className={`px-3 py-1 rounded-lg text-xs border transition-all ${
                      activeTab === 'general'
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                        : 'border-transparent text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    General
                  </button>
                  <button
                    onClick={() => setActiveTab('soul')}
                    className={`px-3 py-1 rounded-lg text-xs border transition-all flex items-center gap-1.5 ${
                      activeTab === 'soul'
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                        : 'border-transparent text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Sparkles size={12} className={activeTab === 'soul' ? 'text-[#FF5A1F]' : ''} />
                    <span>SOUL.MD Prompt</span>
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => setActiveTab('danger')}
                      className={`px-3 py-1 rounded-lg text-xs border transition-all ${
                        activeTab === 'danger'
                          ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                          : 'border-transparent text-[#8A8A98] hover:text-[#FFFFFF]'
                      }`}
                    >
                      Actions
                    </button>
                  )}

                  {!isAdmin && (
                    <span className="ml-auto text-[10px] font-mono text-[#6E6E7C] flex items-center gap-1">
                      <Lock size={10} />
                      <span>ADMIN ONLY EDIT</span>
                    </span>
                  )}

                  {saveFeedback && (
                    <span className="ml-auto text-[11px] text-[#FF5A1F] font-semibold flex items-center gap-1 font-mono">
                      <Check size={12} strokeWidth={3} />
                      <span>SAVED</span>
                    </span>
                  )}
                </div>

                {/* Tab 1: General */}
                {activeTab === 'general' && (
                  <form onSubmit={handleSaveGeneral} className="p-6 space-y-4 max-w-lg text-xs overflow-y-auto flex-1 custom-scrollbar">
                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">SPACE NAME</label>
                      <input
                        type="text"
                        value={editName}
                        disabled={!isAdmin}
                        onChange={e => setEditName(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-65 rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">BADGE</label>
                      <input
                        type="text"
                        maxLength={2}
                        value={editBadge}
                        disabled={!isAdmin}
                        onChange={e => setEditBadge(e.target.value.toUpperCase())}
                        className="w-20 bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-65 rounded-xl p-2.5 text-[#FFFFFF] font-mono outline-none uppercase font-bold text-center"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">DESCRIPTION</label>
                      <textarea
                        rows={3}
                        value={editDesc}
                        disabled={!isAdmin}
                        onChange={e => setEditDesc(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-65 rounded-xl p-2.5 text-[#FFFFFF] outline-none resize-none"
                      />
                    </div>

                    {isAdmin && (
                      <div className="pt-2">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
                        >
                          Save Changes
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {/* Tab 2: SOUL.MD */}
                {activeTab === 'soul' && (
                  <div className="p-5 flex-1 flex flex-col overflow-hidden">
                    <div className="flex items-center justify-between pb-2.5 text-xs">
                      <span className="text-[#A8A8B4]">System Prompt (injected into Whitty AI &amp; Local RAG)</span>
                      <span className="text-[11px] font-mono text-[#FF7847]">
                        {editSoul.split(/\s+/).filter(Boolean).length} words · {editSoul.length} chars
                      </span>
                    </div>

                    <textarea
                      value={editSoul}
                      readOnly={!isAdmin}
                      onChange={e => isAdmin && setEditSoul(e.target.value)}
                      placeholder="# SOUL.MD // Instructions for this space..."
                      className="flex-1 bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-2xl p-3.5 text-xs font-mono text-[#FFFFFF] outline-none resize-none leading-relaxed custom-scrollbar"
                    />

                    {isAdmin && (
                      <div className="flex justify-end gap-2 pt-3 shrink-0">
                        <button
                          type="button"
                          onClick={handleSaveSoul}
                          className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
                        >
                          Save SOUL.MD
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Danger & Actions */}
                {activeTab === 'danger' && (
                  <div className="p-6 space-y-5 text-xs max-w-lg overflow-y-auto custom-scrollbar">
                    <div className="rounded-2xl border border-[#222229] bg-[#101014] p-4">
                      <div className="flex items-center gap-2 font-bold text-[#FFFFFF] mb-1">
                        <Copy size={14} className="text-[#FF5A1F]" />
                        <span>Duplicate Space</span>
                      </div>
                      <p className="text-xs text-[#8A8A98] mb-3">
                        Clone metadata and SOUL.MD prompt into a new independent space.
                      </p>
                      <button
                        type="button"
                        onClick={handleDuplicate}
                        className="px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] text-[#FFFFFF] border border-[#2D2D36] hover:border-[#FF5A1F] font-medium transition-colors interactive-press"
                      >
                        Duplicate This Space
                      </button>
                    </div>

                    <div className="rounded-2xl border border-[#222229] bg-[#101014] p-4">
                      <div className="flex items-center gap-2 font-bold text-[#FFFFFF] mb-1">
                        <Trash2 size={14} className="text-red-400" />
                        <span>Delete Space</span>
                      </div>
                      <p className="text-xs text-[#8A8A98] mb-3">
                        Permanently remove this space. At least one space must remain.
                      </p>
                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={spaces.length <= 1}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all interactive-press ${
                          spaces.length <= 1
                            ? 'opacity-30 cursor-not-allowed border-[#222229] text-[#6E6E7C]'
                            : confirmDelete
                            ? 'border-red-500/70 bg-red-500/20 text-red-200'
                            : 'border-[#2D2D36] bg-[#050507] text-[#FFFFFF] hover:bg-red-600 hover:border-red-500'
                        }`}
                      >
                        {spaces.length <= 1
                          ? 'Cannot Delete Last Space'
                          : confirmDelete
                          ? 'Click Again to Confirm Delete'
                          : 'Delete This Space'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
