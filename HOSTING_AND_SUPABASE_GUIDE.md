# White Collars (WHITESPACE) // 100% Free Hosting & Supabase Guide

Because you do **not** have a paid backend server, WHITESPACE is architected as a **Zero-Server, 100% Free-Tier Stack**. Every component works permanently within free quotas with zero credit card required.

---

## 1. Recommended Greatest Free Build Stack

| Layer | Best Free Service | Free Quota (As of 2026) | Purpose in WHITESPACE |
| :--- | :--- | :--- | :--- |
| **Web & PWA Hosting** | **Vercel Hobby Tier** *(Primary Recommended)* | Unlimited static deploys, **100 GB/month** bandwidth, automatic HTTPS, global CDN | Hosts the Vite + React app (`dist/`) and mobile PWA (`vercel.json` is already included). |
| **Alternative Web Host** | **Firebase Hosting (Spark)** or **Cloudflare Pages** | Firebase Spark: 10 GB/mo; Cloudflare Pages: Unlimited bandwidth | Instant drop-in fallback if you prefer Firebase or Cloudflare. |
| **Database & Real-Time** | **Supabase Free Tier** | **500 MB** PostgreSQL, **1 GB** File Storage, **50,000 MAU** Auth, **200 concurrent** Realtime connections, **2M Realtime messages/mo** | Syncs Spaces, Docs, Tasks/Calendar, Shared Tabs, Bookmarks, and relays WebRTC Stage SDP/ICE signaling across different computers. |
| **AI Intelligence (Whitty & Docs)** | **Google AI Studio (Gemini Free Tier)** | Free RPM/TPM quota on `gemini-3.5-flash-lite` & `gemini-3.5-flash` | Powers Whitty chat, project grounding, and Docs AI Guess directly from the browser (`generativelanguage.googleapis.com`). |
| **Voice / Video / Screen** | **WebRTC P2P Mesh + Google Public STUN** | **100% Free Forever** (`stun:stun.l.google.com:19302`) | Direct peer-to-peer 510 kbps Opus audio, camera video, and 240p–2K screen sharing without paying for video servers. |
| **Windows Desktop App** | **Electron Portable `.exe`** | **$0** (Built locally) | Runs natively on Windows with X-Frame-Options stripping and per-window screen capture. |

> **Important Note on NAT / Strict Firewalls:** WebRTC uses free Google STUN for peer-to-peer calling. If two users are on strict symmetric corporate/college Wi-Fi that blocks direct P2P UDP, you can optionally add a free TURN server (e.g., Metered.ca Free Tier = 500 MB/month free) without paying anything.

---

## 2. Software Needed

- **For Team Users (Web / Mobile / Desktop):**
  - **Zero extra software needed!** Open the deployed Vercel URL in Chrome/Edge/Safari (can also click "Install App" as a PWA), or double-click `WhiteCollarsOS.exe` on Windows.
- **For Developer Deploying / Building:**
  1. **Node.js v20+** (already installed on your PC)
  2. **Git** + free **GitHub** account (for Vercel auto-deploy on push)
  3. Free **Supabase** account (`supabase.com`)
  4. Free **Vercel** account (`vercel.com`)
  5. *(Optional for Google Drive Picker)* Free **Google Cloud** project with **Google Drive API** enabled (OAuth Client ID — $0). Note: Public/shared Drive links work without any Google Cloud setup!

---

## 3. Supabase Free-Tier Setup (5 Minutes)

1. Go to **[supabase.com](https://supabase.com)** and create a **Free Plan** project.
2. Open **SQL Editor -> New Query**, paste the contents of `supabase/schema.sql` from this repository, and click **Run**.
3. Go to **Project Settings -> API** and copy:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **anon public key** (`eyJhbGci...`)
4. Either:
   - Paste both directly inside WHITESPACE -> **TopBar Cloud Icon -> Supabase Cloud & Stage P2P** (saved safely in your browser), **OR**
   - Add them as Environment Variables in Vercel (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
5. Click **Test Connection**, **Enable Live P2P Stage Signaling**, and **Push to Supabase**!

---

## 4. One-Click Deploy to Vercel (Free Hobby Tier)

1. Push your repository to GitHub (`.env.local` is ignored by `.gitignore` so secrets are never pushed).
2. Go to **[vercel.com/new](https://vercel.com/new)** and import your GitHub repo.
3. Vercel auto-detects `vercel.json` (`npm run build` -> `dist`).
4. *(Optional)* Under **Settings -> Environment Variables**, add:
   - `VITE_GEMINI_API_KEY` (your free Gemini key — or let each user paste their own free key in TopBar)
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Click **Deploy**. Your team now has a live HTTPS URL that works on PC & Mobile PWA (HTTPS is required for WebRTC Mic/Camera/Screen Sharing on remote hosts, and Vercel gives HTTPS automatically for free!).

---

## 5. Free Quota Safety Tips (Stay 100% Free)
- **Supabase Pause Rule:** Free Supabase projects pause after 7 days of zero database activity; simply click "Restore" in the dashboard or push a sync once a week.
- **Gemini Key Security:** On a public Vercel deployment, either set HTTP Referrer restrictions on your Gemini key in Google AI Studio to your `.vercel.app` domain, or omit `VITE_GEMINI_API_KEY` from Vercel Env Vars and let each teammate enter their own free Gemini key in TopBar (`GEMINI` pill).
- **Local RAG & Docs:** All BM25 search indexing happens 100% locally in memory (`<1ms`, zero API calls, zero token cost).
