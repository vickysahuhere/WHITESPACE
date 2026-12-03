import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { useTasks } from '../../context/TaskContext';
import { useBrowser } from '../../context/BrowserContext';
import { firebaseSync, DEMO_SPARK_CONFIG, OFFICIAL_TEAM_INVITE_CODE } from '../../services/firebaseSync';
import { appwriteSync, AppwriteAuthUser } from '../../services/appwriteSync';
import {
  Cloud,
  UploadCloud,
  DownloadCloud,
  Lock,
  X,
  Database,
  Sparkles,
  Radio,
  Server,
  ShieldCheck,
  Mail,
  LogOut
} from 'lucide-react';

interface CloudSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({ isOpen, onClose }) => {
  const { spaces, activeSpace, activeMember, isAdmin, syncAuthMember, signOutSession } = useWorkspace();
  const { documents } = useDocuments();
  const { tasks } = useTasks();
  const { tabs, bookmarks } = useBrowser();

  const [providerTab, setProviderTab] = useState<'appwrite' | 'firebase' | 'hosting'>('appwrite');

  // Appwrite Free-Tier State
  const [awEndpoint, setAwEndpoint] = useState(() => appwriteSync.getEndpoint());
  const [awProjectId, setAwProjectId] = useState(() => appwriteSync.getProjectId());
  const [awDatabaseId, setAwDatabaseId] = useState(() => appwriteSync.getDatabaseId());
  const [awCollectionId, setAwCollectionId] = useState(() => appwriteSync.getWorkspacesCollectionId());
  const [awWorkspaceId, setAwWorkspaceId] = useState(() => appwriteSync.getWorkspaceKey());
  const [awLastSync, setAwLastSync] = useState<string | null>(() => appwriteSync.getLastSyncedAt());
  const [realtimeActive, setRealtimeActive] = useState(false);

  // Appwrite Auth State
  const [authUser, setAuthUser] = useState<AppwriteAuthUser | null>(() => appwriteSync.getCachedUser());
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState(() => activeMember.name);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');

  // Firebase Spark / Local State
  const [inviteCode, setInviteCode] = useState(() => firebaseSync.getSavedInviteCode() || OFFICIAL_TEAM_INVITE_CODE);
  const [isAuthorized, setIsAuthorized] = useState(() => firebaseSync.isAuthorized());
  const [config] = useState(() => firebaseSync.getConfig() || DEMO_SPARK_CONFIG);
  const [lastSynced, setLastSynced] = useState<string | null>(() => firebaseSync.getLastSyncedAt());

