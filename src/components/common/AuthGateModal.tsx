import React, { useState, useEffect } from 'react';
import { appwriteSync, AppwriteAuthUser } from '../../services/appwriteSync';
import { useWorkspace } from '../../context/WorkspaceContext';
import { BrandLogo } from './BrandLogo';
import { Lock, Mail, User, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';

function normalizeLoginIdentifier(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed;
  return `${trimmed.toLowerCase().replace(/\s+/g, '')}@whitecollars.os`;
}

export const AuthGateModal: React.FC = () => {
  const { members, setActiveMemberId, addMember } = useWorkspace();
  const [checking, setChecking] = useState(() => appwriteSync.isConfigured());
  const [authUser, setAuthUser] = useState<AppwriteAuthUser | null>(() => appwriteSync.getCachedUser());
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncActiveMemberFromUser = (user: AppwriteAuthUser) => {
    const lowerName = user.name.trim().toLowerCase();
    const lowerEmail = user.email.trim().toLowerCase();
    const matched = members.find(
      m =>
        m.email?.toLowerCase() === lowerEmail ||
        m.name.trim().toLowerCase() === lowerName
    );
    if (matched) {
      setActiveMemberId(matched.id);
    } else if (user.name.trim()) {
      const created = addMember(
        user.name.trim(),
        user.isAdmin ? 'ADMIN // MEMBER' : 'CORE // MEMBER',
        '',
        ''
      );
      setActiveMemberId(created.id);
    }
  };

  useEffect(() => {
    if (!appwriteSync.isConfigured()) {
      setChecking(false);
      return;
    }

    let mounted = true;
    appwriteSync
      .getCurrentUser()
      .then(user => {
        if (!mounted) return;
        setAuthUser(user);
        if (user) {
          syncActiveMemberFromUser(user);
        }
      })
      .finally(() => {
        if (mounted) setChecking(false);
      });

    const onStorage = () => {
      setAuthUser(appwriteSync.getCachedUser());
    };
    window.addEventListener('storage', onStorage);
    return () => {
      mounted = false;
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  if (!appwriteSync.isConfigured()) return null;
  if (authUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const email = normalizeLoginIdentifier(identifier);
      const user =
        mode === 'login'
          ? await appwriteSync.loginWithEmail(email, password)
          : await appwriteSync.registerWithEmail(email, password, fullName || identifier);
      setAuthUser(user);
      syncActiveMemberFromUser(user);
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#050507]/95 backdrop-blur-xl flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-md bg-[#0E0E13] border border-[#262630] rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#1E1E26] pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo size={26} />
            <div>
              <h1 className="text-sm font-display font-extrabold tracking-tight text-[#FFFFFF]">
                WHITE COLLARS // ACCESS
              </h1>
              <p className="text-[11px] text-[#8E8E9E]">
                Sign in with your username or email to enter WhiteSpace
              </p>
            </div>
          </div>
          <Lock size={16} className="text-[#8E8E9E]" />
        </div>

        {checking ? (
          <div className="py-8 text-center text-xs text-[#8E8E9E] font-mono">
            VERIFYING SESSION...
          </div>
        ) : (
          <>
            <div className="flex gap-1.5 bg-[#08080B] p-1 rounded-xl border border-[#1E1E26] text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-lg font-bold transition-colors ${
                  mode === 'login' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8E8E9E] hover:text-[#FFFFFF]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-lg font-bold transition-colors ${
                  mode === 'register' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8E8E9E] hover:text-[#FFFFFF]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {mode === 'register' && (
                <div>
                  <label className="block text-[10px] text-[#8E8E9E] mb-1 font-semibold">
                    FULL NAME
                  </label>
                  <div className="relative">
                    <User size={13} className="absolute left-3 top-3 text-[#6E6E7E]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="e.g. Vicky Sahu"
                      className="w-full bg-[#08080B] border border-[#262630] focus:border-[#FFFFFF] rounded-xl pl-9 pr-3 py-2.5 text-[#FFFFFF] outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] text-[#8E8E9E] mb-1 font-semibold">
                  USERNAME OR EMAIL
                </label>
                <div className="relative">
                  <Mail size={13} className="absolute left-3 top-3 text-[#6E6E7E]" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="vicky or vicky@whitecollars.os"
                    className="w-full bg-[#08080B] border border-[#262630] focus:border-[#FFFFFF] rounded-xl pl-9 pr-3 py-2.5 text-[#FFFFFF] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-[#8E8E9E] mb-1 font-semibold">
                  PASSWORD
                </label>
                <div className="relative">
                  <Lock size={13} className="absolute left-3 top-3 text-[#6E6E7E]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full bg-[#08080B] border border-[#262630] focus:border-[#FFFFFF] rounded-xl pl-9 pr-10 py-2.5 text-[#FFFFFF] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 p-1 text-[#8E8E9E] hover:text-[#FFFFFF] rounded-lg transition-colors"
                  >
                    {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[11px]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#E4E4E7] disabled:opacity-50 text-[#050507] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <span>{loading ? 'AUTHENTICATING...' : mode === 'login' ? 'ENTER WHITESPACE' : 'CREATE & ENTER'}</span>
                <ArrowRight size={14} />
              </button>
            </form>

            <div className="pt-2 border-t border-[#1E1E26] flex items-center justify-between text-[10px] text-[#6E6E7E]">
              <span className="flex items-center gap-1">
                <ShieldCheck size={12} />
                <span>Appwrite Auth Session</span>
              </span>
              <span>Attach real email later in Cloud Sync</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
