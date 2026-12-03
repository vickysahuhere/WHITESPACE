import React, { useState, useEffect, useRef } from 'react';
import { appwriteSync, AppwriteAuthUser } from '../../services/appwriteSync';
import { useWorkspace } from '../../context/WorkspaceContext';
import { isReservedCoreHandle } from '../../services/memberIdentity';
import { BrandLogo } from './BrandLogo';
import { Lock, Mail, User, ShieldCheck, ArrowRight, Eye, EyeOff } from 'lucide-react';

function normalizeLoginIdentifier(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed;
  return `${trimmed.toLowerCase().replace(/\s+/g, '')}@whitecollars.os`;
}

export const AuthGateModal: React.FC = () => {
  const { syncAuthMember } = useWorkspace();
  const [checking, setChecking] = useState(() => appwriteSync.isConfigured());
  const [authUser, setAuthUser] = useState<AppwriteAuthUser | null>(() => appwriteSync.getCachedUser());
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const quickUsernames = [
    { handle: 'vicky', label: 'Vicky' },
    { handle: 'arnav', label: 'Arnav' },
    { handle: 'lakshay', label: 'Lakshay' },
    { handle: 'shiwant', label: 'Shiwant' }
  ];

  const syncActiveMemberFromUser = (user: AppwriteAuthUser) => {
    syncAuthMember(user);
  };

  useEffect(() => {
    const cached = appwriteSync.getCachedUser();
    if (cached) {
      syncAuthMember(cached);
    }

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
          syncAuthMember(user);
        }
      })
      .finally(() => {
        if (mounted) setChecking(false);
      });

    const onStorage = () => {
      const next = appwriteSync.getCachedUser();
      setAuthUser(next);
      if (next) {
        syncAuthMember(next);
      } else {
        setIdentifier('');
        setPassword('');
        setFullName('');
        setMode('login');
        setError(null);
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('whitespace-auth-changed', onStorage);
    return () => {
      mounted = false;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('whitespace-auth-changed', onStorage);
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
      if (mode === 'register' && isReservedCoreHandle(email)) {
        throw new Error('This workspace member account already exists. Use Sign In instead.');
      }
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
      <div className="w-full max-w-md bg-[#0C0C11] border border-[#24242E] wc-top-sheen rounded-3xl p-6 sm:p-7 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-[#1D1D26] pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo size={28} />
            <div>
              <h1 className="text-sm font-display font-extrabold tracking-tight text-[#FFFFFF]">
                WHITE COLLARS // ACCESS
              </h1>
              <p className="text-[11px] text-[#8A8A98]">
                Sign in with your username or email to enter WhiteSpace
              </p>
            </div>
          </div>
          <Lock size={16} className="text-[#FF5A1F]" />
        </div>

        {checking ? (
          <div className="py-8 text-center text-xs text-[#8A8A98] font-mono">
            VERIFYING SESSION...
          </div>
        ) : (
          <>
            <div className="flex gap-1.5 bg-[#07070A] p-1 rounded-xl border border-[#202029] text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-lg font-bold transition-colors ${
                  mode === 'login' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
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
                  mode === 'register' ? 'bg-[#FFFFFF] text-[#050507]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {mode === 'login' && (
                <div>
                  <div className="text-[10px] text-[#6E6E7C] mb-1.5 font-mono uppercase tracking-wider">
                    Quick Fill Username
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {quickUsernames.map(u => {
                      const selected = identifier.trim().toLowerCase() === u.handle;
                      return (
                        <button
                          key={u.handle}
                          type="button"
                          onClick={() => {
                            setIdentifier(u.handle);
                            setError(null);
                            passwordInputRef.current?.focus();
                          }}
                          className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            selected
                              ? 'bg-[#FF5A1F] text-[#050507] border-[#FF7847] font-bold'
                              : 'bg-[#07070A] text-[#A8A8B4] border-[#22222C] hover:border-[#FF5A1F]/50 hover:text-[#FFFFFF]'
                          }`}
                        >
                          {u.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-[10px] text-[#8A8A98] mb-1 font-semibold">
                    FULL NAME
                  </label>
                  <div className="relative">
                    <User size={13} className="absolute left-3 top-3 text-[#6E6E7C]" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="e.g. Vicky Sahu"
                      className="w-full bg-[#07070A] border border-[#262632] focus:border-[#FF5A1F] rounded-xl pl-9 pr-3 py-2.5 text-[#FFFFFF] outline-none transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[10px] text-[#8A8A98] mb-1 font-semibold">
                  USERNAME OR EMAIL
                </label>
                <div className="relative">
                  <Mail size={13} className="absolute left-3 top-3 text-[#6E6E7C]" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={e => setIdentifier(e.target.value)}
                    placeholder="vicky or vicky@whitecollars.os"
                    className="w-full bg-[#07070A] border border-[#262632] focus:border-[#FF5A1F] rounded-xl pl-9 pr-3 py-2.5 text-[#FFFFFF] outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] text-[#8A8A98] mb-1 font-semibold">
                  PASSWORD
                </label>
                <div className="relative">
                  <Lock size={13} className="absolute left-3 top-3 text-[#6E6E7C]" />
                  <input
                    ref={passwordInputRef}
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full bg-[#07070A] border border-[#262632] focus:border-[#FF5A1F] rounded-xl pl-9 pr-10 py-2.5 text-[#FFFFFF] outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-2 p-1 text-[#8A8A98] hover:text-[#FFFFFF] rounded-lg transition-colors"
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
                className="w-full py-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#FF7340] disabled:opacity-50 text-[#050507] font-bold flex items-center justify-center gap-2 transition-colors wc-orange-glow interactive-press"
              >
                <span>{loading ? 'AUTHENTICATING...' : mode === 'login' ? 'ENTER WHITESPACE' : 'CREATE & ENTER'}</span>
                <ArrowRight size={14} />
              </button>
            </form>

            <div className="pt-2 border-t border-[#1D1D26] flex items-center justify-between text-[10px] text-[#6E6E7C]">
              <span className="flex items-center gap-1">
                <ShieldCheck size={12} className="text-[#FF5A1F]" />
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
