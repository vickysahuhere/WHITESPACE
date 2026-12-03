import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useChat } from '../../context/ChatContext';
import { Member } from '../../types';
import { appwriteSync } from '../../services/appwriteSync';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  Users,
  X,
  Plus,
  Check,
  Copy,
  Trash2,
  Cpu,
  FileText,
  RotateCcw,
  ShieldCheck,
  Mail,
  Lock,
  LogOut
} from 'lucide-react';

interface MemberManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MemberManagerModal: React.FC<MemberManagerModalProps> = ({ isOpen, onClose }) => {
  const {
    members,
    activeMember,
    activeMemberId,
    setActiveMemberId,
    addMember,
    updateMember,
    deleteMember,
    duplicateMember,
    activeSpace,
    isAdmin,
    isImpersonating,
    returnToAdminSeat,
    authUser,
    signOutSession
  } = useWorkspace();

  const { clearMessages } = useChat();

  const [selectedMemberId, setSelectedMemberId] = useState<string>(activeMemberId);
  const [activeTab, setActiveTab] = useState<'profile' | 'actions' | 'create'>('profile');

  const currentMember = members.find(m => m.id === selectedMemberId) || activeMember;

  // Edit Profile Form State
  const [editName, setEditName] = useState(currentMember.name);
  const [editBadge, setEditBadge] = useState(currentMember.badge);
  const [editRole, setEditRole] = useState(currentMember.role);
  const [editHardware, setEditHardware] = useState(currentMember.hardware);
  const [editEmail, setEditEmail] = useState(currentMember.email || '');
  const [editInstructions, setEditInstructions] = useState(currentMember.instructions);
  const [saveFeedback, setSaveFeedback] = useState(false);

