import React, { useState, useEffect, useRef } from 'react';
import { BrowserTab } from '../../types';
import { useBrowser, resolveBrowserTarget } from '../../context/BrowserContext';
import { useDocuments } from '../../context/DocumentContext';
import { cursorSpotlightProps } from '../../hooks/useCursorGlow';
import {
  ExternalLink,
  Bookmark,
  FileDown,
  Check,
  Plus,
  X,
  Search,
  Globe
} from 'lucide-react';

interface EmbeddedWebViewportProps {
  tab: BrowserTab;
  reloadNonce?: number;
}

interface SearchHit {
  title: string;
  snippet: string;
  url: string;
  source: string;
}

const WebViewTag = 'webview' as any;

function isWebIframeBlockedUrl(url: string): boolean {
  return /^https?:\/\/(www\.)?(google\.|duckduckgo\.)/i.test(url.trim());
}

function extractQueryFromSearchUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.searchParams.get('q') || parsed.searchParams.get('search') || '';
  } catch {
    return '';
  }
}

interface ElectronWebViewProps {
  tab: BrowserTab;
  reloadNonce: number;
  onSyncTab: (tabId: string, partial: Partial<BrowserTab>) => void;
}

const ElectronWebView: React.FC<ElectronWebViewProps> = ({ tab, reloadNonce, onSyncTab }) => {
  const webviewRef = useRef<any>(null);
  const initialUrlRef = useRef<string>(tab.url);
  const lastNavigatedUrlRef = useRef<string>(tab.url);
  const domReadyRef = useRef<boolean>(false);
  const prevReloadNonceRef = useRef<number>(reloadNonce);

  useEffect(() => {
    const el = webviewRef.current;
    if (!el) return;

    const handleDomReady = () => {
      domReadyRef.current = true;
      if (lastNavigatedUrlRef.current && el.getURL && el.getURL() !== lastNavigatedUrlRef.current) {
        el.loadURL(lastNavigatedUrlRef.current).catch(() => {});
      }
    };

    const handleDidNavigate = (e: any) => {
      if (e?.url && e.url !== lastNavigatedUrlRef.current) {
        lastNavigatedUrlRef.current = e.url;
        onSyncTab(tab.id, { url: e.url });
      }
    };

    const handleTitleUpdate = (e: any) => {
      if (e?.title) {
        onSyncTab(tab.id, { title: e.title });
      }
    };

    el.addEventListener('dom-ready', handleDomReady);
    el.addEventListener('did-navigate', handleDidNavigate);
    el.addEventListener('did-navigate-in-page', handleDidNavigate);
    el.addEventListener('page-title-updated', handleTitleUpdate);

    return () => {
      el.removeEventListener('dom-ready', handleDomReady);
      el.removeEventListener('did-navigate', handleDidNavigate);
      el.removeEventListener('did-navigate-in-page', handleDidNavigate);
      el.removeEventListener('page-title-updated', handleTitleUpdate);
    };
  }, [tab.id, onSyncTab]);

  useEffect(() => {
    const el = webviewRef.current;
    if (!el || tab.url === lastNavigatedUrlRef.current) return;
    lastNavigatedUrlRef.current = tab.url;
    if (domReadyRef.current && typeof el.loadURL === 'function') {
      el.loadURL(tab.url).catch(() => {});
    } else {
      el.setAttribute('src', tab.url);
    }
  }, [tab.url]);

  useEffect(() => {
    if (reloadNonce === prevReloadNonceRef.current) return;
    prevReloadNonceRef.current = reloadNonce;
    const el = webviewRef.current;
    if (el && domReadyRef.current && typeof el.reload === 'function') {
      el.reload();
    }
  }, [reloadNonce]);

  return (
    <WebViewTag
      key={tab.id}
      ref={webviewRef}
      src={initialUrlRef.current}
      allowpopups="true"
      className="w-full h-full border-none bg-[#FFFFFF]"
    />
  );
};

