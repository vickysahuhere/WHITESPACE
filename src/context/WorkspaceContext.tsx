import React, { createContext, useContext, useState, useEffect } from 'react';
import { Space, Member, WorkspaceView, AudioState, VoiceChannel } from '../types';
import { DEFAULT_SPACES, DEFAULT_MEMBERS } from '../constants/theme';
import { appwriteSync, AppwriteAuthUser } from '../services/appwriteSync';
import { resolveMemberForAuthUser } from '../services/memberIdentity';
import { webrtcStage } from '../services/webrtcStage';
import { audioEngine } from '../services/audioEngine';

const VOICE_CHANNELS_STORAGE_KEY = 'whitespace_voice_channels_v1';
const ACTIVE_VOICE_CHANNEL_KEY = 'whitespace_active_voice_channel_v1';

function buildDefaultVoiceChannelsForSpace(spaceId: string): VoiceChannel[] {
  return [
    { id: `vc-general-${spaceId}`, spaceId, name: 'General', capacity: 8 },
    { id: `vc-huddle-${spaceId}`, spaceId, name: 'Dev Huddle', capacity: 8 },
    { id: `vc-focus-${spaceId}`, spaceId, name: 'Focus Room', capacity: 6 }
  ];
}

function getInitialVoiceChannels(): VoiceChannel[] {
  try {
    const raw = localStorage.getItem(VOICE_CHANNELS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SPACES.flatMap(s => buildDefaultVoiceChannelsForSpace(s.id));
}

interface WorkspaceContextType {
  spaces: Space[];
  activeSpace: Space;
  activeSpaceId: string;
  setActiveSpaceId: (id: string) => void;
  addSpace: (name: string, description: string, badge: string, soulMd?: string) => Space | null;
  updateSpace: (id: string, partial: Partial<Space>) => void;
  deleteSpace: (id: string) => void;
  duplicateSpace: (id: string) => Space | null;

  authUser: AppwriteAuthUser | null;
  authenticatedMemberId: string | null;
  isAdmin: boolean;
  isImpersonating: boolean;
  returnToAdminSeat: () => void;
  signOutSession: () => Promise<void>;

  members: Member[];
  activeMember: Member;
  activeMemberId: string;
  setActiveMemberId: (id: string) => void;
  addMember: (name: string, role: string, hardware: string, instructions: string) => Member | null;
  updateMember: (id: string, partial: Partial<Member>) => void;
  deleteMember: (id: string) => void;
  duplicateMember: (id: string) => Member | null;
  syncAuthMember: (user: AppwriteAuthUser) => Member;

  activeView: WorkspaceView;
  setActiveView: (view: WorkspaceView) => void;

  audioState: AudioState;
  toggleMic: () => void;
  toggleMute: () => void;
  toggleStage: () => void;
  setStageConnected: (connected: boolean) => void;
  setVolumeBoost: (boost: number) => void;

  voiceChannels: VoiceChannel[];
  activeVoiceChannelId: string;
  activeVoiceChannel: VoiceChannel;
  getVoiceChannelsForSpace: (spaceId: string) => VoiceChannel[];
  setActiveVoiceChannelId: (channelId: string) => void;
  addVoiceChannel: (spaceId: string, name: string, capacity?: number) => VoiceChannel | null;
  deleteVoiceChannel: (channelId: string) => void;
  ensureVoiceChannel: (spaceId: string, channelId: string, name: string, capacity?: number) => void;

  geminiKey: string;
  setGeminiKey: (key: string) => void;
  isKeyLinked: boolean;

  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  guideModalOpen: boolean;
  setGuideModalOpen: (open: boolean) => void;
  toggleGuideModal: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Spaces State with LocalStorage backing & legacy space ID normalization
  const [spaces, setSpaces] = useState<Space[]>(() => {
    try {
      const saved = localStorage.getItem('whitespace_spaces');
      if (saved) {
        const parsed: Space[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Normalize legacy space IDs
          return parsed.map(s => {
            if (s.id === 'space_wc_core') return { ...s, id: 'wc-core', slug: 'wc-core' };
            if (s.id === 'space_signbridge') return { ...s, id: 'signbridge', slug: 'signbridge' };
            if (s.id === 'space_mai_reads') return { ...s, id: 'mai-reads', slug: 'mai-reads' };
            return s;
          });
        }
      }
    } catch (e) {
      console.error('Failed to load spaces from localStorage', e);
    }
    return DEFAULT_SPACES;
  });

  const [activeSpaceId, setActiveSpaceIdState] = useState<string>(() => {
    const saved = localStorage.getItem('whitespace_active_space');
    if (saved === 'space_wc_core') return 'wc-core';
    if (saved === 'space_signbridge') return 'signbridge';
    if (saved === 'space_mai_reads') return 'mai-reads';
    return saved || DEFAULT_SPACES[0].id;
  });

  const setActiveSpaceId = (id: string) => {
    setActiveSpaceIdState(id);
    localStorage.setItem('whitespace_active_space', id);
  };

  useEffect(() => {
    localStorage.setItem('whitespace_spaces', JSON.stringify(spaces));
  }, [spaces]);

  const activeSpace = spaces.find(s => s.id === activeSpaceId) || spaces[0] || DEFAULT_SPACES[0];

  const addSpace = (name: string, description: string, badge: string, soulMd?: string): Space | null => {
    if (!isAdmin) return null;
    const newSpace: Space = {
      id: `space_${Date.now()}`,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      badge: badge.toUpperCase().slice(0, 2),
      description,
      soulMd: soulMd || `# SOUL.MD // ${name.toUpperCase()}\nCustom workspace space.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSpaces(prev => [...prev, newSpace]);
    setActiveSpaceId(newSpace.id);
    return newSpace;
  };

  const updateSpace = (id: string, partial: Partial<Space>) => {
    if (!isAdmin) return;
    setSpaces(prev => prev.map(s => s.id === id ? { ...s, ...partial, updatedAt: new Date().toISOString() } : s));
  };

  const deleteSpace = (id: string) => {
    if (!isAdmin) return;
    if (spaces.length <= 1) return; // Keep at least one space
    const remaining = spaces.filter(s => s.id !== id);
    setSpaces(remaining);
    if (activeSpaceId === id) {
      setActiveSpaceId(remaining[0].id);
    }
  };

  const duplicateSpace = (id: string): Space | null => {
    if (!isAdmin) return null;
    const target = spaces.find(s => s.id === id);
    if (!target) return null;
    const cloned: Space = {
      ...target,
      id: `space_${Date.now()}`,
      name: `${target.name} (Copy)`,
      slug: `${target.slug}-copy`,
      badge: `${target.badge}+`.slice(0, 2),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setSpaces(prev => [...prev, cloned]);
    setActiveSpaceId(cloned.id);
    return cloned;
  };

  const [authUser, setAuthUser] = useState<AppwriteAuthUser | null>(() =>
    appwriteSync.isConfigured() ? appwriteSync.getCachedUser() : null
  );

  // 2. Members State with LocalStorage backing + Appwrite User Alignment
  const [members, setMembers] = useState<Member[]>(() => {
    const LEGACY_TEXTS = new Set([
      'Windows 11 x64 / RTX 4090 / 64GB RAM',
      'Focus on low-level performance, zero-latency architectures, and native desktop packaging.',
      'Linux Fedora / A100 Cluster / 128GB RAM',
      'Focus on sparse cosine vector ranking, sub-millisecond in-memory indexes, and Gemini reasoning.',
      'macOS Sonoma / M3 Max / 64GB RAM',
      'Maintain 510kbps Opus stereo fidelity, Web Audio API soft limiters, and 60fps screen streaming.',
      'Windows 11 / i9-14900K / 64GB RAM',
      'Streamline Tasks & Calendar planning, Whitty AI task execution, and developer tooling.'
    ]);
    let initial: Member[] = DEFAULT_MEMBERS;
    try {
      const saved = localStorage.getItem('whitespace_members');
      if (saved) {
        const parsed: Member[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          initial = parsed.map(m => ({
            ...m,
            isAdmin: m.id === 'user_vicky',
            hardware: LEGACY_TEXTS.has(m.hardware) ? '' : m.hardware,
            instructions: LEGACY_TEXTS.has(m.instructions) ? '' : m.instructions
          }));
        }
      }
    } catch (e) {
      console.error('Failed to load members from localStorage', e);
    }

    const cachedAuth = appwriteSync.isConfigured() ? appwriteSync.getCachedUser() : null;
    if (cachedAuth) {
      const res = resolveMemberForAuthUser(initial, cachedAuth);
      if (res.created) {
        initial = [...initial, res.member];
      } else if (res.updatedEmailMemberId) {
        initial = initial.map(m => (m.id === res.updatedEmailMemberId ? res.member : m));
      }
    }
    return initial;
  });

  const authenticatedMemberId = authUser
    ? resolveMemberForAuthUser(members, authUser).member.id
    : null;

  const isAdmin = appwriteSync.isAdmin(
    authUser,
    appwriteSync.isConfigured() ? null : DEFAULT_MEMBERS[0]
  );

  const [activeMemberId, setActiveMemberIdState] = useState<string>(() => {
    const cachedAuth = appwriteSync.isConfigured() ? appwriteSync.getCachedUser() : null;
    if (cachedAuth) {
      let currentList = DEFAULT_MEMBERS;
      try {
        const saved = localStorage.getItem('whitespace_members');
        if (saved) {
          const parsed: Member[] = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) currentList = parsed;
        }
      } catch {
        // ignore
      }
      const ownId = resolveMemberForAuthUser(currentList, cachedAuth).member.id;
      const savedActive = localStorage.getItem('whitespace_active_user');
      if (cachedAuth.isAdmin && savedActive && currentList.some(m => m.id === savedActive)) {
        return savedActive;
      }
      return ownId;
    }
    return localStorage.getItem('whitespace_active_user') || DEFAULT_MEMBERS[0].id;
  });

  const setActiveMemberId = (id: string) => {
    const currentIsAdmin = appwriteSync.isAdmin(authUser, null);
    if (appwriteSync.isConfigured()) {
      if (!authUser) return;
      const ownId = resolveMemberForAuthUser(members, authUser).member.id;
      if (!currentIsAdmin && id !== ownId) {
        console.warn('[RBAC] Non-admin account cannot switch to another member.');
        setActiveMemberIdState(ownId);
        localStorage.setItem('whitespace_active_user', ownId);
        return;
      }
    } else if (!currentIsAdmin && id !== activeMemberId) {
      return;
    }
    setActiveMemberIdState(id);
    localStorage.setItem('whitespace_active_user', id);
  };

  const syncAuthMember = (user: AppwriteAuthUser): Member => {
    setAuthUser(user);
    const res = resolveMemberForAuthUser(members, user);
    setMembers(prev => {
      const inner = resolveMemberForAuthUser(prev, user);
      if (inner.created) {
        return [...prev, inner.member];
      }
      if (inner.updatedEmailMemberId) {
        return prev.map(m => (m.id === inner.updatedEmailMemberId ? inner.member : m));
      }
      return prev;
    });
    setActiveMemberIdState(res.member.id);
    localStorage.setItem('whitespace_active_user', res.member.id);
    return res.member;
  };

  const returnToAdminSeat = () => {
    if (!isAdmin || !authenticatedMemberId) return;
    setActiveMemberIdState(authenticatedMemberId);
    localStorage.setItem('whitespace_active_user', authenticatedMemberId);
  };

  const signOutSession = async () => {
    webrtcStage.disconnect();
    audioEngine.stopMic();
    setStageConnected(false);
    await appwriteSync.logout();
    setAuthUser(null);
    setActiveMemberIdState(DEFAULT_MEMBERS[0].id);
    localStorage.removeItem('whitespace_active_user');
  };

  useEffect(() => {
    if (!appwriteSync.isConfigured()) return;

    const enforceAuthLock = () => {
      const cached = appwriteSync.getCachedUser();
      setAuthUser(cached);
      if (!cached) {
        webrtcStage.disconnect();
        return;
      }
      const ownId = resolveMemberForAuthUser(members, cached).member.id;
      const canSwitch = appwriteSync.isAdmin(cached, null);
      if (!canSwitch) {
        setActiveMemberIdState(ownId);
        localStorage.setItem('whitespace_active_user', ownId);
      }
    };

    window.addEventListener('whitespace-auth-changed', enforceAuthLock);
    window.addEventListener('storage', enforceAuthLock);
    return () => {
      window.removeEventListener('whitespace-auth-changed', enforceAuthLock);
      window.removeEventListener('storage', enforceAuthLock);
    };
  }, [members]);

  useEffect(() => {
    localStorage.setItem('whitespace_members', JSON.stringify(members));
  }, [members]);

  const fallbackSafeMember =
    (authenticatedMemberId ? members.find(m => m.id === authenticatedMemberId) : null) ||
    members.find(m => !m.isAdmin) ||
    members[0] ||
    DEFAULT_MEMBERS[0];
  const activeMember = members.find(m => m.id === activeMemberId) || fallbackSafeMember;
  const isImpersonating = Boolean(isAdmin && authenticatedMemberId && activeMember.id !== authenticatedMemberId);

  const addMember = (name: string, role: string, hardware: string, instructions: string): Member | null => {
    if (!isAdmin) return null;
    const initials = name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'WC';

    const newMember: Member = {
      id: `user_${Date.now()}`,
      name,
      badge: initials,
      role: role.toUpperCase(),
      hardware,
      instructions,
      isAdmin: false,
      isCustom: true
    };
    setMembers(prev => [...prev, newMember]);
    return newMember;
  };

  const updateMember = (id: string, partial: Partial<Member>) => {
    const targetOwner = authenticatedMemberId || activeMember.id;
    if (!isAdmin && id !== targetOwner) {
      return;
    }
    const sanitized: Partial<Member> = isAdmin
      ? {
          ...partial,
          id: undefined,
          isAdmin: id === 'user_vicky' ? true : partial.isAdmin
        }
      : {
          name: partial.name,
          badge: partial.badge,
          hardware: partial.hardware,
          instructions: partial.instructions
        };
    setMembers(prev =>
      prev.map(m => {
        if (m.id !== id) return m;
        return {
          ...m,
          ...Object.fromEntries(Object.entries(sanitized).filter(([, v]) => v !== undefined))
        };
      })
    );
  };

  const deleteMember = (id: string) => {
    if (!isAdmin) return;
    if (id === 'user_vicky' || members.length <= 1) return;
    const remaining = members.filter(m => m.id !== id);
    setMembers(remaining);
    if (activeMemberId === id) {
      const nextId = authenticatedMemberId && remaining.some(m => m.id === authenticatedMemberId)
        ? authenticatedMemberId
        : remaining[0].id;
      setActiveMemberId(nextId);
    }
  };

  const duplicateMember = (id: string): Member | null => {
    if (!isAdmin) return null;
    const target = members.find(m => m.id === id);
    if (!target) return null;
    const cloned: Member = {
      ...target,
      id: `user_${Date.now()}`,
      name: `${target.name} (Clone)`,
      badge: `${target.badge}+`.slice(0, 2),
      isAdmin: false,
      isCustom: true
    };
    setMembers(prev => [...prev, cloned]);
    return cloned;
  };

  // 3. View Switcher
  const [activeView, setActiveView] = useState<WorkspaceView>('editor');

  // 4. Audio & Voice Pod State
  const [audioState, setAudioState] = useState<AudioState>({
    micActive: false,
    muted: false,
    stageActive: false,
    volumeBoost: 100,
    isMonitoring: false,
    currentDevice: 'Studio Mic / Default Hardware'
  });

  const toggleMic = () => {
    setAudioState(prev => ({ ...prev, micActive: !prev.micActive }));
  };

  const toggleMute = () => {
    setAudioState(prev => ({ ...prev, muted: !prev.muted }));
  };

  const toggleStage = () => {
    setAudioState(prev => {
      const nextStage = !prev.stageActive;
      return {
        ...prev,
        stageActive: nextStage,
        micActive: nextStage ? true : prev.micActive
      };
    });
  };

  const setVolumeBoost = (boost: number) => {
    setAudioState(prev => ({ ...prev, volumeBoost: Math.min(200, Math.max(0, boost)) }));
  };

  const setStageConnected = (connected: boolean) => {
    setAudioState(prev => ({
      ...prev,
      stageActive: connected,
      micActive: connected ? prev.micActive : false
    }));
  };

  // 4B. Discord-style Multiple Voice Channels per Space
  const [voiceChannels, setVoiceChannels] = useState<VoiceChannel[]>(getInitialVoiceChannels);
  const [activeVoiceChannelId, setActiveVoiceChannelIdState] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_VOICE_CHANNEL_KEY) || `vc-general-${DEFAULT_SPACES[0].id}`;
  });

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_CHANNELS_STORAGE_KEY, JSON.stringify(voiceChannels));
    } catch {
      // ignore
    }
  }, [voiceChannels]);

  // Ensure every custom space also has default voice channels
  useEffect(() => {
    const missingSpaces = spaces.filter(s => !voiceChannels.some(vc => vc.spaceId === s.id));
    if (missingSpaces.length > 0) {
      setVoiceChannels(prev => [
        ...prev,
        ...missingSpaces.flatMap(s => buildDefaultVoiceChannelsForSpace(s.id))
      ]);
    }
  }, [spaces, voiceChannels]);

  const getVoiceChannelsForSpace = (spaceId: string): VoiceChannel[] => {
    const list = voiceChannels.filter(vc => vc.spaceId === spaceId);
    return list.length > 0 ? list : buildDefaultVoiceChannelsForSpace(spaceId);
  };

  const activeSpaceChannels = getVoiceChannelsForSpace(activeSpace.id);
  const activeVoiceChannel =
    activeSpaceChannels.find(vc => vc.id === activeVoiceChannelId) || activeSpaceChannels[0];

  const setActiveVoiceChannelId = (channelId: string) => {
    setActiveVoiceChannelIdState(channelId);
    localStorage.setItem(ACTIVE_VOICE_CHANNEL_KEY, channelId);
  };

  const addVoiceChannel = (spaceId: string, name: string, capacity: number = 8): VoiceChannel | null => {
    if (!isAdmin) return null;
    const vc: VoiceChannel = {
      id: `vc-${Date.now()}`,
      spaceId,
      name: name.trim() || 'Voice Room',
      capacity
    };
    setVoiceChannels(prev => [...prev, vc]);
    return vc;
  };

  const deleteVoiceChannel = (channelId: string) => {
    if (!isAdmin) return;
    const target = voiceChannels.find(c => c.id === channelId);
    if (!target) return;
    const inSameSpace = voiceChannels.filter(c => c.spaceId === target.spaceId);
    if (inSameSpace.length <= 1) return;
    const remaining = voiceChannels.filter(c => c.id !== channelId);
    setVoiceChannels(remaining);
    if (activeVoiceChannelId === channelId) {
      const nextInSpace = remaining.find(c => c.spaceId === target.spaceId);
      if (nextInSpace) {
        setActiveVoiceChannelId(nextInSpace.id);
      }
    }
  };

  const ensureVoiceChannel = (spaceId: string, channelId: string, name: string, capacity: number = 8) => {
    setVoiceChannels(prev => {
      if (prev.some(c => c.id === channelId)) return prev;
      return [...prev, { id: channelId, spaceId, name: name || 'Voice Room', capacity }];
    });
  };

  // 5. Gemini API Key Wiring
  const [geminiKey, setGeminiKeyState] = useState<string>(() => {
    const stored = localStorage.getItem('whitespace_gemini_key')?.trim();
    if (stored && stored.length > 5) return stored;
    return ((import.meta.env.VITE_GEMINI_API_KEY as string) || '').trim();
  });

  const setGeminiKey = (key: string) => {
    const trimmed = key.trim();
    setGeminiKeyState(trimmed);
    localStorage.setItem('whitespace_gemini_key', trimmed);
  };

  const isKeyLinked = geminiKey.length > 5;

  // 6. Global Command Palette
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // 7. Interactive App Demo & Contextual Guide
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const toggleGuideModal = () => setGuideModalOpen(prev => !prev);

  // Global Keydown Listener for easy guide opening (F1 or Ctrl+H or chord)
  useEffect(() => {
    const heldKeys = new Set<string>();
    let chordBuffer: string[] = [];
    let chordTimeout: ReturnType<typeof setTimeout> | null = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      // 0. Easy Single-Key Help: F1 or Ctrl+H
      if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && (e.key === 'h' || e.key === 'H'))) {
        e.preventDefault();
        setGuideModalOpen(prev => !prev);
        return;
      }

      const key = e.key.toLowerCase();
      heldKeys.add(key);

      // Prevent default save-page if ctrl is held with 's' to allow smooth typing of s+d+f
      if ((e.ctrlKey || e.metaKey) && key === 's') {
        e.preventDefault();
      }

      // 1. Simultaneous trigger: Ctrl held + 's', 'd', 'f' all held
      if (e.ctrlKey || e.metaKey) {
        if (heldKeys.has('s') && heldKeys.has('d') && heldKeys.has('f')) {
          e.preventDefault();
          setGuideModalOpen(prev => !prev);
          heldKeys.clear();
          chordBuffer = [];
          return;
        }
      }

      // 2. Chord / Sequential trigger: user presses s, then d, then f while Ctrl is active
      if (e.ctrlKey || e.metaKey || chordBuffer.length > 0) {
        if (key === 's' || key === 'd' || key === 'f') {
          chordBuffer.push(key);
          if (chordTimeout) clearTimeout(chordTimeout);
          chordTimeout = setTimeout(() => {
            chordBuffer = [];
          }, 1500);

          const sequence = chordBuffer.slice(-3).join('');
          if (sequence === 'sdf' || sequence === 'sfd' || sequence === 'dsf') {
            e.preventDefault();
            setGuideModalOpen(prev => !prev);
            chordBuffer = [];
            heldKeys.clear();
            return;
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      heldKeys.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      heldKeys.clear();
      chordBuffer = [];
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      if (chordTimeout) clearTimeout(chordTimeout);
    };
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        spaces,
        activeSpace,
        activeSpaceId,
        setActiveSpaceId,
        addSpace,
        updateSpace,
        deleteSpace,
        duplicateSpace,

        authUser,
        authenticatedMemberId,
        isAdmin,
        isImpersonating,
        returnToAdminSeat,
        signOutSession,

        members,
        activeMember,
        activeMemberId,
        setActiveMemberId,
        addMember,
        updateMember,
        deleteMember,
        duplicateMember,
        syncAuthMember,

        activeView,
        setActiveView,

        audioState,
        toggleMic,
        toggleMute,
        toggleStage,
        setStageConnected,
        setVolumeBoost,

        voiceChannels,
        activeVoiceChannelId: activeVoiceChannel.id,
        activeVoiceChannel,
        getVoiceChannelsForSpace,
        setActiveVoiceChannelId,
        addVoiceChannel,
        deleteVoiceChannel,
        ensureVoiceChannel,

        geminiKey,
        setGeminiKey,
        isKeyLinked,

        commandPaletteOpen,
        setCommandPaletteOpen,

        guideModalOpen,
        setGuideModalOpen,
        toggleGuideModal
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
};