  // New Member Form State
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newHardware, setNewHardware] = useState('');
  const [newInstructions, setNewInstructions] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearedFeedback, setClearedFeedback] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    handleSelectMember(activeMember);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose, activeMemberId]);

  const canEditSelectedProfile = isAdmin || currentMember.id === activeMember.id;
  const canClearSelectedChat = isAdmin || currentMember.id === activeMember.id;

  const handleSelectMember = (member: Member) => {
    setSelectedMemberId(member.id);
    setEditName(member.name);
    setEditBadge(member.badge);
    setEditRole(member.role);
    setEditHardware(member.hardware);
    setEditEmail(member.email || '');
    setEditInstructions(member.instructions);
    setConfirmDelete(false);
    setConfirmClear(false);
    setActiveTab('profile');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditSelectedProfile) return;
    updateMember(currentMember.id, {
      name: editName.trim() || currentMember.name,
      badge: editBadge.toUpperCase().slice(0, 2) || currentMember.badge,
      role: isAdmin ? editRole.toUpperCase().trim() || currentMember.role : currentMember.role,
      hardware: editHardware.trim(),
      email: isAdmin ? editEmail.trim() || currentMember.email : currentMember.email,
      instructions: editInstructions.trim()
    });
    setSaveFeedback(true);
    setTimeout(() => setSaveFeedback(false), 2000);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newName.trim()) return;
    const created = addMember(
      newName.trim(),
      newRole.trim() || 'CORE // MEMBER',
      newHardware.trim() || '',
      newInstructions.trim() || ''
    );
    setNewName('');
    setNewRole('');
    setNewHardware('');
    setNewInstructions('');
    if (created) handleSelectMember(created);
  };

  const handleDuplicate = () => {
    if (!isAdmin) return;
    const cloned = duplicateMember(currentMember.id);
    if (cloned) {
      handleSelectMember(cloned);
    }
  };

  const handleDelete = () => {
    if (!isAdmin || members.length <= 1 || !currentMember.isCustom || currentMember.id === 'user_vicky') return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    const nextMember = members.find(m => m.id !== currentMember.id) || members[0];
    deleteMember(currentMember.id);
    setConfirmDelete(false);
    setSelectedMemberId(nextMember.id);
    handleSelectMember(nextMember);
  };

  const handleClearChat = () => {
    if (!canClearSelectedChat) return;
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    clearMessages(currentMember.id, activeSpace.id);
    setConfirmClear(false);
    setClearedFeedback(true);
    setTimeout(() => setClearedFeedback(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] h-[660px] bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Top Header */}
        <div className="h-13 border-b border-[#222229] px-5 flex items-center justify-between bg-[#141418] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Users size={15} className="text-[#FF5A1F] shrink-0" />
            <span className="text-xs font-display font-bold tracking-wider text-[#FFFFFF] truncate">MEMBER SESSIONS // TEAM PERSONALIZATION</span>
            <span className="text-[11px] font-mono text-[#FF7847] hidden sm:inline">({members.length} MEMBERS REGISTERED)</span>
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
          {/* Left Column: Member Roster */}
          <div className="w-full sm:w-68 border-b sm:border-b-0 sm:border-r border-[#222229] bg-[#0A0A0D] flex flex-col justify-between shrink-0 max-h-48 sm:max-h-none">
            <div className="px-3.5 py-2.5 border-b border-[#222229] flex items-center justify-between text-[11px] font-mono text-[#8A8A98]">
              <span>TEAM ROSTER</span>
              {isAdmin ? (
                <button
                  onClick={() => setActiveTab('create')}
                  className="hover:text-[#FF5A1F] flex items-center gap-1 font-bold transition-colors"
                >
                  <Plus size={12} />
                  <span>ADD USER</span>
                </button>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-[#6E6E7C]">
                  <Lock size={10} />
                  <span>LOCKED</span>
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
              {members.map(m => {
                const isSelected = m.id === currentMember.id;
                const isCurrentActive = m.id === activeMemberId;
                return (
                  <div
                    key={m.id}
                    onClick={() => handleSelectMember(m)}
                    {...cursorSpotlightProps}
                    className={`cursor-spotlight p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45'
                        : 'bg-transparent text-[#A8A8B4] border-transparent hover:border-[#2D2D36] hover:bg-[#111115] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-mono font-bold border shrink-0 ${
                        isSelected
                          ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                          : 'bg-[#16161B] text-[#FFFFFF] border-[#2D2D36]'
                      }`}>
                        {m.badge}
                      </span>
                      <div className="truncate">
                        <div className="truncate font-bold text-[#FFFFFF]">{m.name}</div>
                        <div className="text-[11px] text-[#6E6E7C] truncate">{m.role}</div>
                      </div>
                    </div>
                    {isCurrentActive && (
                      <span className="border border-[#FF7847] px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#FF5A1F] text-[#FFFFFF] shrink-0 font-mono">
                        ACTIVE
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Admin Switch / Member Session Footer */}
            <div className="p-2.5 border-t border-[#222229] bg-[#0A0A0D] space-y-2">
              {isAdmin ? (
                <>
                  {currentMember.id !== activeMember.id && (
                    <button
                      onClick={() => {
                        setActiveMemberId(currentMember.id);
                        onClose();
                      }}
                      className="w-full py-2 rounded-xl bg-[#16161B] hover:bg-[#FF5A1F] text-[#FFFFFF] border border-[#2D2D36] hover:border-[#FF7847] text-xs font-bold transition-all text-center tracking-wider interactive-press"
                    >
                      IMPERSONATE {currentMember.name.toUpperCase()}
                    </button>
                  )}
                  {isImpersonating && (
                    <button
                      onClick={() => {
                        returnToAdminSeat();
                        onClose();
                      }}
                      className="w-full py-2 rounded-xl bg-[#FF5A1F] text-[#050507] text-xs font-bold transition-all text-center tracking-wider"
                    >
                      RETURN TO ADMIN SEAT
                    </button>
                  )}
                </>
              ) : (
                <div className="px-2.5 py-2 rounded-xl bg-[#121218] border border-[#242430] text-[10px] font-mono text-[#8A8A98] flex items-center gap-1.5">
                  <Lock size={11} className="text-[#FF5A1F] shrink-0" />
                  <span className="truncate">SESSION LOCKED TO {activeMember.badge}</span>
                </div>
              )}

              {authUser && (
                <button
                  type="button"
                  onClick={() => {
                    void signOutSession();
                    onClose();
                  }}
                  className="w-full py-2 rounded-xl bg-[#14141A] hover:bg-red-500/15 hover:text-red-300 hover:border-red-500/40 text-[#D4D4DD] border border-[#262630] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogOut size={13} />
                  <span>SIGN OUT ACCOUNT</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Member Profile & Personal Instructions */}
          <div className="flex-1 flex flex-col bg-[#050507] overflow-hidden">
            {activeTab === 'create' && isAdmin ? (
              /* Create Member Form */
              <div className="p-6 overflow-y-auto flex-1 flex flex-col justify-between custom-scrollbar">
                <div>
                  <div className="pb-3 border-b border-[#222229] mb-4">
                    <h2 className="text-sm font-display font-bold text-[#FFFFFF] tracking-wider uppercase">
                      Register Team Member
                    </h2>
                    <p className="text-xs text-[#8A8A98] mt-1">
                      Isolated chat history, personal AI profile, and hardware context.
                    </p>
                  </div>

                  <form onSubmit={handleCreate} id="create-member-form" className="space-y-4 max-w-lg text-xs">
                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">FULL NAME</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Elena Rostova"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">ROLE / TITLE</label>
                      <input
                        type="text"
                        placeholder="e.g. COMPILER OPTIMIZATION ENG"
                        value={newRole}
                        onChange={e => setNewRole(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">HARDWARE / TECH STACK</label>
                      <input
                        type="text"
                        placeholder="e.g. Windows 11 // RTX 4090 // Node 20"
                        value={newHardware}
                        onChange={e => setNewHardware(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] font-mono outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">PERSONAL SYSTEM INSTRUCTIONS</label>
                      <textarea
                        rows={3}
                        placeholder="Personal AI directives (e.g. Always generate strict TypeScript)..."
                        value={newInstructions}
                        onChange={e => setNewInstructions(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2.5 text-[#FFFFFF] outline-none resize-none"
                      />
                    </div>
                  </form>
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-[#222229]">
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="px-3.5 py-2 rounded-xl border border-[#2D2D36] text-[#A8A8B4] text-xs hover:text-[#FFFFFF] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="create-member-form"
                    className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
                  >
                    Register Member
                  </button>
                </div>
              </div>
            ) : (
              /* Config Tabs */
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Tabs Strip */}
                <div className="h-11 border-b border-[#222229] bg-[#0A0A0D] px-4 flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setActiveTab('profile')}
                    className={`px-3 py-1 rounded-lg text-xs border transition-all ${
                      activeTab === 'profile'
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                        : 'border-transparent text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    Profile &amp; Hardware
                  </button>
                  <button
                    onClick={() => setActiveTab('actions')}
                    className={`px-3 py-1 rounded-lg text-xs border transition-all ${
                      activeTab === 'actions'
                        ? 'bg-[#16161B] text-[#FFFFFF] border-[#FF5A1F]/45 font-semibold'
                        : 'border-transparent text-[#8A8A98] hover:text-[#FFFFFF]'
                    }`}
                  >
                    Session Actions
                  </button>

                  {appwriteSync.isMemberAdminProfile(currentMember) && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FF5A1F] text-[#FFFFFF] font-bold flex items-center gap-1">
                      <ShieldCheck size={11} />
                      <span>ADMIN</span>
                    </span>
                  )}

                  {!canEditSelectedProfile && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#16161B] border border-[#2D2D36] text-[#8A8A98] font-mono flex items-center gap-1">
                      <Lock size={10} />
                      <span>READ-ONLY</span>
                    </span>
                  )}

                  {saveFeedback && (
                    <span className="ml-auto text-[11px] text-[#FF5A1F] font-semibold flex items-center gap-1 font-mono">
                      <Check size={12} strokeWidth={3} />
                      <span>SAVED</span>
                    </span>
                  )}
                </div>

                {/* Tab 1: Profile Customization */}
                {activeTab === 'profile' && (
                  <form onSubmit={handleSaveProfile} className="p-6 space-y-4 max-w-xl text-xs overflow-y-auto flex-1 custom-scrollbar">
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2">
                        <label className="block text-[#A8A8B4] mb-1.5 font-medium">MEMBER NAME</label>
                        <input
                          type="text"
                          value={editName}
                          disabled={!canEditSelectedProfile}
                          onChange={e => setEditName(e.target.value)}
                          className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[#A8A8B4] mb-1.5 font-medium">BADGE</label>
                        <input
                          type="text"
                          maxLength={2}
                          value={editBadge}
                          disabled={!canEditSelectedProfile}
                          onChange={e => setEditBadge(e.target.value.toUpperCase())}
                          className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-2.5 text-[#FFFFFF] font-mono outline-none uppercase font-bold text-center"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[#A8A8B4] mb-1.5 font-medium flex items-center gap-1.5">
                        <Mail size={12} className="text-[#FF5A1F]" />
                        <span>EMAIL ADDRESS</span>
                        {!isAdmin && <span className="text-[10px] text-[#6E6E7C] font-mono">(Update via Cloud Sync)</span>}
                      </label>
                      <input
                        type="email"
                        value={editEmail}
                        disabled={!isAdmin}
                        onChange={e => setEditEmail(e.target.value)}
                        placeholder="member@whitecollars.os"
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-2.5 text-[#FFFFFF] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#A8A8B4] mb-1.5 font-medium">ENGINEERING ROLE</label>
                      <input
                        type="text"
                        value={editRole}
                        disabled={!isAdmin}
                        onChange={e => setEditRole(e.target.value)}
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-2.5 text-[#FFFFFF] outline-none uppercase"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[#A8A8B4] font-medium flex items-center gap-1.5">
                          <Cpu size={12} className="text-[#FF5A1F]" />
                          <span>HARDWARE CONTEXT</span>
                        </label>
                        <span className="text-[10px] font-mono text-[#6E6E7C]">SYSTEM PROMPT CONTEXT</span>
                      </div>
                      <input
                        type="text"
                        value={editHardware}
                        disabled={!canEditSelectedProfile}
                        onChange={e => setEditHardware(e.target.value)}
                        placeholder="e.g. Windows PC // RTX 4090 // Node 20"
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-2.5 text-[#FFFFFF] outline-none font-mono"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[#A8A8B4] font-medium flex items-center gap-1.5">
                          <FileText size={12} className="text-[#FF5A1F]" />
                          <span>PERSONAL AI INSTRUCTIONS</span>
                        </label>
                      </div>
                      <textarea
                        rows={4}
                        value={editInstructions}
                        disabled={!canEditSelectedProfile}
                        onChange={e => setEditInstructions(e.target.value)}
                        placeholder="Directives for code style, architecture preferences..."
                        className="w-full bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] disabled:opacity-60 rounded-xl p-3 text-[#FFFFFF] outline-none resize-none leading-relaxed font-mono custom-scrollbar"
                      />
                    </div>

                    {canEditSelectedProfile && (
                      <div className="pt-2">
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340] transition-colors interactive-press"
                        >
                          Save Profile
                        </button>
                      </div>
                    )}
                  </form>
                )}

                {/* Tab 2: Actions & Danger */}
                {activeTab === 'actions' && (
                  <div className="p-6 space-y-5 text-xs max-w-lg overflow-y-auto custom-scrollbar">
                    {/* Duplicate Member (Admin Only) */}
                    {isAdmin && (
                      <div className="rounded-2xl border border-[#222229] bg-[#101014] p-4">
                        <div className="flex items-center gap-2 font-bold text-[#FFFFFF] mb-1">
                          <Copy size={14} className="text-[#FF5A1F]" />
                          <span>Duplicate Profile</span>
                        </div>
                        <p className="text-xs text-[#8A8A98] mb-3">
                          Clone role, hardware stack, and instructions into a new member profile.
                        </p>
                        <button
                          type="button"
                          onClick={handleDuplicate}
                          className="px-3.5 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] text-[#FFFFFF] border border-[#2D2D36] hover:border-[#FF5A1F] font-medium transition-colors interactive-press"
                        >
                          Duplicate Profile
                        </button>
                      </div>
                    )}

                    {/* Clear Isolated Chat History */}
                    <div className="rounded-2xl border border-[#222229] bg-[#101014] p-4">
                      <div className="flex items-center gap-2 font-bold text-[#FFFFFF] mb-1">
                        <RotateCcw size={14} className="text-[#FF5A1F]" />
                        <span>Clear Chat History ([{activeSpace.badge}])</span>
                      </div>
                      <p className="text-xs text-[#8A8A98] mb-3">
                        Erase private AI conversation messages for this member in the active space.
                      </p>
                      <button
                        type="button"
                        onClick={handleClearChat}
                        disabled={!canClearSelectedChat}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all interactive-press ${
                          !canClearSelectedChat
                            ? 'opacity-35 cursor-not-allowed border-[#222229] text-[#6E6E7C]'
                            : clearedFeedback
                            ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                            : confirmClear
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                            : 'bg-[#16161B] hover:bg-[#1E1E25] text-[#FFFFFF] border-[#2D2D36]'
                        }`}
                      >
                        {!canClearSelectedChat
                          ? 'Admin or Profile Owner Only'
                          : clearedFeedback
                          ? 'Chat History Cleared'
                          : confirmClear
                          ? 'Click Again to Confirm Clear'
                          : 'Clear Isolated Chat'}
                      </button>
                    </div>

                    {/* Delete Custom Member (Admin Only) */}
                    {isAdmin && (
                      <div className="rounded-2xl border border-[#222229] bg-[#101014] p-4">
                        <div className="flex items-center gap-2 font-bold text-[#FFFFFF] mb-1">
                          <Trash2 size={14} className="text-red-400" />
                          <span>Delete Member</span>
                        </div>
                        <p className="text-xs text-[#8A8A98] mb-3">
                          Permanently remove this custom member from the team.
                        </p>
                        <button
                          type="button"
                          onClick={handleDelete}
                          disabled={!currentMember.isCustom || currentMember.id === 'user_vicky' || members.length <= 1}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all interactive-press ${
                            !currentMember.isCustom || currentMember.id === 'user_vicky' || members.length <= 1
                              ? 'opacity-30 cursor-not-allowed border-[#222229] text-[#6E6E7C]'
                              : confirmDelete
                              ? 'border-red-500/70 bg-red-500/20 text-red-200'
                              : 'border-[#2D2D36] bg-[#050507] text-[#FFFFFF] hover:bg-red-600 hover:border-red-500'
                          }`}
                        >
                          {!currentMember.isCustom || currentMember.id === 'user_vicky'
                            ? 'Core Member (Locked)'
                            : confirmDelete
                            ? 'Click Again to Confirm Delete'
                            : 'Delete This Member'}
                        </button>
                      </div>
                    )}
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
