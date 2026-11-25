import React, { useState } from 'react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { detectFormat } from '../../services/documentParser';
import { X, Cloud, Link2, FolderOpen, Check, AlertCircle, RotateCw, Search } from 'lucide-react';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
}

const GOOGLE_CLIENT_ID_KEY = 'whitespace_google_client_id';

function extractGoogleIdAndType(urlOrId: string): { id: string; kind: 'doc' | 'sheet' | 'file' } | null {
  const raw = urlOrId.trim();
  if (!raw) return null;

  const docMatch = raw.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (docMatch) return { id: docMatch[1], kind: 'doc' };

  const sheetMatch = raw.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (sheetMatch) return { id: sheetMatch[1], kind: 'sheet' };

  const fileMatch = raw.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
  if (fileMatch) return { id: fileMatch[1], kind: 'file' };

  if (/^[a-zA-Z0-9_-]{15,}$/.test(raw)) {
    return { id: raw, kind: 'file' };
  }

  return null;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({ isOpen, onClose }) => {
  const { activeSpace, setActiveView } = useWorkspace();
  const { createDocument, setActiveDocumentId } = useDocuments();

  const [activeTab, setActiveTab] = useState<'link' | 'oauth'>('link');
  const [driveUrl, setDriveUrl] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Free Google OAuth Drive Browser State
  const [clientId, setClientId] = useState(
    () => localStorage.getItem(GOOGLE_CLIENT_ID_KEY) || (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
  );
  const [accessToken, setAccessToken] = useState<string>('');
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const handleImportByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsed = extractGoogleIdAndType(driveUrl);
    if (!parsed) {
      setErrorMsg('Please paste a valid Google Drive, Google Docs, or Google Sheets link or File ID.');
      return;
    }

    setIsLoading(true);
    try {
      let fetchUrl = '';
      let defaultFormat: 'txt' | 'csv' | 'md' = 'txt';

      if (parsed.kind === 'doc') {
        fetchUrl = `https://docs.google.com/document/d/${parsed.id}/export?format=txt`;
        defaultFormat = 'txt';
      } else if (parsed.kind === 'sheet') {
        fetchUrl = `https://docs.google.com/spreadsheets/d/${parsed.id}/export?format=csv`;
        defaultFormat = 'csv';
      } else {
        fetchUrl = `https://drive.google.com/uc?export=download&id=${parsed.id}`;
      }

      const res = await fetch(fetchUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Make sure the file is shared ("Anyone with link can view") or use Google OAuth tab.`);
      }

      const text = await res.text();
      if (text.includes('<!DOCTYPE html>') && text.includes('accounts.google.com')) {
        throw new Error('This Google Drive file is private. Either set sharing to "Anyone with the link" or sign in via the Google Account tab.');
      }

      const title = customTitle.trim() || `DRIVE_${parsed.id.slice(0, 8).toUpperCase()}`;
      const fmt = customTitle.includes('.') ? detectFormat(customTitle) : defaultFormat;
      const doc = createDocument(activeSpace.id, title.replace(/\.[^/.]+$/, ''), text, fmt);
      setActiveDocumentId(doc.id);
      setActiveView('editor');
      setSuccessMsg(`Imported "${doc.title}.${doc.format}" (${text.length} chars) into Docs!`);
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 1000);
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
        'Could not fetch file directly. Note: Electron desktop strips CORS; on web browsers use "Anyone with link" sharing or OAuth Sign-In.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const loadGisScript = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if ((window as any).google?.accounts?.oauth2) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed loading Google Identity Services script.'));
      document.head.appendChild(script);
    });
  };

  const handleConnectGoogleDrive = async () => {
    setErrorMsg(null);
    const trimmed = clientId.trim();
    if (!trimmed) {
      setErrorMsg('Enter your free Google Cloud OAuth Client ID first (enable Google Drive API in free Google Cloud console).');
      return;
    }
    localStorage.setItem(GOOGLE_CLIENT_ID_KEY, trimmed);

    setIsLoading(true);
    try {
      await loadGisScript();
      const tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
        client_id: trimmed,
        scope: 'https://www.googleapis.com/auth/drive.readonly',
        callback: async (resp: any) => {
          if (resp.error) {
            setErrorMsg(`Google OAuth error: ${resp.error}`);
            setIsLoading(false);
            return;
          }
          setAccessToken(resp.access_token);
          await listDriveFiles(resp.access_token);
        }
      });
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Google sign-in failed.');
      setIsLoading(false);
    }
  };

  const listDriveFiles = async (token: string, queryText = '') => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const q = queryText.trim()
        ? `trashed=false and name contains '${queryText.replace(/'/g, "\\'")}'`
        : 'trashed=false';
      const url = `https://www.googleapis.com/drive/v3/files?pageSize=25&fields=files(id,name,mimeType,modifiedTime)&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error(`Drive API returned ${res.status}`);
      const data = await res.json();
      setDriveFiles(data.files || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed listing Google Drive files.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportOAuthFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      let url = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`;
      let format = detectFormat(file.name);

      if (file.mimeType === 'application/vnd.google-apps.document') {
        url = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`;
        format = 'txt';
      } else if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
        url = `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/csv`;
        format = 'csv';
      }

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const content = await res.text();
      const baseTitle = file.name.replace(/\.[^/.]+$/, '');
      const doc = createDocument(activeSpace.id, baseTitle, content, format);
      setActiveDocumentId(doc.id);
      setActiveView('editor');
      setSuccessMsg(`Imported "${doc.title}.${doc.format}" from Google Drive!`);
      setTimeout(() => {
        onClose();
        setSuccessMsg(null);
      }, 900);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not import selected file.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-[#050507]/85 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-3xl p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#222229]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 flex items-center justify-center text-[#FF5A1F]">
              <Cloud size={16} />
            </div>
            <div>
              <h3 className="text-sm font-display font-bold text-[#FFFFFF]">Import from Google Drive</h3>
              <p className="text-[11px] text-[#8A8A98]">Fetch Drive files, Google Docs, or Sheets directly into {activeSpace.name}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-[#8A8A98] hover:text-[#FFFFFF] p-1 rounded-lg hover:bg-[#1E1E25]">
            <X size={16} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-2 bg-[#050507] p-1 rounded-xl border border-[#222229]">
          <button
            onClick={() => setActiveTab('link')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'link' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
            }`}
          >
            <Link2 size={13} />
            <span>Direct Drive Link (Instant)</span>
          </button>
          <button
            onClick={() => setActiveTab('oauth')}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'oauth' ? 'bg-[#FF5A1F] text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-[#FFFFFF]'
            }`}
          >
            <FolderOpen size={13} />
            <span>Browse My Google Drive</span>
          </button>
        </div>

        {activeTab === 'link' ? (
          <form onSubmit={handleImportByUrl} className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold text-[#8A8A98] uppercase">
                GOOGLE DRIVE / DOCS / SHEETS LINK OR FILE ID
              </label>
              <input
                type="text"
                required
                value={driveUrl}
                onChange={e => setDriveUrl(e.target.value)}
                placeholder="https://docs.google.com/document/d/... or https://drive.google.com/file/d/..."
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3.5 py-2.5 text-xs text-[#FFFFFF]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold text-[#8A8A98] uppercase">
                OPTIONAL FILE NAME & EXTENSION (e.g. notes.py, data.json)
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={e => setCustomTitle(e.target.value)}
                placeholder="Leave blank to auto-detect..."
                className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3.5 py-2 text-xs text-[#FFFFFF]"
              />
            </div>

            <div className="text-[11px] text-[#8A8A98] bg-[#16161B] border border-[#222229] rounded-xl p-3 leading-relaxed">
              Tip: Set Google Drive sharing to <strong className="text-[#FFFFFF]">Anyone with the link (Viewer)</strong> for 1-click import without any OAuth setup.
            </div>

            <button
              type="submit"
              disabled={isLoading || !driveUrl.trim()}
              className="w-full py-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#FF7340] disabled:opacity-40 text-[#FFFFFF] font-bold text-xs flex items-center justify-center gap-2 transition-all wc-orange-glow"
            >
              {isLoading ? <RotateCw size={14} className="animate-spin" /> : <Cloud size={14} />}
              <span>{isLoading ? 'FETCHING FROM GOOGLE DRIVE...' : 'FETCH & IMPORT TO DOCS'}</span>
            </button>
          </form>
        ) : (
          <div className="space-y-3 flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono font-bold text-[#8A8A98] uppercase">
                FREE GOOGLE OAUTH CLIENT ID (DRIVE.READONLY)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={clientId}
                  onChange={e => setClientId(e.target.value)}
                  placeholder="123456789-xxxx.apps.googleusercontent.com"
                  className="flex-1 bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-xl px-3 py-2 text-xs text-[#FFFFFF]"
                />
                <button
                  onClick={handleConnectGoogleDrive}
                  disabled={isLoading}
                  className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs shrink-0"
                >
                  {accessToken ? 'Reconnect' : 'Sign In'}
                </button>
              </div>
            </div>

            {accessToken && (
              <>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Filter Drive files..."
                    className="flex-1 bg-[#050507] border border-[#2D2D36] rounded-xl px-3 py-1.5 text-xs text-[#FFFFFF]"
                  />
                  <button
                    onClick={() => listDriveFiles(accessToken, searchQuery)}
                    className="px-3 py-1.5 rounded-xl bg-[#16161B] border border-[#2D2D36] text-xs font-semibold text-[#FFFFFF] flex items-center gap-1"
                  >
                    <Search size={12} className="text-[#FF5A1F]" /> Search
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar max-h-56">
                  {driveFiles.map(f => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[#0A0A0D] border border-[#222229] hover:border-[#FF5A1F]/50 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-semibold text-[#FFFFFF] truncate">{f.name}</div>
                        <div className="text-[10px] text-[#8A8A98] truncate">{f.mimeType}</div>
                      </div>
                      <button
                        onClick={() => handleImportOAuthFile(f)}
                        className="px-3 py-1 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-[11px] shrink-0"
                      >
                        Import
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-start gap-2">
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-2.5 rounded-xl bg-[#FF5A1F]/15 border border-[#FF5A1F]/40 text-xs text-[#FF7847] flex items-center gap-2">
            <Check size={14} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};
