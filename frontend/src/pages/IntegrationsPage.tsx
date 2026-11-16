import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import { SnapchatPlatformStatus, AdapterStatus, CreativeKitShareResult } from '../types';
import {
  ShieldAlert,
  CheckCircle2,
  AlertOctagon,
  AlertCircle,
  Cpu,
  MessageCircle,
  Key,
  Check,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  LogIn,
  LogOut,
  Share2,
  Lock,
  Sparkles,
  Camera,
  Smartphone,
  Copy,
  RefreshCw,
  Loader2
} from 'lucide-react';

export const IntegrationsPage: React.FC = () => {
  const [snapStatus, setSnapStatus] = useState<SnapchatPlatformStatus | null>(null);
  const [adapters, setAdapters] = useState<AdapterStatus[]>([]);
  const [verifyingWA, setVerifyingWA] = useState<boolean>(false);
  const [waVerifyResult, setWaVerifyResult] = useState<{ valid: boolean; details: string } | null>(null);

  // Snapchat interactive & connection states
  const [connectingSnap, setConnectingSnap] = useState<boolean>(false);
  const [snapError, setSnapError] = useState<string | null>(null);
  const [snapSuccess, setSnapSuccess] = useState<string | null>(null);
  const [copiedRedirectUri, setCopiedRedirectUri] = useState<boolean>(false);
  const [refreshingSnap, setRefreshingSnap] = useState<boolean>(false);

  // Snapchat Creative Kit sharing states
  const [snapShareText, setSnapShareText] = useState<string>('Chatting with GhostMate AI! ✨');
  const [snapShareUrl, setSnapShareUrl] = useState<string>('https://ghostmate.ai');
  const [sharingSnap, setSharingSnap] = useState<boolean>(false);
  const [snapShareResult, setSnapShareResult] = useState<CreativeKitShareResult | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const [snap, ad] = await Promise.all([
        api.getSnapchatStatus(),
        api.getAdapters()
      ]);
      setSnapStatus(snap);
      setAdapters(ad.adapters || []);
    } catch (e) {
      console.error('Failed to load platform status', e);
    }
  }, []);

  useEffect(() => {
    loadStatus();

    // Check if redirected back to frontend with query parameters
    const params = new URLSearchParams(window.location.search);
    const snapStatusParam = params.get('snapchat_status');
    const snapErrParam = params.get('snapchat_error');

    if (snapStatusParam === 'connected') {
      setSnapSuccess('Snapchat account successfully connected via official Snap Kit Login Kit!');
      setSnapError(null);
      window.history.replaceState({}, '', window.location.pathname);
      loadStatus();
    } else if (snapErrParam) {
      setSnapError(decodeURIComponent(snapErrParam));
      setSnapSuccess(null);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [loadStatus]);

  const handleRefreshStatus = async () => {
    setRefreshingSnap(true);
    await loadStatus();
    setTimeout(() => setRefreshingSnap(false), 500);
  };

  const handleVerifyWhatsApp = async () => {
    setVerifyingWA(true);
    setWaVerifyResult(null);
    try {
      const res = await api.verifyWhatsApp();
      setWaVerifyResult(res);
      await loadStatus();
    } catch (e) {
      setWaVerifyResult({ valid: false, details: 'Failed to contact backend verification endpoint.' });
    } finally {
      setVerifyingWA(false);
    }
  };

  const handleConnectSnapchat = async () => {
    setSnapError(null);
    setSnapSuccess(null);
    setConnectingSnap(true);

    try {
      const res = await api.getSnapchatLoginUrl();

      // Check if Client ID is configured in backend environment
      if (!res.client_id_configured || !res.login_url) {
        setSnapError(
          'Snapchat Client ID is not configured. Please add SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET to backend/.env and register the exact Redirect URI in your Snap Kit Developer Portal.'
        );
        setConnectingSnap(false);
        return;
      }

      // Open OAuth in centered popup window
      const width = 600;
      const height = 720;
      const left = window.screen.width / 2 - width / 2;
      const top = window.screen.height / 2 - height / 2;

      const popup = window.open(
        res.login_url,
        'SnapchatLoginKitAuth',
        `width=${width},height=${height},top=${top},left=${left},status=no,toolbar=no,menubar=no,location=yes`
      );

      if (!popup || popup.closed) {
        setSnapError(
          'Popup was blocked by your browser. Please allow popups for this site or authorize directly.'
        );
        setConnectingSnap(false);
        return;
      }

      // Listener for postMessage event dispatched by backend callback HTML
      const handleAuthMessage = (event: MessageEvent) => {
        if (event.data?.type === 'SNAPCHAT_AUTH_SUCCESS') {
          window.removeEventListener('message', handleAuthMessage);
          setConnectingSnap(false);
          setSnapError(null);
          setSnapSuccess(
            `Connected successfully as ${event.data.user?.display_name || 'Snapchat User'} via Snap Kit!`
          );
          loadStatus();
        } else if (event.data?.type === 'SNAPCHAT_AUTH_ERROR') {
          window.removeEventListener('message', handleAuthMessage);
          setConnectingSnap(false);
          setSnapError(event.data.error || 'Snapchat authentication failed.');
          loadStatus();
        }
      };

      window.addEventListener('message', handleAuthMessage);

      // Interval fallback checking if user closed popup without completing
      const checkClosedTimer = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosedTimer);
          window.removeEventListener('message', handleAuthMessage);
          setConnectingSnap(false);
          loadStatus();
        }
      }, 800);
    } catch (e: any) {
      console.error('Failed to initiate Snapchat OAuth login', e);
      setSnapError('Failed to contact backend for Snapchat authorization URL. Is the server running?');
      setConnectingSnap(false);
    }
  };

  const handleDisconnectSnapchat = async () => {
    try {
      await api.disconnectSnapchat();
      setSnapSuccess('Snapchat session disconnected.');
      setSnapError(null);
      await loadStatus();
    } catch (e) {
      console.error('Failed to disconnect Snapchat', e);
      setSnapError('Failed to disconnect Snapchat session.');
    }
  };

  const handleCopyRedirectUri = () => {
    const uri = snapStatus?.redirect_uri || 'http://127.0.0.1:8000/api/platform/snapchat/callback';
    navigator.clipboard.writeText(uri);
    setCopiedRedirectUri(true);
    setTimeout(() => setCopiedRedirectUri(false), 2000);
  };

  const handleGenerateSnapShare = async () => {
    if (!snapShareText.trim()) return;
    setSharingSnap(true);
    try {
      const res = await api.shareCreativeKit({
        content: snapShareText.trim(),
        attachment_url: snapShareUrl.trim() || undefined,
        caption: snapShareText.trim()
      });
      setSnapShareResult(res);
    } catch (e) {
      console.error('Creative Kit share failed', e);
      setSnapError('Creative Kit share link generation failed.');
    } finally {
      setSharingSnap(false);
    }
  };

  const waAdapter = adapters.find((a) => a.platform === 'whatsapp');
  const isSnapConnected = snapStatus?.session?.is_connected;
  const isSnapClientIdConfigured = snapStatus?.client_id_configured;
  const isSnapSecretConfigured = snapStatus?.client_secret_configured;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div>
        <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-400" />
          Authorized Messaging Platforms & Compliance Architecture
        </h2>
        <p className="text-xs text-zinc-400">
          Official Meta WhatsApp Business Cloud API configuration, official Snap Kit evaluation, and provider adapters.
        </p>
      </div>

      {/* SECTION 1: WhatsApp Business Platform / Cloud API */}
      <div className="p-6 rounded-2xl bg-[#111726]/90 border border-emerald-500/30 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-100">WhatsApp Business Platform (Official Cloud API)</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                  Official Provider
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Direct Meta Graph API integration with Bearer authorization and webhook intake.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-full border ${
                waAdapter?.configured
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              }`}
            >
              {waAdapter?.configured ? 'Active (Configured)' : 'Credentials Required'}
            </span>
          </div>
        </div>

        {/* Credentials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Phone Number ID:</span>
            <div className="text-zinc-200 truncate">
              {waAdapter?.phone_number_id || 'Not configured (Set in .env)'}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Meta Graph API Version:</span>
            <div className="text-zinc-200 truncate">{waAdapter?.api_version || 'v21.0'}</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Webhook Endpoint:</span>
            <div className="text-indigo-300 truncate">/api/webhooks/whatsapp</div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Signature Validation:</span>
            <div className="text-emerald-400 truncate">HMAC SHA-256 (X-Hub-Signature-256)</div>
          </div>
        </div>

        {/* Verification Trigger */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
          <div className="text-xs text-zinc-400">
            {waVerifyResult && (
              <span className={waVerifyResult.valid ? 'text-emerald-400' : 'text-amber-400'}>
                {waVerifyResult.details}
              </span>
            )}
          </div>
          <button
            onClick={handleVerifyWhatsApp}
            disabled={verifyingWA}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5 self-start"
          >
            <Key className="w-3.5 h-3.5" />
            <span>{verifyingWA ? 'Testing Connection...' : 'Verify Meta Credentials'}</span>
          </button>
        </div>

        {/* Setup Guide */}
        <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800/80 text-[11px] text-zinc-400 space-y-1.5">
          <span className="font-semibold text-zinc-200">How to Connect Real WhatsApp Business Account:</span>
          <ol className="list-decimal list-inside space-y-1 text-zinc-400">
            <li>
              Register on{' '}
              <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-indigo-400 underline">
                developers.facebook.com
              </a>{' '}
              and create a WhatsApp Business App.
            </li>
            <li>
              Obtain your <strong>Phone Number ID</strong> and <strong>Permanent System User Access Token</strong>.
            </li>
            <li>
              Add them to your <code>.env</code> file as <code>WHATSAPP_PHONE_NUMBER_ID</code> and{' '}
              <code>WHATSAPP_ACCESS_TOKEN</code>.
            </li>
            <li>
              In Meta App Dashboard &gt; WhatsApp &gt; Configuration, configure your webhook URL (
              <code>https://&lt;your-domain&gt;/api/webhooks/whatsapp</code>) with your verify token.
            </li>
          </ol>
        </div>
      </div>

      {/* SECTION 2: Official Snapchat Snap Kit Integration */}
      <div className="p-6 rounded-2xl bg-[#111726]/90 border border-amber-500/40 shadow-xl space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-100">Snapchat (Official Snap Kit Integration)</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
                  Official Snap Kit
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Official Snap Inc. developer integration: Login Kit (OAuth 2.0) and Creative Kit content sharing.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefreshStatus}
              disabled={refreshingSnap}
              title="Refresh connection status"
              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingSnap ? 'animate-spin text-amber-400' : ''}`} />
            </button>
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
              Personal DMs Unavailable
            </span>
          </div>
        </div>

        {/* ALERTS: Error or Success Banner */}
        {snapError && (
          <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/50 text-xs text-red-200 flex items-start gap-2.5 animate-fadeIn">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-red-300">Snapchat Connection Alert:</span>
              <p className="text-zinc-300 text-[11px] leading-relaxed">{snapError}</p>
            </div>
          </div>
        )}

        {snapSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/50 text-xs text-emerald-200 flex items-start gap-2.5 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-emerald-300">Connection Successful:</span>
              <p className="text-zinc-300 text-[11px] leading-relaxed">{snapSuccess}</p>
            </div>
          </div>
        )}

        {/* CREDENTIALS & REDIRECT URI STATUS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Snapchat Client ID:</span>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                  isSnapClientIdConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isSnapClientIdConfigured ? 'Configured' : 'Missing in .env'}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <span className="text-[11px] text-zinc-500 font-sans">Snapchat Client Secret:</span>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                  isSnapSecretConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {isSnapSecretConfigured ? 'Configured' : 'Missing in .env'}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-500 font-sans">Exact Redirect URI:</span>
              <button
                onClick={handleCopyRedirectUri}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                title="Copy to clipboard"
              >
                {copiedRedirectUri ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedRedirectUri ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="text-zinc-200 truncate text-[11px]" title={snapStatus?.redirect_uri}>
              {snapStatus?.redirect_uri || 'http://127.0.0.1:8000/api/platform/snapchat/callback'}
            </div>
          </div>
        </div>

        {/* CRITICAL NOTICE: Personal DM Access Unavailable via Official Snap Kit */}
        <div className="p-4 rounded-xl bg-red-950/30 border border-red-500/50 text-xs text-zinc-200 leading-relaxed space-y-2">
          <div className="font-bold text-red-300 flex items-center gap-2 text-xs">
            <AlertOctagon className="w-4 h-4 text-red-400" />
            <span>EXPLICIT CAPABILITY NOTICE: PERSONAL DIRECT MESSAGES (DMs) UNAVAILABLE</span>
          </div>
          <p className="text-zinc-300">
            Snap Inc. <strong>does NOT provide public or developer APIs</strong> to read personal inboxes, intercept incoming snaps, or send automated direct messages for individual user accounts (<code>@username</code>).
          </p>
          <p className="text-zinc-400 text-[11px]">
            <strong>Terms of Service Compliance:</strong> Automating personal accounts or using reverse-engineered mobile endpoints violates Snap Terms of Service (§4 & §9) and results in permanent account bans. GhostMate AI adheres strictly to official developer policies and <strong>never asks for passwords, uses unofficial scraping, or fakes direct messaging</strong>.
          </p>
        </div>

        {/* FEATURE 1: SNAPCHAT LOGIN KIT (OAUTH 2.0) */}
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LogIn className="w-4 h-4 text-indigo-400" />
              <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
                1. Snapchat Login Kit (OAuth 2.0)
              </h4>
            </div>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                isSnapConnected
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-zinc-800 text-zinc-400 border border-zinc-700'
              }`}
            >
              {isSnapConnected ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          <p className="text-[11px] text-zinc-400">
            Sign in securely using official Snap Kit OAuth 2.0 to verify identity, retrieve display name, and fetch Bitmoji avatar.
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs text-zinc-300 flex items-center gap-2.5">
              {isSnapConnected && snapStatus?.session?.avatar_url ? (
                <img
                  src={snapStatus.session.avatar_url}
                  alt="Bitmoji"
                  className="w-7 h-7 rounded-full border border-emerald-500/40 bg-zinc-800 object-cover"
                />
              ) : (
                <Lock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )}
              <span className="text-[11px] text-zinc-300 font-mono">
                {isSnapConnected
                  ? `Signed in as: ${snapStatus?.session?.display_name || 'Snapchat User'}`
                  : 'Zero password storage: authenticated directly via official Snap OAuth'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isSnapConnected ? (
                <button
                  onClick={handleDisconnectSnapchat}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-950/40 text-zinc-300 hover:text-red-300 text-xs font-semibold border border-zinc-700/60 transition-all"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              ) : (
                <button
                  onClick={handleConnectSnapchat}
                  disabled={connectingSnap}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 disabled:opacity-50 ${
                    isSnapClientIdConfigured
                      ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-amber-500/20'
                      : 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {connectingSnap ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Connecting to Snapchat...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{isSnapClientIdConfigured ? 'Connect with Snapchat' : 'Setup Credentials to Connect'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* FEATURE 2: CREATIVE KIT (SUPPORTED CONTENT SHARING) */}
        <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Share2 className="w-4 h-4 text-purple-400" />
              <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-wider">
                2. Creative Kit Content Sharing
              </h4>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold">
              Supported Official Sharing
            </span>
          </div>

          <p className="text-[11px] text-zinc-400">
            Share AI responses, sticker summaries, or lens links to the official Snapchat Camera and Stories using Snap Kit Web Share & Deep Links.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-400">Caption / Content to Share:</label>
              <input
                type="text"
                value={snapShareText}
                onChange={(e) => setSnapShareText(e.target.value)}
                placeholder="Enter caption or AI summary..."
                className="w-full p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-400">Attachment / Lens Link:</label>
              <input
                type="text"
                value={snapShareUrl}
                onChange={(e) => setSnapShareUrl(e.target.value)}
                placeholder="https://..."
                className="w-full p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100 text-xs focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              onClick={handleGenerateSnapShare}
              disabled={sharingSnap || !snapShareText.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 active:scale-95 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Creative Kit Share</span>
            </button>
          </div>

          {/* Share Result Box */}
          {snapShareResult && (
            <div className="p-3.5 rounded-xl bg-zinc-950 border border-purple-500/40 text-xs space-y-2 mt-2">
              <div className="flex items-center justify-between text-purple-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  Official Creative Kit Payload Ready
                </span>
                <span className="text-[10px] font-mono text-zinc-500">Destination: Camera & Stories</span>
              </div>
              <p className="text-[11px] text-zinc-400">{snapShareResult.instructions}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={snapShareResult.web_share_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-xs border border-zinc-700"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Open Web Share Scanner</span>
                </a>
                <a
                  href={snapShareResult.deep_link}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold text-xs border border-amber-500/30"
                >
                  <Smartphone className="w-3 h-3" />
                  <span>Launch Snapchat App Deep Link</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* SETUP INSTRUCTIONS FOR SNAP KIT */}
        <div className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 text-[11px] text-zinc-400 space-y-2">
          <span className="font-semibold text-zinc-200">How to Setup Official Snapchat Login Kit:</span>
          <ol className="list-decimal list-inside space-y-1.5 text-zinc-400">
            <li>
              Go to the{' '}
              <a href="https://developers.snap.com" target="_blank" rel="noreferrer" className="text-amber-400 underline font-semibold">
                Snap Kit Developer Portal
              </a>{' '}
              and create a new project.
            </li>
            <li>
              Under <strong>Login Kit</strong>, register the exact OAuth Redirect URI:{' '}
              <code className="text-amber-300 bg-zinc-900 px-1.5 py-0.5 rounded select-all font-mono">
                {snapStatus?.redirect_uri || 'http://127.0.0.1:8000/api/platform/snapchat/callback'}
              </code>
            </li>
            <li>
              Copy your <strong>OAuth Client ID</strong> and <strong>OAuth Client Secret</strong> into{' '}
              <code>backend/.env</code>:
              <pre className="mt-1 p-2 bg-zinc-900/90 rounded text-[10px] text-zinc-300 overflow-x-auto font-mono">
{`SNAPCHAT_CLIENT_ID="your_snap_kit_client_id"
SNAPCHAT_CLIENT_SECRET="your_snap_kit_client_secret"
SNAPCHAT_REDIRECT_URI="${snapStatus?.redirect_uri || 'http://127.0.0.1:8000/api/platform/snapchat/callback'}"`}
              </pre>
            </li>
            <li>
              Click <strong>"Connect with Snapchat"</strong> to log in securely using official Snap Kit OAuth 2.0.
            </li>
          </ol>
        </div>

        {/* OFFICIAL CAPABILITIES TABLE */}
        <div className="space-y-2 pt-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Snapchat Official Capability Matrix
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            {snapStatus?.capabilities?.map((cap, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border space-y-1 ${
                  !cap.supported
                    ? 'bg-red-950/20 border-red-500/40 text-red-200'
                    : 'bg-zinc-900/50 border-zinc-800 text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-xs">
                  <span>{cap.name}</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                      !cap.supported
                        ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    }`}
                  >
                    {cap.supported ? 'Supported' : 'UNAVAILABLE'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{cap.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Zero Password Guarantee */}
        <div className="p-3 rounded-xl bg-zinc-950/50 border border-zinc-800 text-[11px] text-zinc-400 flex items-center gap-2 font-mono">
          <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>GhostMate AI Security Guarantee: We never prompt for or store your personal Snapchat password.</span>
        </div>
      </div>

      {/* SECTION 3: Modular Registered Provider Adapters */}
      <div className="p-5 rounded-2xl bg-[#111726]/80 border border-zinc-800/80 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-400" />
          Modular Provider Adapters (Ready for Future Official APIs)
        </h3>

        <div className="space-y-2">
          {adapters.map((ad, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-zinc-900/50 border border-zinc-800 flex items-center justify-between text-xs"
            >
              <div className="space-y-0.5">
                <div className="font-semibold text-zinc-200 font-mono capitalize flex items-center gap-2">
                  <span>{ad.name || ad.platform}</span>
                  {ad.official && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-sans">
                      Official Provider
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400">{ad.notes || 'Modular provider adapter ready for future API extensions.'}</div>
              </div>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold capitalize ${
                  ad.configured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-zinc-800 text-zinc-500 border border-zinc-700/50'
                }`}
              >
                {ad.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