  const [isSyncing, setIsSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (appwriteSync.isConfigured()) {
      appwriteSync.getCurrentUser().then(u => setAuthUser(u));
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const hydrateLocalStorageFromBundle = (data: any) => {
    if (!data) return;
    if (Array.isArray(data.spaces) && data.spaces.length > 0) {
      localStorage.setItem('whitespace_spaces', JSON.stringify(data.spaces));
    }
    if (Array.isArray(data.documents)) {
      localStorage.setItem('whitespace_documents_v1', JSON.stringify(data.documents));
    }
    if (Array.isArray(data.tasks)) {
      localStorage.setItem('whitespace_tasks_v1', JSON.stringify(data.tasks));
    }
    if (Array.isArray(data.bookmarks)) {
      localStorage.setItem('whitespace_browser_bookmarks_v2', JSON.stringify(data.bookmarks));
    }
    if (Array.isArray(data.sharedTabs)) {
      const existingRaw = localStorage.getItem('whitespace_browser_tabs_v1');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const merged = [...existing.filter((t: any) => !data.sharedTabs.some((st: any) => st.id === t.id)), ...data.sharedTabs];
      localStorage.setItem('whitespace_browser_tabs_v1', JSON.stringify(merged));
    }
  };

  // Appwrite Handlers
  const handleSaveAppwrite = async (testAfter = false) => {
    if (!isAdmin) return;
    appwriteSync.saveCredentials(awEndpoint, awProjectId, awDatabaseId, awCollectionId, awWorkspaceId);
    if (testAfter) {
      setIsSyncing(true);
      const res = await appwriteSync.testConnection();
      setFeedback(res.message);
      setIsSyncing(false);
    } else {
      setFeedback('Appwrite credentials saved locally.');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSyncing(true);
    setFeedback(null);
    try {
      const user =
        authMode === 'login'
          ? await appwriteSync.loginWithEmail(authEmail, authPassword)
          : await appwriteSync.registerWithEmail(authEmail, authPassword, authName);
      setAuthUser(user);
      syncAuthMember(user);
      setAuthPassword('');
      setFeedback(
        user.isAdmin
          ? `Signed in as ${user.name} (${user.email}) — ADMIN ACCESS ENABLED`
          : `Signed in as ${user.name} (${user.email})`
      );
    } catch (err: any) {
      setFeedback(`Appwrite Auth Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmailInput.trim() || !emailChangePassword) return;
    setIsSyncing(true);
    setFeedback(null);
    try {
      const updated = await appwriteSync.updateEmail(newEmailInput, emailChangePassword);
      setAuthUser(updated);
      syncAuthMember(updated);
      setNewEmailInput('');
      setEmailChangePassword('');
      setFeedback(`Email updated to ${updated.email}!`);
    } catch (err: any) {
      setFeedback(`Email Update Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    setIsSyncing(true);
    await signOutSession();
    setAuthUser(null);
    setIsSyncing(false);
    setFeedback('Signed out of Appwrite session.');
  };

  const handleAppwritePush = async () => {
    if (!isAdmin) return;
    setIsSyncing(true);
    setFeedback(null);
    try {
      appwriteSync.saveCredentials(awEndpoint, awProjectId, awDatabaseId, awCollectionId, awWorkspaceId);
      const res = await appwriteSync.pushWorkspaceSnapshot({
        spaces,
        documents,
        tasks,
        sharedTabs: tabs.filter(t => t.isShared),
        bookmarks
      });
      setAwLastSync(res.timestamp);
      setFeedback(`Pushed ${res.count} items to Appwrite Databases!`);
    } catch (err: any) {
      setFeedback(`Appwrite Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAppwritePull = async () => {
    setIsSyncing(true);
    setFeedback(null);
    try {
      const data = await appwriteSync.pullWorkspaceSnapshot();
      if (!data) {
        setFeedback('No snapshot found yet for this Workspace ID. Push first.');
      } else {
        hydrateLocalStorageFromBundle(data);
        setAwLastSync(new Date().toISOString());
        setFeedback('Pulled workspace from Appwrite! Reloading to sync UI...');
        setTimeout(() => window.location.reload(), 1200);
      }
    } catch (err: any) {
      setFeedback(`Appwrite Error: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggleRealtimeStage = () => {
    if (realtimeActive) {
      appwriteSync.disconnectStageSignaling();
      setRealtimeActive(false);
      setFeedback('Disconnected Appwrite Stage P2P signaling.');
    } else {
      appwriteSync.saveCredentials(awEndpoint, awProjectId, awDatabaseId, awCollectionId, awWorkspaceId);
      const ok = appwriteSync.connectStageSignaling(activeSpace.id);
      if (ok) {
        setRealtimeActive(true);
        setFeedback(`Live cross-device WebRTC signaling active for ${activeSpace.name} via Appwrite Realtime!`);
      } else {
        setFeedback('Enter valid Appwrite Endpoint & Project ID first.');
      }
    }
  };

  // Firebase / Local Snapshot Handlers
  const handleValidateCode = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = firebaseSync.validateInviteCode(inviteCode);
    setIsAuthorized(valid);
    setFeedback(valid ? 'INVITE CODE VERIFIED // ACCESS AUTHORIZED' : 'INVALID INVITE CODE');
  };

  const handleFirebasePush = async () => {
    setIsSyncing(true);
    setFeedback(null);
    try {
      const res = await firebaseSync.pushLocalStateToCloud({
        spaces,
        documents,
        tasks,
        sharedTabs: tabs.filter(t => t.isShared)
      });
      setLastSynced(res.timestamp);
      setFeedback(`Snapshot saved (${res.count} entities).`);
    } catch (err: any) {
      setFeedback(`ERROR: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFirebasePull = async () => {
    setIsSyncing(true);
    setFeedback(null);
    try {
      const data = await firebaseSync.pullCloudStateToLocal();
      if (data) {
        hydrateLocalStorageFromBundle(data);
        setLastSynced(new Date().toISOString());
        setFeedback('Pulled snapshot and hydrated workspace! Reloading...');
        setTimeout(() => window.location.reload(), 1200);
      } else {
        setFeedback('No snapshot found — click Push first.');
      }
    } catch (err: any) {
      setFeedback(`ERROR: ${err.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fade-in"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4 max-h-[88vh] overflow-y-auto custom-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2.5">
            <Cloud size={17} className="text-[#FF5A1F]" />
            <span className="text-sm font-display font-bold tracking-tight text-[#FFFFFF]">
              Free Cloud Sync & Serverless Stack
            </span>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25]">
            <X size={16} />
          </button>
        </div>

        {/* Provider Switcher */}
        <div className="flex gap-1.5 bg-[#050507] p-1 rounded-xl border border-[#222229] text-xs">
          <button
            onClick={() => setProviderTab('appwrite')}
            className={`flex-1 py-2 rounded-lg font-semibold transition-colors ${
              providerTab === 'appwrite' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
            }`}
          >
            Appwrite (Auth + DB)
          </button>
          <button
            onClick={() => setProviderTab('firebase')}
            className={`flex-1 py-2 rounded-lg font-semibold transition-colors ${
              providerTab === 'firebase' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
            }`}
          >
            Local / Firebase Spark
          </button>
          <button
            onClick={() => setProviderTab('hosting')}
            className={`flex-1 py-2 rounded-lg font-semibold transition-colors ${
              providerTab === 'hosting' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
            }`}
          >
            Free Hosting Guide
          </button>
        </div>

        {/* TAB 1: APPWRITE AUTH + DATABASES */}
        {providerTab === 'appwrite' && (
          <div className="space-y-3.5">
            {/* Appwrite Email Login / Account & Admin Section */}
            <div className="p-3.5 rounded-2xl bg-[#16161B] border border-[#222229] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#FFFFFF] flex items-center gap-1.5">
                  <Mail size={13} className="text-[#FF5A1F]" />
                  <span>APPWRITE ACCOUNT & EMAIL LOGIN</span>
                </span>
                {appwriteSync.isAdmin(authUser, activeMember) && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#FF5A1F] text-[#FFFFFF] font-bold flex items-center gap-1">
                    <ShieldCheck size={11} />
                    <span>ADMIN: {authUser?.name || activeMember.name}</span>
                  </span>
                )}
              </div>

              {authUser ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between bg-[#050507] border border-[#222229] rounded-xl p-2.5">
                    <div>
                      <div className="font-bold text-[#FFFFFF]">{authUser.name}</div>
                      <div className="text-[11px] text-[#8A8A98]">{authUser.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={isSyncing}
                      className="px-3 py-1.5 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#FFFFFF] font-semibold flex items-center gap-1.5"
                    >
                      <LogOut size={12} />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  <form onSubmit={handleUpdateEmail} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="email"
                      value={newEmailInput}
                      onChange={e => setNewEmailInput(e.target.value)}
                      placeholder="New email address"
                      required
                      className="bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                    <input
                      type="password"
                      value={emailChangePassword}
                      onChange={e => setEmailChangePassword(e.target.value)}
                      placeholder="Current password"
                      required
                      className="bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                    <button
                      type="submit"
                      disabled={isSyncing}
                      className="px-3 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] font-bold text-[#FFFFFF]"
                    >
                      Change Email
                    </button>
                  </form>
                </div>
              ) : (
                <form onSubmit={handleAuthSubmit} className="space-y-2">
                  <div className="flex gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setAuthMode('login')}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        authMode === 'login' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'bg-[#050507] text-[#8A8A98]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthMode('register')}
                      className={`px-3 py-1 rounded-lg font-semibold ${
                        authMode === 'register' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'bg-[#050507] text-[#8A8A98]'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {authMode === 'register' && (
                      <input
                        type="text"
                        value={authName}
                        onChange={e => setAuthName(e.target.value)}
                        placeholder="Full Name (e.g. Vicky Sahu)"
                        className="sm:col-span-2 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                      />
                    )}
                    <input
                      type="email"
                      value={authEmail}
                      onChange={e => setAuthEmail(e.target.value)}
                      placeholder="Email address"
                      required
                      className="bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                    <input
                      type="password"
                      value={authPassword}
                      onChange={e => setAuthPassword(e.target.value)}
                      placeholder="Password (min 8 chars)"
                      required
                      className="bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSyncing}
                    className="w-full py-2 rounded-xl bg-[#FF5A1F] hover:bg-[#FF7340] text-[#FFFFFF] font-bold"
                  >
                    {authMode === 'login' ? 'Sign In with Email' : 'Create Appwrite Account'}
                  </button>
                </form>
              )}
            </div>

            {isAdmin ? (
              <div className="p-3.5 rounded-2xl bg-[#16161B] border border-[#222229] space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#FFFFFF] flex items-center gap-1.5">
                    <Database size={13} className="text-[#FF5A1F]" />
                    <span>APPWRITE PROJECT CREDENTIALS (ADMIN)</span>
                  </span>
                  <span className="text-[10px] text-[#FF7847] font-bold">AUTH · DATABASES · REALTIME</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#8A8A98] block mb-0.5">APPWRITE ENDPOINT</label>
                    <input
                      type="text"
                      value={awEndpoint}
                      onChange={e => setAwEndpoint(e.target.value)}
                      placeholder="https://cloud.appwrite.io/v1"
                      className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#8A8A98] block mb-0.5">APPWRITE PROJECT ID</label>
                    <input
                      type="text"
                      value={awProjectId}
                      onChange={e => setAwProjectId(e.target.value)}
                      placeholder="your-appwrite-project-id"
                      className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#8A8A98] block mb-0.5">DATABASE ID</label>
                    <input
                      type="text"
                      value={awDatabaseId}
                      onChange={e => setAwDatabaseId(e.target.value)}
                      placeholder="whitespace_db"
                      className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#8A8A98] block mb-0.5">WORKSPACES COLLECTION ID</label>
                    <input
                      type="text"
                      value={awCollectionId}
                      onChange={e => setAwCollectionId(e.target.value)}
                      placeholder="workspaces"
                      className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                </div>

                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="text-[10px] text-[#8A8A98] block mb-0.5">TEAM WORKSPACE DOC ID</label>
                    <input
                      type="text"
                      value={awWorkspaceId}
                      onChange={e => setAwWorkspaceId(e.target.value)}
                      className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl p-2 text-xs text-[#FFFFFF]"
                    />
                  </div>
                  <button
                    onClick={() => handleSaveAppwrite(true)}
                    disabled={isSyncing}
                    className="px-4 py-2 rounded-xl bg-[#16161B] hover:bg-[#1E1E25] border border-[#2D2D36] hover:border-[#FF5A1F] text-xs font-bold text-[#FFFFFF]"
                  >
                    Test &amp; Save
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[#16161B] border border-[#222229] text-xs text-[#8A8A98] flex items-center justify-between">
                <span>Cloud infrastructure credentials are managed by Workspace Admin (Vicky Sahu).</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#050507] border border-[#2D2D36]">READ-ONLY</span>
              </div>
            )}

            {/* Appwrite Push / Pull / Realtime WebRTC */}
            <div className="p-3.5 rounded-2xl bg-[#16161B] border border-[#222229] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#FFFFFF]">APPWRITE DB SYNC &amp; STAGE SIGNALING</span>
                <span className="text-[10px] text-[#8A8A98]">
                  LAST SYNC: {awLastSync ? new Date(awLastSync).toLocaleTimeString() : 'NEVER'}
                </span>
              </div>

              <div className={`grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
                {isAdmin && (
                  <button
                    onClick={handleAppwritePush}
                    disabled={isSyncing}
                    className="p-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#FF7340] disabled:opacity-40 text-[#FFFFFF] font-bold flex items-center justify-center gap-1.5"
                  >
                    <UploadCloud size={14} />
                    <span>Push to Appwrite</span>
                  </button>
                )}
                <button
                  onClick={handleAppwritePull}
                  disabled={isSyncing}
                  className="p-2.5 rounded-xl bg-[#101014] hover:bg-[#1E1E25] border border-[#2D2D36] text-[#FFFFFF] font-bold flex items-center justify-center gap-1.5"
                >
                  <DownloadCloud size={14} />
                  <span>Pull from Appwrite</span>
                </button>
              </div>

              <button
                onClick={handleToggleRealtimeStage}
                className={`w-full py-2.5 rounded-xl border font-bold flex items-center justify-center gap-2 transition-colors ${
                  realtimeActive
                    ? 'bg-[#FF5A1F]/15 border-[#FF5A1F] text-[#FF7847]'
                    : 'bg-[#050507] border-[#2D2D36] text-[#D4D4DD] hover:border-[#FF5A1F]'
                }`}
              >
                <Radio size={14} className={realtimeActive ? 'animate-pulse text-[#FF5A1F]' : ''} />
                <span>{realtimeActive ? 'Cross-Device Stage P2P Signaling: ACTIVE' : 'Enable Cross-Device Stage P2P Signaling'}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: FIREBASE SPARK / LOCAL */}
        {providerTab === 'firebase' && (
          <div className="space-y-3">
            {isAdmin ? (
              <>
                <div className="bg-[#16161B] border border-[#222229] rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#FFFFFF] font-bold flex items-center gap-1.5">
                      <Lock size={13} className="text-[#FF5A1F]" />
                      <span>INVITE-ONLY TEAM GATE</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${
                      isAuthorized ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]' : 'bg-[#050507] text-[#6E6E7C] border-[#222229]'
                    }`}>
                      {isAuthorized ? 'AUTHORIZED' : 'LOCKED'}
                    </span>
                  </div>

                  <form onSubmit={handleValidateCode} className="flex gap-2">
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={e => setInviteCode(e.target.value)}
                      placeholder="ENTER TEAM INVITE CODE..."
                      className="flex-1 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3 py-1.5 text-xs text-[#FFFFFF]"
                    />
                    <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs">
                      VERIFY
                    </button>
                  </form>
                  <div className="text-[10px] text-[#8A8A98]">
                    Default Code: <code className="text-[#FF7847]">{OFFICIAL_TEAM_INVITE_CODE}</code>
                  </div>
                </div>

                <div className="bg-[#16161B] border border-[#222229] rounded-2xl p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#FFFFFF]">SNAPSHOT BACKUP ({config.projectId})</span>
                    <span className="text-[10px] text-[#8A8A98]">
                      LAST SYNC: {lastSynced ? new Date(lastSynced).toLocaleTimeString() : 'NEVER'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={handleFirebasePush}
                      disabled={!isAuthorized || isSyncing}
                      className="p-2.5 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold flex items-center justify-center gap-1.5 disabled:opacity-30"
                    >
                      <UploadCloud size={14} /> Push Snapshot
                    </button>
                    <button
                      onClick={handleFirebasePull}
                      disabled={!isAuthorized || isSyncing}
                      className="p-2.5 rounded-xl bg-[#101014] border border-[#2D2D36] text-[#FFFFFF] font-bold flex items-center justify-center gap-1.5 disabled:opacity-30"
                    >
                      <DownloadCloud size={14} /> Pull &amp; Restore
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="bg-[#16161B] border border-[#222229] rounded-2xl p-4 text-xs text-[#8A8A98] flex items-center gap-2">
                <Lock size={14} className="text-[#FF5A1F] shrink-0" />
                <span>Team Invite Code &amp; Snapshot Backup controls are restricted to Workspace Admin.</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FREE HOSTING & REQUIREMENTS SUMMARY */}
        {providerTab === 'hosting' && (
          <div className="space-y-3 text-xs font-sans">
            <div className="p-4 rounded-2xl bg-[#16161B] border border-[#222229] space-y-2">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-[#FFFFFF]">
                <Server size={15} className="text-[#FF5A1F]" />
                <span>Best 100% Free-Tier Build (Zero Server Required)</span>
              </div>
              <ul className="space-y-1.5 text-[#D4D4DD] list-disc list-inside leading-relaxed">
                <li><strong>Web & PWA Hosting:</strong> Deploy to <strong>Vercel Hobby</strong> ($0/mo, 100 GB bandwidth, auto HTTPS via included <code>vercel.json</code>) or Firebase Hosting Spark ($0/mo).</li>
                <li><strong>Auth, Database & Live Signaling:</strong> Powered by <strong>Appwrite</strong> (Account Email Auth + Admin labels, Appwrite Databases for workspace snapshots, and Appwrite Realtime for cross-device WebRTC Stage signaling).</li>
                <li><strong>AI Assistant (Whitty & Docs):</strong> Google AI Studio Gemini Free Tier runs directly in browser via REST (`gemini-3.5-flash-lite`).</li>
                <li><strong>Voice / Video / Screen:</strong> Peer-to-peer WebRTC + free Google STUN (<code>stun:stun.l.google.com:19302</code>). No media server cost!</li>
                <li><strong>Required Software:</strong> End users need <strong>no extra software</strong> (works in browser or standalone <code>WhiteCollarsOS.exe</code>). Only Node.js 20+ is needed locally if building from source.</li>
              </ul>
            </div>
          </div>
        )}

        {/* Metrics Footer */}
        <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
          <div className="bg-[#0A0A0D] p-2 rounded-xl border border-[#222229]">
            <div className="text-[#FF5A1F] font-bold">{spaces.length}</div>
            <div className="text-[#8A8A98]">SPACES</div>
          </div>
          <div className="bg-[#0A0A0D] p-2 rounded-xl border border-[#222229]">
            <div className="text-[#FFFFFF] font-bold">{documents.length}</div>
            <div className="text-[#8A8A98]">DOCS</div>
          </div>
          <div className="bg-[#0A0A0D] p-2 rounded-xl border border-[#222229]">
            <div className="text-[#FFFFFF] font-bold">{tasks.length}</div>
            <div className="text-[#8A8A98]">TASKS</div>
          </div>
          <div className="bg-[#0A0A0D] p-2 rounded-xl border border-[#222229]">
            <div className="text-[#FFFFFF] font-bold">{bookmarks.length}</div>
            <div className="text-[#8A8A98]">BOOKMARKS</div>
          </div>
        </div>

        {feedback && (
          <div className="p-2.5 rounded-xl bg-[#FF5A1F]/12 border border-[#FF5A1F]/40 text-xs text-[#FF7847] flex items-center gap-2">
            <Sparkles size={13} className="shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#FFFFFF] text-[#050507] font-bold text-xs hover:bg-[#E4E4E7] transition-colors"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
};