export const EmbeddedWebViewport: React.FC<EmbeddedWebViewportProps> = ({ tab, reloadNonce = 0 }) => {
  const {
    navigateTab,
    updateTab,
    indexTabToSpace,
    bookmarks,
    addBookmark,
    removeBookmark,
    searchEngine,
    setSearchEngine
  } = useBrowser();
  const { setActiveDocumentId } = useDocuments();

  const isElectronDesktop =
    typeof window !== 'undefined' && Boolean((window as any).whiteCollarsDesktop?.isDesktop);

  const [indexedFeedback, setIndexedFeedback] = useState<string | null>(null);
  const [showAddBm, setShowAddBm] = useState(false);
  const [bmName, setBmName] = useState('');
  const [bmUrl, setBmUrl] = useState('');

  const isSearchUrl = tab.url.startsWith('search://');
  const isBlockedOnWeb = !isElectronDesktop && !isSearchUrl && isWebIframeBlockedUrl(tab.url);
  const activeQuery = isSearchUrl
    ? decodeURIComponent(tab.url.slice('search://'.length))
    : isBlockedOnWeb
    ? extractQueryFromSearchUrl(tab.url)
    : '';

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [searchResults, setSearchResults] = useState<SearchHit[]>([]);
  const [instantAnswer, setInstantAnswer] = useState<string>('');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (isSearchUrl || isBlockedOnWeb) {
      setSearchInput(activeQuery);
      if (activeQuery.trim()) {
        runFreeSearch(activeQuery.trim());
      } else {
        setSearchResults([]);
        setInstantAnswer('');
      }
    }
  }, [tab.url, isSearchUrl, isBlockedOnWeb, reloadNonce]);

  const runFreeSearch = async (query: string) => {
    setSearching(true);
    setInstantAnswer('');
    const combined: SearchHit[] = [];

    await Promise.allSettled([
      fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`)
        .then(r => r.json())
        .then(data => {
          if (data?.AbstractText) {
            setInstantAnswer(data.AbstractText);
          }
          if (data?.AbstractURL && data?.Heading) {
            combined.push({
              title: data.Heading,
              snippet: data.AbstractText || 'Instant Answer Summary',
              url: data.AbstractURL,
              source: 'DuckDuckGo'
            });
          }
          if (Array.isArray(data?.RelatedTopics)) {
            data.RelatedTopics.slice(0, 4).forEach((t: any) => {
              if (t?.Text && t?.FirstURL) {
                combined.push({
                  title: t.Text.split(' - ')[0]?.slice(0, 70) || 'Result',
                  snippet: t.Text,
                  url: t.FirstURL,
                  source: 'DuckDuckGo'
                });
              }
            });
          }
        }),

      fetch(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=5&format=json&origin=*`)
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data) && Array.isArray(data[1])) {
            const titles: string[] = data[1];
            const descs: string[] = data[2] || [];
            const links: string[] = data[3] || [];
            titles.forEach((title, i) => {
              if (links[i]) {
                combined.push({
                  title,
                  snippet: descs[i] || `Wikipedia article for ${title}`,
                  url: links[i],
                  source: 'Wikipedia'
                });
              }
            });
          }
        }),

      fetch(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=4`)
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data?.hits)) {
            data.hits.forEach((h: any) => {
              if (h?.title && h?.url) {
                combined.push({
                  title: h.title,
                  snippet: `${h.points || 0} points · ${h.num_comments || 0} comments`,
                  url: h.url,
                  source: 'Web / HN'
                });
              }
            });
          }
        })
    ]);

    setSearchResults(combined);
    setSearching(false);
  };

  const handleIndexToSpace = () => {
    const doc = indexTabToSpace(tab);
    if (doc) {
      setActiveDocumentId(doc.id);
      setIndexedFeedback(`INDEXED // ${doc.title}`);
      setTimeout(() => setIndexedFeedback(null), 2500);
    }
  };

  const handleCreateBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bmUrl.trim()) return;
    addBookmark(bmName || bmUrl, bmUrl);
    setBmName('');
    setBmUrl('');
    setShowAddBm(false);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#050507] overflow-hidden font-mono select-none">
      {/* Compact Bookmarks & Page Actions Bar */}
      <div className="h-9 bg-[#0A0A0D] border-b border-[#222229] px-3 flex items-center justify-between gap-3 text-xs shrink-0 relative">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <Bookmark size={11} className="text-[#FF5A1F] shrink-0 mr-0.5" />

          {bookmarks.map(bm => {
            const isCurrent = tab.url === bm.url || (bm.url !== 'search://' && tab.url.startsWith(bm.url));
            return (
              <div
                key={bm.id}
                className={`group flex items-center rounded-lg border transition-colors shrink-0 ${
                  isCurrent
                    ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847] font-bold'
                    : 'bg-[#111115] text-[#D4D4DD] border-[#2D2D36] hover:text-[#FFFFFF] hover:border-[#FF5A1F]/50'
                }`}
              >
                <button
                  onClick={() => navigateTab(tab.id, bm.url)}
                  className="px-2.5 py-0.5 text-[10px]"
                >
                  {bm.name}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeBookmark(bm.id);
                  }}
                  title="Remove bookmark"
                  className={`pr-1.5 opacity-0 group-hover:opacity-100 transition-opacity ${
                    isCurrent ? 'text-[#FFFFFF]' : 'text-[#8A8A98] hover:text-red-400'
                  }`}
                >
                  <X size={10} />
                </button>
              </div>
            );
          })}

          <button
            onClick={() => {
              setBmName(tab.title || '');
              setBmUrl(tab.url.startsWith('http') ? tab.url : 'https://');
              setShowAddBm(!showAddBm);
            }}
            className="px-2 py-0.5 rounded-lg bg-[#111115] hover:bg-[#16161B] border border-dashed border-[#34343F] hover:border-[#FF5A1F] text-[10px] text-[#D4D4DD] hover:text-[#FFFFFF] flex items-center gap-1 shrink-0 transition-colors"
            title="Add new bookmark"
          >
            <Plus size={11} className="text-[#FF5A1F]" />
            <span>Add</span>
          </button>
        </div>

        {showAddBm && (
          <form
            onSubmit={handleCreateBookmark}
            className="absolute top-9 left-3 z-50 w-80 bg-[#101014] border border-[#2D2D36] wc-top-sheen rounded-2xl p-3 shadow-2xl space-y-2 animate-fade-in"
          >
            <div className="flex items-center justify-between text-xs font-sans font-bold text-[#FFFFFF]">
              <span>Add Bookmark</span>
              <button type="button" onClick={() => setShowAddBm(false)} className="text-[#8A8A98] hover:text-[#FFFFFF]">
                <X size={13} />
              </button>
            </div>
            <input
              type="text"
              placeholder="Name"
              value={bmName}
              onChange={e => setBmName(e.target.value)}
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-lg px-2.5 py-1.5 text-xs text-[#FFFFFF]"
            />
            <input
              type="text"
              required
              placeholder="https://..."
              value={bmUrl}
              onChange={e => setBmUrl(e.target.value)}
              className="w-full bg-[#050507] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-lg px-2.5 py-1.5 text-xs text-[#FFFFFF]"
            />
            <button
              type="submit"
              className="w-full py-1.5 rounded-lg bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs hover:bg-[#FF7340]"
            >
              Save Bookmark
            </button>
          </form>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleIndexToSpace}
            title="Save page reference into Space Docs & RAG"
            className={`interactive-press px-2.5 py-0.5 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 transition-all ${
              indexedFeedback
                ? 'bg-[#FF5A1F] text-[#FFFFFF] border-[#FF7847]'
                : 'bg-[#111115] hover:bg-[#16161B] text-[#FFFFFF] border-[#2D2D36] hover:border-[#FF5A1F]'
            }`}
          >
            {indexedFeedback ? <Check size={11} /> : <FileDown size={11} className="text-[#FF5A1F]" />}
            <span>{indexedFeedback || 'INDEX TO DOCS'}</span>
          </button>

          {tab.url.startsWith('http') && (
            <a
              href={tab.url}
              target="_blank"
              rel="noreferrer"
              className="px-2 py-0.5 rounded-lg bg-[#111115] hover:bg-[#16161B] text-[#D4D4DD] hover:text-[#FFFFFF] text-[10px] border border-[#222229] flex items-center gap-1 transition-colors"
            >
              <span>OPEN</span>
              <ExternalLink size={10} />
            </a>
          )}
        </div>
      </div>

      {/* Viewport: New Tab Search / Google Web Fallback / Native Electron WebView / Standard Iframe */}
      {isSearchUrl || isBlockedOnWeb ? (
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 bg-[#050507] custom-scrollbar select-text">
          <div className="max-w-2xl mx-auto space-y-6 pt-4">
            <div className="text-center space-y-1.5">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FF5A1F]/12 border border-[#FF5A1F]/35 text-[10px] font-mono font-bold text-[#FF7847] mb-1">
                {tab.url.includes('duckduckgo.')
                  ? 'DUCKDUCKGO SEARCH'
                  : searchEngine === 'google' || tab.url.includes('google.')
                  ? 'GOOGLE SEARCH'
                  : 'FREE WEB SEARCH'}
              </div>
              <h2 className="text-xl font-display font-extrabold text-[#FFFFFF] tracking-tight">
                {tab.url.includes('duckduckgo.')
                  ? 'DuckDuckGo & Web Search'
                  : searchEngine === 'google' || tab.url.includes('google.')
                  ? 'Google & Web Search'
                  : 'Web Search'}
              </h2>
              <p className="text-xs font-sans text-[#8A8A98]">
                {isBlockedOnWeb
                  ? `${tab.url.includes('duckduckgo.') ? 'DuckDuckGo' : 'Google'} blocks cross-origin iframe embedding in web browsers — open results in a browser tab or browse instant results below.`
                  : searchEngine === 'google'
                  ? isElectronDesktop
                    ? 'Search Google directly inside the desktop browser tab'
                    : 'Searches open directly on Google with instant in-app fallback results'
                  : 'DuckDuckGo, Wikipedia & Hacker News open search'}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchInput.trim();
                if (!q) return;
                const resolved = resolveBrowserTarget(q, searchEngine);
                if (!isElectronDesktop && isWebIframeBlockedUrl(resolved)) {
                  window.open(resolved, '_blank', 'noopener,noreferrer');
                }
                navigateTab(tab.id, q);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                placeholder="Type your search query..."
                className="flex-1 bg-[#101014] border border-[#2D2D36] focus:border-[#FF5A1F] rounded-2xl px-4 py-3 text-sm font-sans text-[#FFFFFF] outline-none transition-colors"
              />
              <button
                type="submit"
                disabled={searching}
                className="interactive-press px-5 py-3 rounded-2xl bg-[#FF5A1F] hover:bg-[#FF7340] text-[#FFFFFF] font-display font-bold text-xs flex items-center gap-2 shrink-0 wc-orange-glow"
              >
                <Search size={14} />
                <span>{searching ? 'Searching...' : 'Search'}</span>
              </button>
            </form>

            {isBlockedOnWeb && (
              <div className="p-4 rounded-2xl bg-[#101014] border border-[#2D2D36] flex flex-wrap items-center justify-between gap-3 font-sans">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Globe size={16} className="text-[#FF5A1F] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#FFFFFF] truncate">
                      {tab.url.includes('duckduckgo.')
                        ? activeQuery ? `DuckDuckGo Search: "${activeQuery}"` : 'DuckDuckGo'
                        : activeQuery ? `Google Search: "${activeQuery}"` : 'Google Home'}
                    </div>
                    <div className="text-[11px] font-mono text-[#8A8A98] truncate">{tab.url}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={tab.url}
                    target="_blank"
                    rel="noreferrer"
                    className="interactive-press px-3.5 py-2 rounded-xl bg-[#FFFFFF] text-[#050507] font-bold text-xs flex items-center gap-1.5 hover:bg-[#E4E4E7] transition-colors"
                  >
                    <span>Open on {tab.url.includes('duckduckgo.') ? 'DuckDuckGo' : 'Google'}</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchEngine('free');
                      navigateTab(tab.id, activeQuery ? `search://${encodeURIComponent(activeQuery)}` : 'search://');
                    }}
                    className="interactive-press px-3 py-2 rounded-xl bg-[#16161B] border border-[#2D2D36] hover:border-[#FF5A1F] text-xs font-semibold text-[#D4D4DD] hover:text-[#FFFFFF] transition-colors"
                  >
                    Use In-App Search
                  </button>
                </div>
              </div>
            )}

            {instantAnswer && (
              <div className="p-4 rounded-2xl bg-[#101014] border border-[#FF5A1F]/40 wc-top-sheen space-y-1.5 font-sans">
                <div className="text-[10px] font-mono font-bold text-[#FF5A1F] uppercase">Instant Summary</div>
                <p className="text-sm text-[#E4E4E7] leading-relaxed">{instantAnswer}</p>
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="space-y-2.5 font-sans">
                <div className="flex items-center justify-between text-xs text-[#8A8A98] font-mono">
                  <span>{searchResults.length} RESULTS</span>
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(searchInput)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-[#FF5A1F] flex items-center gap-1"
                  >
                    Google Results <ExternalLink size={11} />
                  </a>
                </div>
                {searchResults.map((hit, idx) => (
                  <div
                    key={idx}
                    onClick={() => navigateTab(tab.id, hit.url)}
                    {...cursorSpotlightProps}
                    className="cursor-spotlight p-4 rounded-2xl bg-[#101014] hover:bg-[#16161B] border border-[#222229] hover:border-[#FF5A1F]/50 cursor-pointer transition-all space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-display font-bold text-[#FFFFFF]">{hit.title}</div>
                      <span className="px-2 py-0.5 rounded-md bg-[#FF5A1F]/12 border border-[#FF5A1F]/35 text-[10px] font-mono text-[#FF7847] shrink-0">
                        {hit.source}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#8A8A98] truncate">{hit.url}</div>
                    <p className="text-xs text-[#A8A8B4] leading-relaxed line-clamp-2">{hit.snippet}</p>
                  </div>
                ))}
              </div>
            )}

            {!searching && searchInput.trim() && searchResults.length === 0 && (
              <div className="p-6 rounded-2xl bg-[#101014] border border-[#222229] text-center space-y-3 font-sans">
                <div className="text-sm text-[#D4D4DD]">No direct snippet for &quot;{searchInput}&quot;.</div>
                <div className="flex flex-wrap justify-center gap-2">
                  <a
                    href={`https://www.google.com/search?q=${encodeURIComponent(searchInput)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#FFFFFF] font-bold text-xs flex items-center gap-1.5"
                  >
                    <span>Search Google</span>
                    <ExternalLink size={12} />
                  </a>
                  <button
                    onClick={() => navigateTab(tab.id, `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(searchInput)}`)}
                    className="px-4 py-2 rounded-xl bg-[#16161B] border border-[#2D2D36] text-[#FFFFFF] font-bold text-xs"
                  >
                    Search Wikipedia
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 relative bg-[#050507] overflow-hidden flex flex-col">
          {isElectronDesktop ? (
            <ElectronWebView tab={tab} reloadNonce={reloadNonce} onSyncTab={updateTab} />
          ) : (
            <iframe
              key={`${tab.url}-${reloadNonce}`}
              src={tab.url}
              title={tab.title}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              className="w-full h-full border-none bg-[#050507]"
            />
          )}
        </div>
      )}
    </div>
  );
};
