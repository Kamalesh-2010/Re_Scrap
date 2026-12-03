import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Smartphone,
  Monitor,
  X,
  CheckCircle2,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  QrCode,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import QRCode from 'qrcode';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

type DownloadTab = 'pc' | 'android';
type SyncSourceMode = 'live_preview' | 'public_shared';

const DEFAULT_SHARED_APP_URL =
  'https://ais-pre-gcds2txery5amc4hqct66c-1019601548328.asia-east1.run.app';

function getCurrentPreviewUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_SHARED_APP_URL;
  return window.location.origin || DEFAULT_SHARED_APP_URL;
}

function getSharedPublicUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_SHARED_APP_URL;
  const origin = window.location.origin || '';
  if (origin.includes('ais-dev-')) {
    return origin.replace('ais-dev-', 'ais-pre-');
  }
  if (origin.startsWith('https://')) {
    return origin;
  }
  return DEFAULT_SHARED_APP_URL;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [activeTab, setActiveTab] = useState<DownloadTab>(() => {
    if (typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)) {
      return 'android';
    }
    return 'pc';
  });

  // Default PC downloads to the live workspace URL on this device so latest changes appear immediately;
  // default Android / sharing to the public Shared URL (or custom deployed URL).
  const [syncMode, setSyncMode] = useState<SyncSourceMode>('live_preview');
  const [customUrl, setCustomUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('rescrap_custom_deployed_url') || '';
    } catch {
      return '';
    }
  });
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState<string>('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const normalizedCustomUrl = useMemo(() => {
    const raw = customUrl.trim().replace(/\/+$/, '');
    if (!raw) return '';
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  }, [customUrl]);

  useEffect(() => {
    try {
      if (customUrl.trim()) {
        localStorage.setItem('rescrap_custom_deployed_url', customUrl.trim());
      } else {
        localStorage.removeItem('rescrap_custom_deployed_url');
      }
    } catch {
      // ignore storage quota errors
    }
  }, [customUrl]);

  const pcTargetUrl = useMemo(() => {
    if (normalizedCustomUrl) return normalizedCustomUrl;
    return syncMode === 'live_preview' ? getCurrentPreviewUrl() : getSharedPublicUrl();
  }, [normalizedCustomUrl, syncMode]);

  const androidTargetUrl = useMemo(() => {
    if (normalizedCustomUrl) return normalizedCustomUrl;
    return getSharedPublicUrl();
  }, [normalizedCustomUrl]);

  const activeUrl = activeTab === 'pc' ? pcTargetUrl : androidTargetUrl;

  useEffect(() => {
    if (!showGuideModal) return;
    let cancelled = false;
    QRCode.toDataURL(androidTargetUrl, {
      width: 180,
      margin: 1,
      color: {
        dark: '#1B4332',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrSvgDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrSvgDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [showGuideModal, androidTargetUrl]);

  const handleOpenModal = () => {
    setDownloadStatus(null);
    setShowGuideModal(true);
  };

  const triggerDownload = async (
    target: 'exe' | 'pc' | 'android' | 'launcher',
    filename: string,
    key: string
  ) => {
    setDownloadingKey(key);
    setDownloadStatus(null);
    try {
      const endpoint = `/api/download/app-bundle?target=${encodeURIComponent(
        target
      )}&liveUrl=${encodeURIComponent(activeUrl)}`;
      const response = await fetch(endpoint, { method: 'GET', cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Could not download (${response.status})`);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = blobUrl;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      setDownloadStatus({
        type: 'success',
        message:
          target === 'exe'
            ? `Downloaded ${filename}! Double-click ReScrap.exe to open the app right away (if Windows asks, click Keep or More info → Run anyway).`
            : target === 'pc'
            ? `Downloaded ${filename}! Unzip it and double-click ReScrap.exe (Windows) or Open ReScrap (Mac).command.`
            : target === 'android'
            ? `Downloaded ${filename}! Open BUILD-APK-STEPS.txt inside to create an Android .apk.`
            : `Downloaded ${filename}! Open it to launch ReScrap immediately.`,
      });
    } catch (err) {
      setDownloadStatus({
        type: 'error',
        message:
          err instanceof Error
            ? `${err.message}. You can copy the app link and open it in Chrome instead.`
            : 'Download blocked by browser preview. Copy the app link and open it in Chrome instead.',
      });
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleCopyUrl = async (urlToCopy: string) => {
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setDownloadStatus({
        type: 'error',
        message: 'Could not copy automatically — please copy the link shown below.',
      });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenModal}
        title="Get the ReScrap App for your Computer or Android Phone"
        className={
          compact
            ? 'min-h-[44px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] dark:text-[#0F1714]'
            : 'min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] dark:text-[#0F1714]'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Get App' : 'Get App'}</span>
      </button>

      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-start sm:items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
            onClick={() => setShowGuideModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Get the ReScrap App"
              className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] p-5 sm:p-6 shadow-2xl text-[#1E293B] dark:text-[#F1F5F3] my-auto"
              onClick={(e) => e.stopPropagation()}
            >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-xl font-extrabold tracking-tight">
                  Get the ReScrap App
                </h3>
                <p className="text-xs text-[#52635C] dark:text-[#94A39E] mt-0.5">
                  Use ReScrap in its own app window on your computer or phone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 rounded-xl hover:bg-[#F4F7F5] dark:hover:bg-[#141F1B] text-[#52635C] dark:text-[#94A39E] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Clean 2-Device Switcher */}
            <div
              role="tablist"
              aria-label="Choose your device"
              className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EEF4F0] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] mb-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'pc'}
                onClick={() => {
                  setActiveTab('pc');
                  setDownloadStatus(null);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  activeTab === 'pc'
                    ? 'bg-[#1B4332] text-white dark:bg-[#40916C] dark:text-[#0F1714] shadow-sm'
                    : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                }`}
              >
                <Monitor className="w-4 h-4" />
                <span>Computer</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'android'}
                onClick={() => {
                  setActiveTab('android');
                  setDownloadStatus(null);
                }}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  activeTab === 'android'
                    ? 'bg-[#1B4332] text-white dark:bg-[#40916C] dark:text-[#0F1714] shadow-sm'
                    : 'text-[#52635C] dark:text-[#94A39E] hover:text-[#1E293B] dark:hover:text-[#F1F5F3]'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Android Phone</span>
              </button>
            </div>

            {/* COMPUTER TAB */}
            {activeTab === 'pc' && (
              <div className="space-y-3.5 text-xs">
                {isInstallable && !isInstalled && (
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Install App in 1 Click</span>
                  </button>
                )}

                <div className="p-4 rounded-2xl bg-[#EEF4F0] dark:bg-[#14221D] border border-[#1B4332]/20 dark:border-[#40916C]/30 space-y-3">
                  <div className="font-bold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                    Download for Windows &amp; Mac
                  </div>

                  <ol className="space-y-1.5 text-[#52635C] dark:text-[#94A39E] list-decimal list-inside leading-relaxed">
                    <li>Click <strong>Download ReScrap.exe (Windows)</strong> below.</li>
                    <li>
                      Double-click <strong>ReScrap.exe</strong> — opens straight into the app with no
                      unzipping or command window.
                    </li>
                  </ol>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => triggerDownload('exe', 'ReScrap.exe', 'pc-exe')}
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] hover:bg-[#143326] disabled:opacity-60 text-white dark:bg-[#40916C] dark:hover:bg-[#2D6A4F] dark:text-[#0F1714] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {downloadingKey === 'pc-exe' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>Download ReScrap.exe (Windows)</span>
                    </button>

                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => triggerDownload('pc', 'ReScrap-App.zip', 'pc-zip')}
                      className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] dark:hover:border-[#40916C] disabled:opacity-60 text-[#1E293B] dark:text-[#F1F5F3] font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {downloadingKey === 'pc-zip' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      <span>Download ZIP (Windows &amp; Mac)</span>
                    </button>
                  </div>

                  {normalizedCustomUrl && (
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <a
                        href={pcTargetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] text-[#1E293B] dark:text-[#F1F5F3] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Link</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(pcTargetUrl)}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] text-[#1E293B] dark:text-[#F1F5F3] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUrl ? 'Copied!' : 'Copy Link'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Simple Update Mode Switch */}
                <div className="p-3.5 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] space-y-2">
                  <div className="font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                    App mode inside download
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomUrl('');
                        setSyncMode('live_preview');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        !normalizedCustomUrl && syncMode === 'live_preview'
                          ? 'border-[#1B4332] dark:border-[#4ADE80] bg-[#EEF4F0] dark:bg-[#14221D] text-[#1E293B] dark:text-[#F1F5F3]'
                          : 'border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E]'
                      }`}
                    >
                      <div className="font-bold">Standalone App</div>
                      <div className="text-[11px] opacity-80">Runs locally · Always opens</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSyncMode('public_shared')}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        normalizedCustomUrl || syncMode === 'public_shared'
                          ? 'border-[#1B4332] dark:border-[#4ADE80] bg-[#EEF4F0] dark:bg-[#14221D] text-[#1E293B] dark:text-[#F1F5F3]'
                          : 'border-[#E2E8E5] dark:border-[#263630] text-[#52635C] dark:text-[#94A39E]'
                      }`}
                    >
                      <div className="font-bold">Cloud Deployed</div>
                      <div className="text-[11px] opacity-80">Uses your .run.app URL</div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ANDROID TAB */}
            {activeTab === 'android' && (
              <div className="space-y-3.5 text-xs">
                <div className="p-4 rounded-2xl bg-[#EEF4F0] dark:bg-[#14221D] border border-[#1B4332]/20 dark:border-[#40916C]/30 flex flex-col sm:flex-row items-center gap-4">
                  <div className="shrink-0 p-2 rounded-2xl bg-white border border-[#E2E8E5]">
                    {qrSvgDataUrl ? (
                      <img
                        src={qrSvgDataUrl}
                        alt="Scan with your Android phone"
                        className="w-28 h-28 rounded-lg"
                      />
                    ) : (
                      <div className="w-28 h-28 flex items-center justify-center text-[#52635C]">
                        <QrCode className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 text-center sm:text-left">
                    <div className="font-bold text-sm text-[#1E293B] dark:text-[#F1F5F3]">
                      Install on Android Phone
                    </div>
                    <ol className="space-y-1 text-[#52635C] dark:text-[#94A39E] leading-relaxed">
                      <li>1. Deploy your app in AI Studio and paste the link below (or open on this device).</li>
                      <li>
                        2. Open in Chrome &rarr; tap <strong>Add to Home screen</strong> or{' '}
                        <strong>Install app</strong>.
                      </li>
                    </ol>

                    <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                      {isInstallable && !isInstalled ? (
                        <button
                          type="button"
                          onClick={() => void install()}
                          className="px-4 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Install on This Phone</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(androidTargetUrl)}
                          className="px-4 py-2 rounded-xl bg-[#1B4332] hover:bg-[#143326] text-white dark:bg-[#40916C] dark:text-[#0F1714] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedUrl ? 'Link Copied!' : 'Copy Phone Link'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isIOS && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200">
                    On iPhone: open the link in Safari &rarr; tap <strong>Share</strong> &rarr;{' '}
                    <strong>Add to Home Screen</strong>.
                  </div>
                )}

                <div className="p-3.5 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                      Need an APK project file?
                    </div>
                    <div className="text-[11px] text-[#52635C] dark:text-[#94A39E]">
                      Includes bundled app files for Android Studio.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={downloadingKey !== null}
                    onClick={() =>
                      triggerDownload('android', 'ReScrap-Android-APK-Project.zip', 'android-zip')
                    }
                    className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#182420] border border-[#E2E8E5] dark:border-[#263630] hover:border-[#1B4332] disabled:opacity-60 text-[#1E293B] dark:text-[#F1F5F3] font-bold text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    {downloadingKey === 'android-zip' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Download (.zip)</span>
                  </button>
                </div>
              </div>
            )}

            {/* Optional Public Cloud Run URL */}
            <details className="mt-3 rounded-2xl bg-[#F7FAF8] dark:bg-[#0F1714] border border-[#E2E8E5] dark:border-[#263630] p-3 text-[11px] text-[#52635C] dark:text-[#94A39E]">
              <summary className="cursor-pointer font-bold text-[#1E293B] dark:text-[#F1F5F3]">
                Optional: Connect to a Deployed Cloud Run link
              </summary>
              <p className="mt-1.5 leading-relaxed">
                Want cloud auto-updates or Android link sharing? Click <strong>Deploy</strong> in AI Studio and paste your <code className="font-mono">.run.app</code> URL below before downloading:
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  type="url"
                  placeholder="https://your-deployed-app.run.app"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] bg-white dark:bg-[#182420] text-[11px] text-[#1E293B] dark:text-[#F1F5F3] focus:outline-none focus:border-[#1B4332]"
                />
                {customUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomUrl('')}
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8E5] dark:border-[#263630] font-semibold cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </details>

            {downloadStatus && (
              <div
                className={`mt-3 p-3 rounded-xl text-xs flex items-start gap-2 ${
                  downloadStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
                }`}
              >
                {downloadStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{downloadStatus.message}</span>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-[#E2E8E5] dark:border-[#263630] flex items-center justify-between gap-2 text-[11px] text-[#52635C] dark:text-[#94A39E]">
              <span className="inline-flex items-center gap-1 text-[#16A34A] dark:text-[#4ADE80] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {normalizedCustomUrl
                  ? 'Connected to your Cloud Run link'
                  : 'Windows .exe & Mac ready · Opens signed out'}
              </span>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 rounded-xl bg-[#1B4332] text-white dark:bg-[#40916C] dark:text-[#0F1714] font-bold text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>Offline Mode — Using cached app &amp; rates</span>
    </div>
  );
};
